// Meu Pluggy: busca contas e transações na API e grava em Finanças. Só no servidor (usa as chaves da Vercel).
import type { SupabaseClient } from '@supabase/supabase-js'
import { importar, type Conta } from './financas-banco'
import { hojeSP, somarDias } from './linguagem'
import { categoriaPorNome, contaDoPluggy, linhasDoPluggy, type ContaPluggy, type ItemPluggy, type TxPluggy } from './pluggy'
import { paresEntreContas } from './financas'
import type { Linha } from './importar'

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
  cacheCats = null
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
        const saiu = await tirarPendentes(admin, conta.id, linhas)
        daqui += (await importar(admin, userId, conta, linhas, null, 'pluggy')).novas
        await herdarDasPendentes(admin, conta.id, saiu)
        await limparRepetidas(admin, conta.id, linhas, desde)
        await limparParcelasRepetidas(admin, conta.id, linhas)
        await categorizarAntigas(admin, userId, conta.id, linhas)
      }
      novas += daqui
      item.sincronizado_em = new Date().toISOString(); item.erro = it.error?.code ?? null
      item.completo = Boolean(item.completo) || (it.status === 'UPDATED' && !it.error)
      item.resumo = `${contas.length} ${contas.length === 1 ? 'conta' : 'contas'} · ${lidas} lançamentos lidos · ${daqui} novos`
    } catch (e) { item.erro = (e as Error).message }
  }
  await ligarEntreContas(admin, userId, somarDias(hoje, -400)).catch(() => null)
  await guardarItens(admin, userId, itens)
  return novas
}

type Pendente = { id: string; data: string; valor: number; categoria_id: string | null; nome: string | null; notas: string | null; revisar: boolean }

/**
 * Compra pendente que o Pluggy não manda mais (o banco lançou, com outro id, ou desistiu): sai antes de importar.
 * Se ela estava ligada a um lançamento seu (à mão ou pelo Atalho), o seu fica e volta a esperar a compra lançada.
 */
async function tirarPendentes(admin: SupabaseClient, contaId: string, linhas: Linha[]): Promise<Pendente[]> {
  const lidos = new Set(linhas.map(l => l.externo_id))
  const { data } = await admin.from('transacoes').select('id, data, valor, categoria_id, nome, notas, revisar, origem, externo_id').eq('conta_id', contaId).like('externo_id', 'pend:%').limit(1000)
  const velhas = (data ?? []).filter(t => !lidos.has(t.externo_id))
  const seus = velhas.filter(t => t.origem !== 'pluggy'), doPluggy = velhas.filter(t => t.origem === 'pluggy')
  if (seus.length) await admin.from('transacoes').update({ externo_id: null }).in('id', seus.map(t => t.id))
  if (doPluggy.length) await admin.from('transacoes').delete().in('id', doPluggy.map(t => t.id))
  return doPluggy.map(t => ({ ...t, valor: Number(t.valor) }))
}

/** O que você mudou na pendente (categoria, nome, notas) passa para a compra lançada: mesmo valor, até 5 dias depois. */
async function herdarDasPendentes(admin: SupabaseClient, contaId: string, saiu: Pendente[]) {
  const mexidas = saiu.filter(p => (p.categoria_id && !p.revisar) || p.nome || p.notas)
  if (!mexidas.length) return
  const datas = mexidas.map(p => p.data).sort()
  const { data } = await admin.from('transacoes').select('id, data, valor, categoria_id, nome, notas, revisar').eq('conta_id', contaId).eq('origem', 'pluggy')
    .not('externo_id', 'like', 'pend:%').gte('data', datas[0]).lte('data', somarDias(datas.at(-1)!, 5))
  const livres = [...(data ?? [])]
  for (const p of mexidas) {
    const i = livres.findIndex(t => Math.abs(Number(t.valor) - p.valor) < .005 && t.data >= p.data && t.data <= somarDias(p.data, 5))
    if (i < 0) continue
    const t = livres.splice(i, 1)[0]
    const cat = p.categoria_id && !p.revisar ? p.categoria_id : t.categoria_id
    await admin.from('transacoes').update({ categoria_id: cat, revisar: !cat, nome: t.nome ?? p.nome, notas: t.notas ?? p.notas }).eq('id', t.id)
  }
}

/** Sincroniza se a última vez foi há mais de meia hora (ao abrir Finanças). */
export async function sincronizarSeVelho(admin: SupabaseClient, userId: string) {
  const itens = await itensDe(admin, userId)
  if (!itens.length || !itens.some(i => !i.sincronizado_em || Date.now() - Date.parse(i.sincronizado_em) > 30 * 60e3)) return 0
  return sincronizarPluggy(admin, userId)
}

/**
 * O Pluggy às vezes troca o id de uma compra (no Open Finance, quando a fatura fecha): a mesma compra entra de novo com id novo.
 * Dentro da janela lida, se há mais lançamentos iguais (dia, valor, descrição) no banco do que nesta leitura, os que têm
 * um id que o Pluggy não manda mais saem; a categoria e as notas que você deu passam para o que fica.
 * Duas compras iguais de verdade no mesmo dia (dois cafés) vêm com dois ids nesta leitura e ficam as duas.
 */
async function limparRepetidas(admin: SupabaseClient, contaId: string, linhas: Linha[], desde: string) {
  const chave = (d: string, v: number, t: string) => `${d}|${Number(v).toFixed(2)}|${t.trim().toLowerCase()}`
  const lidos = new Set(linhas.map(l => l.externo_id))
  const quantos = new Map<string, number>()
  for (const l of linhas) if (!l.parcela) quantos.set(chave(l.data, l.valor, l.descricao), (quantos.get(chave(l.data, l.valor, l.descricao)) ?? 0) + 1)
  const { data } = await admin.from('transacoes').select('id, data, valor, descricao, externo_id, categoria_id, notas')
    .eq('conta_id', contaId).eq('origem', 'pluggy').is('parcela', null).gte('data', desde).limit(5000)
  const grupos = new Map<string, NonNullable<typeof data>>()
  for (const t of data ?? []) { const k = chave(t.data, t.valor, t.descricao); grupos.set(k, [...(grupos.get(k) ?? []), t]) }
  for (const [k, g] of grupos) {
    const sobra = g.length - (quantos.get(k) ?? g.length)
    if (sobra <= 0) continue
    const velhos = g.filter(t => !lidos.has(t.externo_id)).slice(0, sobra)
    const fica = g.find(t => lidos.has(t.externo_id))
    if (!velhos.length || !fica) continue
    const herda = velhos.find(t => t.categoria_id || t.notas)
    if (herda && (!fica.categoria_id || !fica.notas))
      await admin.from('transacoes').update({ categoria_id: fica.categoria_id ?? herda.categoria_id, notas: fica.notas ?? herda.notas, revisar: !(fica.categoria_id ?? herda.categoria_id) }).eq('id', fica.id)
    await admin.from('transacoes').delete().in('id', velhos.map(t => t.id))
  }
}

/** A mesma parcela duas vezes (mesma compra, mesma fatura, centavos de diferença): fica a que o banco mandou. */
async function limparParcelasRepetidas(admin: SupabaseClient, contaId: string, linhas: Linha[]) {
  const lidos = new Set(linhas.map(l => l.externo_id))
  const base = (d: string) => d.replace(/\s*[-–]?\s*\(?parc(?:ela)?\.?\s*\d+\s*(?:\/|de)\s*\d+\)?\s*$/i, '').trim().toLowerCase()
  const { data } = await admin.from('transacoes').select('id, descricao, valor, parcela, parcelas, fatura, externo_id, categoria_id').eq('conta_id', contaId).not('parcela', 'is', null).limit(5000)
  const grupos = new Map<string, NonNullable<typeof data>>()
  for (const t of data ?? []) { const k = `${base(t.descricao)}|${t.parcela}/${t.parcelas}|${t.fatura}`; grupos.set(k, [...(grupos.get(k) ?? []), t]) }
  for (const g of grupos.values()) {
    if (g.length < 2) continue
    const fica = g.find(t => lidos.has(t.externo_id)) ?? g[0]
    const sair = g.filter(t => t !== fica && Math.abs(Number(t.valor) - Number(fica.valor)) <= .1)
    if (!sair.length) continue
    const cat = fica.categoria_id ?? sair.find(t => t.categoria_id)?.categoria_id
    if (cat && !fica.categoria_id) await admin.from('transacoes').update({ categoria_id: cat, revisar: false }).eq('id', fica.id)
    await admin.from('transacoes').delete().in('id', sair.map(t => t.id))
  }
}

let cacheCats: { userId: string; lista: { id: string; nome: string }[] } | null = null
async function categoriasDe(admin: SupabaseClient, userId: string) {
  if (cacheCats?.userId !== userId) cacheCats = { userId, lista: (await admin.from('categorias').select('id, nome').eq('user_id', userId)).data ?? [] }
  return cacheCats.lista
}

/** Lançamentos que já tinham entrado sem categoria: usa a dica do Pluggy (só onde você ainda não escolheu nada). */
async function categorizarAntigas(admin: SupabaseClient, userId: string, contaId: string, linhas: Linha[]) {
  const cats = await categoriasDe(admin, userId)
  const por = new Map<string, string[]>()
  for (const l of linhas) { const id = categoriaPorNome(l.dica, cats); if (id) por.set(id, [...(por.get(id) ?? []), l.externo_id]) }
  for (const [categoria_id, ids] of por)
    for (let i = 0; i < ids.length; i += 200)
      await admin.from('transacoes').update({ categoria_id, revisar: false }).eq('conta_id', contaId).is('categoria_id', null).in('externo_id', ids.slice(i, i + 200))
}

/** Pix/TED entre as suas contas (sai de uma, entra na outra) vira "Entre contas" dos dois lados: não é gasto nem renda. */
async function ligarEntreContas(admin: SupabaseClient, userId: string, desde: string) {
  const entre = categoriaPorNome(['Entre contas'], await categoriasDe(admin, userId))
  if (!entre) return
  const { data: contas } = await admin.from('contas').select('id').eq('user_id', userId).neq('tipo', 'cartao').neq('tipo', 'vr')
  const ids = (contas ?? []).map(c => c.id)
  if (ids.length < 2) return
  const { data } = await admin.from('transacoes').select('id, conta_id, data, valor').in('conta_id', ids).is('categoria_id', null).gte('data', desde).limit(5000)
  const pares = paresEntreContas((data ?? []).map(t => ({ ...t, valor: Number(t.valor) })))
  const todos = pares.flat()
  for (let i = 0; i < todos.length; i += 200)
    await admin.from('transacoes').update({ categoria_id: entre, revisar: false }).in('id', todos.slice(i, i + 200))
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
