// Leituras de Finanças que mais de uma tela usa (Painel, Início, Agenda, alertas). Recebe o cliente (RLS ou admin) e o dono.
import type { SupabaseClient } from '@supabase/supabase-js'
import { dataQueConta, limitesDoMes, mesFinanceiro, resumoDoMes, saldoAtual, salarioPrevisto, somarMeses, vencimentoDaCompra, diaNoMes, type RecR } from './financas'
import type { Categoria, Conta, Transacao } from './financas-banco'

export const CAMPOS_TX = 'id, conta_id, data, descricao, nome, valor, categoria_id, revisar, sugestao_id, fatura, compra_id, parcela, parcelas, origem, notas, criado_em'
export type Recorrencia = RecR & { conta_id: string | null }
export type ContaSaldo = Conta & { saldo: number | null; saldo_em: string | null; recarga: number | null; recarga_dia: number | null }

/** A API devolve no máximo 1000 linhas por vez: busca todas em páginas. */
export async function todas<T>(consulta: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const linhas: T[] = []
  for (let de = 0; ; de += 1000) {
    const { data, error } = await consulta(de, de + 999)
    if (error) throw new Error(error.message)
    linhas.push(...(data ?? []))
    if ((data ?? []).length < 1000) return linhas
  }
}

/** Transações que contam no período [de, ate]: cartão pelo vencimento da fatura, o resto pela data. */
export const queContam = (db: SupabaseClient, userId: string, de: string, ate: string) => todas<Transacao>((a, b) =>
  db.from('transacoes').select(CAMPOS_TX).eq('user_id', userId)
    .or(`and(fatura.gte.${de},fatura.lte.${ate}),and(fatura.is.null,data.gte.${de},data.lte.${ate})`).order('data').range(a, b))

/** Tudo de Finanças para um mês financeiro: contas com saldo, categorias, recorrências e o resumo "posso gastar". */
export async function carregarMes(db: SupabaseClient, userId: string, hoje: string, mesPedido?: string) {
  const [{ data: contas }, { data: cats }, { data: recs }, { data: pref }] = await Promise.all([
    db.from('contas').select('*').eq('user_id', userId).eq('arquivada', false).order('criado_em'),
    db.from('categorias').select('id, nome, pai_id, grupo, icone, cor, fixa, ordem, orcamento').eq('user_id', userId).order('ordem'),
    // Só a renda (salário) entra no cálculo: contas fixas e assinaturas caem como gasto comum quando aparecem no extrato.
    db.from('recorrencias').select('*').eq('user_id', userId).eq('tipo', 'renda').order('dia'),
    db.from('preferencias').select('salarios, financas').eq('user_id', userId).maybeSingle(),
  ])
  const salarios = (pref?.salarios ?? {}) as Record<string, string>
  const mesHoje = mesFinanceiro(hoje, salarios)
  const mes = mesPedido && /^\d{4}-\d{2}$/.test(mesPedido) ? mesPedido : mesHoje
  const { inicio, fim } = limitesDoMes(mes, salarios)
  const contam = await queContam(db, userId, inicio, fim)
  const contasL = (contas ?? []) as ContaSaldo[]
  const resumo = resumoDoMes({ txs: contam.map(t => ({ ...t, valor: Number(t.valor) })), contas: contasL, cats: (cats ?? []) as Categoria[], recs: ((recs ?? []) as Recorrencia[]).map(r => ({ ...r, valor: Number(r.valor) })), hoje, inicio, fim })
  return { contas: contasL, categorias: (cats ?? []) as (Categoria & { orcamento: number | null })[], recorrencias: (recs ?? []) as Recorrencia[], salarios,
    financas: (pref?.financas ?? { colchao: 500 }) as { colchao: number }, mes, mesHoje, inicio, fim, contam, resumo }
}

/** Saldo de hoje de cada conta não-cartão (último informado + o que veio depois) e a fatura aberta de cada cartão. */
export async function saldos(db: SupabaseClient, userId: string, contas: ContaSaldo[], hoje: string) {
  const r: Record<string, { valor: number; atualizado: string | null; rotulo: string }> = {}
  await Promise.all(contas.map(async c => {
    if (c.tipo === 'cartao' && c.fecha && c.vence) {
      const venc = vencimentoDaCompra(hoje, c.fecha, c.vence)
      const { data } = await db.from('transacoes').select('valor, categoria_id').eq('conta_id', c.id).eq('fatura', venc)
      const { data: ult } = await db.from('transacoes').select('data').eq('conta_id', c.id).in('origem', ['ofx', 'csv', 'pluggy']).order('data', { ascending: false }).limit(1)
      r[c.id] = { valor: -(data ?? []).reduce((s, t) => s + Number(t.valor), 0), atualizado: ult?.[0]?.data ?? null, rotulo: `fatura de ${venc.slice(8, 10)}/${venc.slice(5, 7)}` }
      return
    }
    const txs = await todas<{ data: string; valor: number }>((a, b) => {
      let q = db.from('transacoes').select('data, valor').eq('conta_id', c.id)
      if (c.saldo_em) q = q.gt('data', c.saldo_em)
      return q.range(a, b)
    })
    const { data: ult } = await db.from('transacoes').select('data').eq('conta_id', c.id).in('origem', ['ofx', 'csv', 'pluggy']).order('data', { ascending: false }).limit(1)
    const atualizado = [c.saldo_em, ult?.[0]?.data].filter(Boolean).sort().at(-1) ?? null
    r[c.id] = { valor: saldoAtual(c.saldo == null ? null : Number(c.saldo), c.saldo_em, txs.map(t => ({ ...t, valor: Number(t.valor) }))), atualizado, rotulo: c.saldo == null && !txs.length ? 'sem saldo' : 'saldo' }
  }))
  return r
}

export type Vencimento = { data: string; nome: string; valor: number; tipo: 'fatura' | 'fixa' | 'renda'; conta_id: string | null }

/** Contas a pagar e receber entre `de` e `ate`: faturas dos cartões, fixas/assinaturas ainda não pagas e a renda prevista. */
export async function vencimentos(db: SupabaseClient, userId: string, de: string, ate: string, ctx?: Awaited<ReturnType<typeof carregarMes>>) {
  const base = ctx ?? await carregarMes(db, userId, de)
  const itens: Vencimento[] = []
  for (const c of base.contas.filter(c => c.tipo === 'cartao' && c.fecha && c.vence)) {
    const { data } = await db.from('transacoes').select('fatura, valor, categoria_id').eq('conta_id', c.id).gte('fatura', de).lte('fatura', ate)
    const mov = new Set(base.categorias.filter(x => x.grupo === 'movimento').map(x => x.id))
    const por = new Map<string, number>()
    for (const t of data ?? []) if (!t.categoria_id || !mov.has(t.categoria_id)) por.set(t.fatura, (por.get(t.fatura) ?? 0) - Number(t.valor))
    for (const [data, valor] of por) if (valor > 0) itens.push({ data, nome: `Fatura ${c.nome}`, valor, tipo: 'fatura', conta_id: c.id })
  }
  // Recorrências: uma ocorrência por mês do calendário no período; some se já foi paga no mês financeiro dela.
  const pendentes = new Set(base.resumo.fixasPendentes.map(r => r.id))
  for (let m = de.slice(0, 7); m <= ate.slice(0, 7); m = somarMeses(m, 1)) {
    for (const r of base.recorrencias.filter(r => r.ativa)) {
      const data = r.tipo === 'renda' ? (base.salarios[m] ?? salarioPrevisto(m)) : diaNoMes(m, r.dia)
      if (data < de || data > ate) continue
      const doMesAtual = data >= base.inicio && data <= base.fim
      if (doMesAtual && r.tipo !== 'renda' && !pendentes.has(r.id)) continue
      itens.push({ data, nome: r.nome, valor: Number(r.valor), tipo: r.tipo === 'renda' ? 'renda' : 'fixa', conta_id: r.conta_id })
    }
  }
  return itens.sort((a, b) => a.data.localeCompare(b.data))
}

export { dataQueConta }
