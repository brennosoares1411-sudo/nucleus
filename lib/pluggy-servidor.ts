// Meu Pluggy: busca contas e transações na API e grava em Finanças. Só no servidor (usa as chaves da Vercel).
import type { SupabaseClient } from '@supabase/supabase-js'
import { importar, type Conta } from './financas-banco'
import { hojeSP, somarDias } from './linguagem'
import { contaDoPluggy, linhasDoPluggy, type ContaPluggy, type ItemPluggy, type TxPluggy } from './pluggy'

const API = 'https://api.pluggy.ai'

export const temPluggy = () => Boolean(process.env.PLUGGY_CLIENT_ID && process.env.PLUGGY_CLIENT_SECRET)

async function chave() {
  const r = await fetch(`${API}/auth`, { method: 'POST', headers: { 'content-type': 'application/json' }, cache: 'no-store',
    body: JSON.stringify({ clientId: process.env.PLUGGY_CLIENT_ID, clientSecret: process.env.PLUGGY_CLIENT_SECRET }) })
  if (!r.ok) throw new Error(`Pluggy recusou as credenciais (${r.status}).`)
  return (await r.json() as { apiKey: string }).apiKey
}

async function pegar<T>(k: string, caminho: string): Promise<T> {
  const r = await fetch(`${API}${caminho}`, { headers: { 'X-API-KEY': k }, cache: 'no-store' })
  if (r.status === 404) throw new Error('Conexão não encontrada no Pluggy (confira o ID).')
  if (!r.ok) throw new Error(`Pluggy respondeu ${r.status}.`)
  return r.json() as Promise<T>
}

/** Token de 30 min para abrir a janela do Pluggy Connect no navegador. */
export async function tokenConnect() {
  const r = await fetch(`${API}/connect_token`, { method: 'POST', headers: { 'X-API-KEY': await chave(), 'content-type': 'application/json' }, body: '{}', cache: 'no-store' })
  if (!r.ok) throw new Error(`Pluggy recusou abrir a conexão (${r.status}).`)
  return (await r.json() as { accessToken: string }).accessToken
}

type ItemApi = { id: string; status: string; connector?: { name?: string }; consentExpiresAt?: string | null; error?: { code?: string; message?: string } | null }

/** Confere um itemId novo e devolve o registro para guardar. */
export async function conferirItem(id: string): Promise<ItemPluggy> {
  const it = await pegar<ItemApi>(await chave(), `/items/${id}`)
  return { id, nome: it.connector?.name ?? 'Meu Pluggy', status: it.status, sincronizado_em: null, erro: it.error?.code ?? null, expira: it.consentExpiresAt ?? null }
}

export async function itensDe(admin: SupabaseClient, userId: string) {
  const { data } = await admin.from('integracoes').select('pluggy_itens').eq('user_id', userId).maybeSingle()
  return (data?.pluggy_itens ?? []) as ItemPluggy[]
}

export async function guardarItens(admin: SupabaseClient, userId: string, itens: ItemPluggy[]) {
  const { error } = await admin.from('integracoes').upsert({ user_id: userId, pluggy_itens: itens })
  if (error) throw new Error(error.message)
}

/** Sincroniza todas as conexões do usuário. Devolve quantas transações novas entraram. */
export async function sincronizarPluggy(admin: SupabaseClient, userId: string, tudo = false) {
  const itens = await itensDe(admin, userId)
  if (!itens.length) return 0
  const k = await chave()
  const hoje = hojeSP().data
  let novas = 0
  for (const item of itens) {
    try {
      const it = await pegar<ItemApi>(k, `/items/${item.id}`)
      item.status = it.status; item.expira = it.consentExpiresAt ?? item.expira; item.nome = it.connector?.name ?? item.nome
      // Enquanto o histórico não veio inteiro (o Meu Pluggy ainda atualizando, por exemplo), busca 12 meses; depois, só os últimos dias.
      const desde = tudo || !item.completo || !item.sincronizado_em ? somarDias(hoje, -365) : somarDias(item.sincronizado_em.slice(0, 10), -10)
      let lidas = 0, daqui = 0
      const { results: contas } = await pegar<{ results: ContaPluggy[] }>(k, `/accounts?itemId=${item.id}`)
      // No Meu Pluggy toda conexão se chama "MeuPluggy": mostra também de qual banco ela é.
      if (contas[0] && /meu ?pluggy/i.test(item.nome)) item.nome = `MeuPluggy · ${(contas[0].marketingName || contas[0].name || '').slice(0, 40)}`
      for (const cp of contas) {
        const conta = await gravarConta(admin, userId, contaDoPluggy(cp, item.nome, hoje))
        const txs: TxPluggy[] = []
        // /v2/transactions pagina por cursor: cada resposta traz em `next` a query da página seguinte (null na última).
        let q: string | null = `?accountId=${cp.id}&dateFrom=${desde}`
        for (let p = 0; q && p < 40; p++) {
          const pg: { results: TxPluggy[]; next: string | null } = await pegar(k, `/v2/transactions${q}`)
          txs.push(...pg.results)
          q = pg.next
        }
        const linhas = linhasDoPluggy(txs)
        lidas += linhas.length
        daqui += (await importar(admin, userId, conta, linhas, null, 'pluggy')).novas
      }
      novas += daqui
      item.sincronizado_em = new Date().toISOString(); item.erro = it.error?.code ?? null
      item.completo = Boolean(item.completo) || (it.status === 'UPDATED' && !it.error)
      item.resumo = `${contas.length} ${contas.length === 1 ? 'conta' : 'contas'} · ${lidas} lançamentos lidos · ${daqui} novos`
    } catch (e) { item.erro = (e as Error).message }
  }
  await guardarItens(admin, userId, itens)
  return novas
}

/** Conta já ligada: atualiza só o que vem do banco (o nome que você deu fica). Nova: cria. */
async function gravarConta(admin: SupabaseClient, userId: string, d: ReturnType<typeof contaDoPluggy>): Promise<Conta> {
  const { data: ja } = await admin.from('contas').select('*').eq('user_id', userId).eq('pluggy_id', d.pluggy_id).maybeSingle()
  if (ja) {
    const { nome: _n, banco: _b, ...resto } = d
    const mudar = Object.fromEntries(Object.entries({ ...resto, arquivada: false }).filter(([, v]) => v != null))
    const { data, error } = await admin.from('contas').update(mudar).eq('id', ja.id).select('*').single()
    if (error) throw new Error(error.message)
    return data as Conta
  }
  if (d.tipo === 'cartao' && (!d.fecha || !d.vence)) Object.assign(d, { fecha: d.fecha ?? 1, vence: d.vence ?? 10 })
  const { data, error } = await admin.from('contas').insert({ ...d, user_id: userId }).select('*').single()
  if (error) throw new Error(error.message)
  return data as Conta
}
