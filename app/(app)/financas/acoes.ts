'use server'
// Ações de Finanças. Tudo pelo cliente do usuário (RLS).
import { revalidatePath } from 'next/cache'
import { supabaseServidor } from '@/lib/supabase/server'
import { categoriaAuto, chaveRegra } from '@/lib/financas'
import { importar as importarLinhas, lancar as lancarNoBanco, type Conta, type ResultadoImportacao } from '@/lib/financas-banco'
import type { Linha } from '@/lib/importar'

type Resultado<T = unknown> = { erro?: string; dados?: T }

async function usuario() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) throw new Error('Sessão expirada; entre de novo.')
  return { supabase, userId: data.claims.sub }
}

async function tentar<T>(f: () => Promise<T>): Promise<Resultado<T>> {
  try { return { dados: await f() } } catch (e) { return { erro: (e as Error).message } } finally { revalidatePath('/', 'layout') }
}

const data = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null

async function contaDe(id: string) {
  const { supabase, userId } = await usuario()
  const { data: conta } = await supabase.from('contas').select('*').eq('id', id).single()
  if (!conta) throw new Error('Escolha a conta.')
  return { supabase, userId, conta: conta as Conta }
}

// ---------- Contas ----------

export type DadosConta = { id?: string; nome: string; banco: string; tipo: Conta['tipo']; principal: boolean; fecha: number | null; vence: number | null; limite: number | null }

export async function salvarConta(d: DadosConta) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    if (!d.nome?.trim()) throw new Error('Dê um nome à conta.')
    const cartao = d.tipo === 'cartao'
    if (cartao && (!d.fecha || !d.vence)) throw new Error('Cartão precisa do dia do fechamento e do vencimento.')
    const linha = { nome: d.nome.trim(), banco: d.banco, tipo: d.tipo, principal: d.tipo === 'corrente' && d.principal,
      fecha: cartao ? d.fecha : null, vence: cartao ? d.vence : null, limite: cartao ? d.limite : null }
    if (linha.principal) await supabase.from('contas').update({ principal: false }).eq('user_id', userId).neq('id', d.id ?? '00000000-0000-0000-0000-000000000000')
    const r = d.id ? await supabase.from('contas').update(linha).eq('id', d.id) : await supabase.from('contas').insert(linha)
    if (r.error) throw new Error(r.error.message)
  })
}

/** Conta com transações é só arquivada (some das listas, o histórico fica). */
export async function apagarConta(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const { count } = await supabase.from('transacoes').select('id', { count: 'exact', head: true }).eq('conta_id', id)
    const r = count ? await supabase.from('contas').update({ arquivada: true, principal: false }).eq('id', id) : await supabase.from('contas').delete().eq('id', id)
    if (r.error) throw new Error(r.error.message)
    return count ? 'arquivada' : 'apagada'
  })
}

// ---------- Lançar, importar ----------

export type DadosLancamento = { conta_id: string; data: string; descricao: string; valor: number; parcelas: number; categoria_id: string | null }

export async function lancar(d: DadosLancamento) {
  return tentar(async () => {
    const { supabase, userId, conta } = await contaDe(d.conta_id)
    if (!data(d.data)) throw new Error('Data inválida.')
    if (!Number.isFinite(d.valor) || !d.valor) throw new Error('Falta o valor.')
    let categoria_id = d.categoria_id
    if (!categoria_id) {
      const [{ data: regras }, { data: cats }] = await Promise.all([supabase.from('regras').select('trecho, categoria_id'), supabase.from('categorias').select('id, nome, pai_id, grupo')])
      categoria_id = categoriaAuto(d.descricao, regras ?? [], (cats ?? []).filter(c => c.grupo === (d.valor > 0 ? 'entrada' : 'despesa')))
    }
    return lancarNoBanco(supabase, userId, conta, { ...d, categoria_id, origem: 'manual' })
  })
}

export async function importarArquivo(conta_id: string, nome: string, linhas: Linha[]) {
  return tentar<ResultadoImportacao>(async () => {
    const { supabase, userId, conta } = await contaDe(conta_id)
    if (!Array.isArray(linhas) || linhas.length > 5000) throw new Error('Arquivo grande demais (máximo 5.000 linhas).')
    const limpas = linhas.filter(l => data(l.data) && typeof l.descricao === 'string' && Number.isFinite(l.valor) && l.valor && typeof l.externo_id === 'string')
      .map(l => ({ ...l, descricao: l.descricao.slice(0, 300), externo_id: l.externo_id.slice(0, 300) }))
    if (!limpas.length) throw new Error('Não achei transações neste arquivo.')
    const venc = conta.tipo === 'cartao' ? nome.match(/(\d{4}-\d{2}-\d{2})/)?.[1] ?? null : null
    return importarLinhas(supabase, userId, conta, limpas, venc, /\.ofx$/i.test(nome) ? 'ofx' : 'csv')
  })
}

// ---------- Revisão e edição ----------

/** Dá a categoria; com "lembrar", vira regra e arruma as outras da revisão com o mesmo trecho. */
export async function categorizar(id: string, categoria_id: string, lembrar: boolean) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const { data: t, error } = await supabase.from('transacoes').update({ categoria_id, revisar: false, sugestao_id: null }).eq('id', id).select('descricao, compra_id').single()
    if (error) throw new Error(error.message)
    if (t.compra_id) await supabase.from('transacoes').update({ categoria_id, revisar: false }).eq('compra_id', t.compra_id)
    if (!lembrar) return 0
    const trecho = chaveRegra(t.descricao)
    if (trecho.length < 2 || /^(PIX|TED|DOC|TRANSF)/.test(trecho)) return 0 // nome de pessoa não vira regra
    await supabase.from('regras').upsert({ user_id: userId, trecho, categoria_id }, { onConflict: 'user_id,trecho' })
    const { data: outras } = await supabase.from('transacoes').select('id, descricao').eq('revisar', true)
    const iguais = (outras ?? []).filter(o => chaveRegra(o.descricao).includes(trecho)).map(o => o.id)
    if (iguais.length) await supabase.from('transacoes').update({ categoria_id, revisar: false, sugestao_id: null }).in('id', iguais)
    return iguais.length
  })
}

export async function editarTransacao(id: string, d: { descricao: string; categoria_id: string | null; notas: string | null; data: string; valor: number }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!data(d.data) || !Number.isFinite(d.valor) || !d.valor) throw new Error('Data ou valor inválido.')
    const { error } = await supabase.from('transacoes').update({ descricao: d.descricao.trim() || 'Sem descrição', categoria_id: d.categoria_id, revisar: !d.categoria_id,
      notas: d.notas || null, data: d.data, valor: d.valor }).eq('id', id)
    if (error) throw new Error(error.message)
  })
}

/** Apaga a linha; numa compra parcelada, `toda` apaga todas as parcelas. */
export async function apagarTransacao(id: string, toda: boolean) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const { data: t } = await supabase.from('transacoes').select('compra_id').eq('id', id).single()
    const r = toda && t?.compra_id ? await supabase.from('transacoes').delete().eq('compra_id', t.compra_id) : await supabase.from('transacoes').delete().eq('id', id)
    if (r.error) throw new Error(r.error.message)
  })
}

// ---------- Mês que começa no salário ----------

export async function confirmarSalario(mes: string, dia: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!/^\d{4}-\d{2}$/.test(mes) || !data(dia)) throw new Error('Data inválida.')
    const { data: pref } = await supabase.from('preferencias').select('salarios').maybeSingle()
    const { error } = await supabase.from('preferencias').upsert({ salarios: { ...(pref?.salarios ?? {}), [mes]: dia }, atualizado_em: new Date().toISOString() })
    if (error) throw new Error(error.message)
  })
}
