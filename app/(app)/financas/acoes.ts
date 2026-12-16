'use server'
// Ações de Finanças. Tudo pelo cliente do usuário (RLS).
import { revalidatePath } from 'next/cache'
import { supabaseServidor } from '@/lib/supabase/server'
import { categoriaAuto, categoriaFixa, regraFixa, chaveRegra, generica, nomeDe } from '@/lib/financas'
import { sugerirCategorias } from '@/lib/gemini'
import { podeIrAoGemini } from '@/lib/financas'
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

export type DadosConta = { id?: string; nome: string; banco: string; tipo: Conta['tipo']; principal: boolean; fecha: number | null; vence: number | null; limite: number | null
  saldo: number | null; saldo_em: string | null; recarga: number | null; recarga_dia: number | null }

export async function salvarConta(d: DadosConta) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    if (!d.nome?.trim()) throw new Error('Dê um nome à conta.')
    const cartao = d.tipo === 'cartao'
    if (cartao && (!d.fecha || !d.vence)) throw new Error('Cartão precisa do dia do fechamento e do vencimento.')
    const linha = { nome: d.nome.trim(), banco: d.banco, tipo: d.tipo, principal: d.tipo === 'corrente' && d.principal,
      fecha: cartao ? d.fecha : null, vence: cartao ? d.vence : null, limite: cartao ? d.limite : null,
      saldo: cartao || d.saldo == null || !Number.isFinite(d.saldo) ? null : d.saldo, saldo_em: cartao || d.saldo == null ? null : data(d.saldo_em) ?? new Date().toISOString().slice(0, 10),
      recarga: cartao ? null : d.recarga || null, recarga_dia: cartao || !d.recarga ? null : Math.min(31, Math.max(1, d.recarga_dia ?? 1)) }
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
      const fixa = regraFixa(d.descricao, d.valor)
      categoria_id = (fixa && categoriaFixa(fixa.categoria, cats ?? [])) || categoriaAuto(d.descricao, regras ?? [], (cats ?? []).filter(c => c.grupo === (d.valor > 0 ? 'entrada' : 'despesa')))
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

type Banco = Awaited<ReturnType<typeof usuario>>['supabase']
/** Transações do mesmo estabelecimento: a chave da descrição contém o trecho da regra. */
async function mesmasDe(supabase: Banco, trecho: string) {
  const todas: { id: string; descricao: string; nome: string | null }[] = []
  for (let de = 0; de < 20000; de += 1000) {
    const { data, error } = await supabase.from('transacoes').select('id, descricao, nome').order('id').range(de, de + 999)
    if (error) throw new Error(error.message)
    todas.push(...(data ?? []))
    if ((data ?? []).length < 1000) break
  }
  return todas.filter(o => chaveRegra(o.descricao).includes(trecho))
}
async function emLotes(ids: string[], f: (ids: string[]) => PromiseLike<{ error: { message: string } | null }>) {
  for (let i = 0; i < ids.length; i += 200) { const r = await f(ids.slice(i, i + 200)); if (r.error) throw new Error(r.error.message) }
}

/** Dá a categoria; com "lembrar", vira regra e arruma todas as outras com o mesmo trecho. */
export async function categorizar(id: string, categoria_id: string, lembrar: boolean) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const { data: t, error } = await supabase.from('transacoes').update({ categoria_id, revisar: false, sugestao_id: null }).eq('id', id).select('descricao, nome, compra_id').single()
    if (error) throw new Error(error.message)
    if (t.compra_id) await supabase.from('transacoes').update({ categoria_id, revisar: false }).eq('compra_id', t.compra_id)
    if (!lembrar) return 0
    const trecho = chaveRegra(t.descricao)
    if (trecho.length < 2 || generica(trecho)) return -1 // descrição igual para toda compra ("CARTAO VISA") não vira regra
    // O nome que você deu vai junto na regra: as próximas já chegam com ele.
    await supabase.from('regras').upsert({ user_id: userId, trecho, categoria_id, ...(t.nome && { nome: t.nome }) }, { onConflict: 'user_id,trecho' })
    // Todas as do mesmo estabelecimento (não só as da revisão) passam a ter esta categoria e, se sem nome, o nome.
    const iguais = (await mesmasDe(supabase, trecho)).filter(o => o.id !== id)
    if (iguais.length) await emLotes(iguais.map(o => o.id), ids => supabase.from('transacoes').update({ categoria_id, revisar: false, sugestao_id: null }).in('id', ids))
    const semNome = iguais.filter(o => !o.nome).map(o => o.id)
    if (t.nome && semNome.length) await emLotes(semNome, ids => supabase.from('transacoes').update({ nome: t.nome }).in('id', ids))
    return iguais.length
  })
}

/** Troca o nome que aparece (o texto do banco fica guardado). Com "lembrar", as próximas com o mesmo trecho chegam com este nome. */
export async function renomear(id: string, nome: string, lembrar: boolean) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const limpo = nome.trim().slice(0, 80) || null
    const { data: t, error } = await supabase.from('transacoes').update({ nome: limpo }).eq('id', id).select('descricao, compra_id, categoria_id').single()
    if (error) throw new Error(error.message)
    if (t.compra_id) await supabase.from('transacoes').update({ nome: limpo }).eq('compra_id', t.compra_id)
    if (!lembrar || !limpo) return 0
    const trecho = chaveRegra(t.descricao)
    if (trecho.length < 2 || generica(trecho)) return -1
    const { data: ja } = await supabase.from('regras').select('id').eq('trecho', trecho).maybeSingle()
    if (ja) await supabase.from('regras').update({ nome: limpo }).eq('id', ja.id)
    else await supabase.from('regras').insert({ user_id: userId, trecho, nome: limpo, categoria_id: null })
    // Todas as do mesmo estabelecimento passam a ter este nome, inclusive as que já tinham outro.
    const iguais = (await mesmasDe(supabase, trecho)).filter(o => o.id !== id).map(o => o.id)
    if (iguais.length) await emLotes(iguais, ids => supabase.from('transacoes').update({ nome: limpo }).in('id', ids))
    return iguais.length
  })
}

/** IA1: palpite do Gemini para as gastos da revisão que ainda não têm sugestão. Só a descrição sai; pessoas (Pix, TED…) ficam de fora. */
export async function sugerirLote() {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    if (!process.env.GEMINI_API_KEY) throw new Error('Gemini sem chave (GEMINI_API_KEY).')
    const [{ data: pend }, { data: cats }] = await Promise.all([
      supabase.from('transacoes').select('id, descricao').eq('revisar', true).is('sugestao_id', null).lt('valor', 0).limit(100),
      supabase.from('categorias').select('id, nome, pai_id, grupo'),
    ])
    const alvo = (pend ?? []).filter(t => podeIrAoGemini(t.descricao))
    const nomes = (cats ?? []).filter(c => !c.pai_id && c.grupo !== 'movimento')
    if (!alvo.length || !nomes.length) return 0
    const palpites = await sugerirCategorias([...new Set(alvo.map(t => t.descricao))], nomes.map(c => c.nome))
    let n = 0
    for (const t of alvo) {
      const cat = nomes.find(c => c.nome === palpites[t.descricao])
      if (!cat) continue
      const { error } = await supabase.from('transacoes').update({ sugestao_id: cat.id }).eq('id', t.id).eq('user_id', userId)
      if (error) throw new Error(error.message)
      n++
    }
    return n
  })
}

/** Aceita as sugestões marcadas: a sugestão vira categoria. Não cria regra (isso fica para a revisão uma a uma). */
export async function aplicarSugestoes(ids: string[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!ids.length) return 0
    const { data: linhas, error } = await supabase.from('transacoes').select('id, sugestao_id, compra_id').in('id', ids.slice(0, 200)).eq('revisar', true).not('sugestao_id', 'is', null)
    if (error) throw new Error(error.message)
    const porCat = new Map<string, string[]>()
    for (const l of linhas ?? []) porCat.set(l.sugestao_id!, [...(porCat.get(l.sugestao_id!) ?? []), l.id])
    for (const [cat, lote] of porCat) {
      const r = await supabase.from('transacoes').update({ categoria_id: cat, revisar: false, sugestao_id: null }).in('id', lote)
      if (r.error) throw new Error(r.error.message)
      const compras = (linhas ?? []).filter(l => lote.includes(l.id) && l.compra_id).map(l => l.compra_id!)
      if (compras.length) await supabase.from('transacoes').update({ categoria_id: cat, revisar: false }).in('compra_id', compras)
    }
    return linhas?.length ?? 0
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

// ---------- Leva (b) e (c): orçamento, fixas, metas, dívidas, pessoas, simulador ----------

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? v : null
const txt = (v: unknown, max = 200) => typeof v === 'string' ? v.trim().slice(0, max) : ''

/** Insere ou altera uma linha só com os campos da lista; `id` decide entre os dois. */
async function gravar(tabela: string, id: string | undefined, linha: Record<string, unknown>) {
  const { supabase } = await usuario()
  const r = id ? await supabase.from(tabela).update(linha).eq('id', id) : await supabase.from(tabela).insert(linha)
  if (r.error) throw new Error(r.error.message)
}
async function remover(tabela: string, id: string) {
  const { supabase } = await usuario()
  const r = await supabase.from(tabela).delete().eq('id', id)
  if (r.error) throw new Error(r.error.message)
}

export async function salvarOrcamento(categoria_id: string, valor: number | null) {
  return tentar(() => gravar('categorias', categoria_id, { orcamento: valor && valor > 0 ? valor : null }))
}

export type DadosRecorrencia = { id?: string; nome: string; tipo: 'fixa' | 'assinatura' | 'renda'; valor: number; dia: number; trecho: string | null; categoria_id: string | null; conta_id: string | null; ativa: boolean }
export async function salvarRecorrencia(d: DadosRecorrencia) {
  return tentar(async () => {
    if (!txt(d.nome)) throw new Error('Dê um nome.')
    if (!num(d.valor) || d.valor <= 0) throw new Error('Falta o valor.')
    await gravar('recorrencias', d.id, { nome: txt(d.nome), tipo: d.tipo, valor: d.valor, dia: Math.min(31, Math.max(1, Math.round(d.dia) || 1)),
      trecho: chaveRegra(txt(d.trecho) || txt(d.nome)) || null, categoria_id: d.categoria_id || null, conta_id: d.conta_id || null, ativa: d.ativa !== false })
  })
}
export const apagarRecorrencia = async (id: string) => tentar(() => remover('recorrencias', id))

/** "É fixa/assinatura/salário": cria a recorrência a partir de uma transação (o trecho liga as próximas). */
/** Do Achado no extrato vêm também nome, valor e dia (o do meio dos meses). */
export async function marcarRecorrencia(transacao_id: string, tipo: DadosRecorrencia['tipo'], { nome, valor, dia }: { nome?: string; valor?: number; dia?: number } = {}) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const { data: t } = await supabase.from('transacoes').select('descricao, nome, valor, data, categoria_id, conta_id').eq('id', transacao_id).single()
    if (!t) throw new Error('Transação não encontrada.')
    const trecho = chaveRegra(t.descricao)
    if (trecho.length < 2) throw new Error('A descrição é curta demais para reconhecer as próximas.')
    await gravar('recorrencias', undefined, { nome: (nome?.trim() || nomeDe(t)).slice(0, 80), tipo, valor: Math.abs(valor ?? Number(t.valor)), dia: dia ?? Number(t.data.slice(8, 10)), trecho, categoria_id: t.categoria_id, conta_id: t.conta_id })
  })
}

export async function salvarMeta(d: { id?: string; nome: string; alvo: number; conta_id: string | null }) {
  return tentar(async () => {
    if (!txt(d.nome) || !num(d.alvo) || d.alvo <= 0) throw new Error('Dê um nome e um valor alvo.')
    await gravar('metas', d.id, { nome: txt(d.nome), alvo: d.alvo, conta_id: d.conta_id || null })
  })
}
export const apagarMeta = async (id: string) => tentar(() => remover('metas', id))

export async function salvarDivida(d: { id?: string; nome: string; saldo: number; parcela: number; juros: number; fim: string | null; notas: string | null }) {
  return tentar(async () => {
    if (!txt(d.nome) || num(d.saldo) == null || !num(d.parcela)) throw new Error('Preencha nome, saldo e parcela.')
    await gravar('dividas', d.id, { nome: txt(d.nome), saldo: d.saldo, parcela: d.parcela, juros: num(d.juros) ?? 0, fim: data(d.fim), notas: txt(d.notas, 500) || null })
  })
}
export const apagarDivida = async (id: string) => tentar(() => remover('dividas', id))

/** valor > 0: a pessoa me deve; < 0: eu devo. */
export async function salvarAcerto(d: { id?: string; pessoa: string; descricao: string; valor: number; data: string }) {
  return tentar(async () => {
    if (!txt(d.pessoa) || !num(d.valor)) throw new Error('Preencha a pessoa e o valor.')
    await gravar('acertos', d.id, { pessoa: txt(d.pessoa, 80), descricao: txt(d.descricao), valor: d.valor, data: data(d.data) ?? new Date().toISOString().slice(0, 10) })
  })
}
export const quitarAcerto = async (id: string, quitado: boolean) => tentar(() => gravar('acertos', id, { quitado_em: quitado ? new Date().toISOString().slice(0, 10) : null }))
export const apagarAcerto = async (id: string) => tentar(() => remover('acertos', id))

/** Dividir compra: partes iguais entre mim e as pessoas; cada pessoa fica me devendo a parte dela. */
export async function dividirCompra(transacao_id: string, pessoas: string[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const nomes = [...new Set(pessoas.map(p => txt(p, 80)).filter(Boolean))]
    if (!nomes.length) throw new Error('Escreva com quem dividiu.')
    const { data: t } = await supabase.from('transacoes').select('descricao, valor, data').eq('id', transacao_id).single()
    if (!t) throw new Error('Transação não encontrada.')
    const parte = Math.round((Math.abs(Number(t.valor)) / (nomes.length + 1)) * 100) / 100
    const r = await supabase.from('acertos').insert(nomes.map(pessoa => ({ pessoa, descricao: t.descricao, valor: Number(t.valor) < 0 ? parte : -parte, data: t.data, transacao_id })))
    if (r.error) throw new Error(r.error.message)
    return parte
  })
}

export async function salvarCenario(d: { id?: string; nome: string; blocos: unknown[]; ajustes: Record<string, number>; ordem: number }) {
  return tentar(async () => {
    if (!Array.isArray(d.blocos) || d.blocos.length > 30) throw new Error('Cenário grande demais.')
    if (!d.id) {
      const { supabase } = await usuario()
      const { count } = await supabase.from('cenarios').select('id', { count: 'exact', head: true })
      if ((count ?? 0) >= 3) throw new Error('Até 3 cenários. Apague um para criar outro.')
    }
    await gravar('cenarios', d.id, { nome: txt(d.nome, 60) || 'Cenário', blocos: d.blocos, ajustes: d.ajustes ?? {}, ordem: d.ordem })
  })
}
export const apagarCenario = async (id: string) => tentar(() => remover('cenarios', id))

export async function salvarColchao(colchao: number) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const { data: pref } = await supabase.from('preferencias').select('financas').maybeSingle()
    const r = await supabase.from('preferencias').upsert({ financas: { ...(pref?.financas ?? {}), colchao: Math.max(0, num(colchao) ?? 500) }, atualizado_em: new Date().toISOString() })
    if (r.error) throw new Error(r.error.message)
  })
}

// ---------- Meu Pluggy ----------

export async function adicionarPluggy(id: string) {
  return tentar(async () => {
    const { userId } = await usuario()
    const { itemValido } = await import('@/lib/pluggy')
    const { conferirItem, guardarItens, itensDe, sincronizarPluggy, temPluggy } = await import('@/lib/pluggy-servidor')
    const { supabaseAdmin } = await import('@/lib/supabase/server')
    if (!temPluggy()) throw new Error('Faltam as chaves do Pluggy na Vercel.')
    id = id.trim()
    if (!itemValido(id)) throw new Error('Esse não parece um ID de conexão (é um código com hífens).')
    const admin = supabaseAdmin()
    const itens = await itensDe(admin, userId)
    if (itens.some(i => i.id === id)) throw new Error('Essa conexão já está aqui.')
    await guardarItens(admin, userId, [...itens, await conferirItem(id)])
    return sincronizarPluggy(admin, userId)
  })
}

export async function abrirPluggy() {
  return tentar(async () => {
    await usuario()
    const { tokenConnect, temPluggy } = await import('@/lib/pluggy-servidor')
    if (!temPluggy()) throw new Error('Faltam as chaves do Pluggy na Vercel.')
    return tokenConnect()
  })
}

export async function removerPluggy(id: string) {
  return tentar(async () => {
    const { userId } = await usuario()
    const { guardarItens, itensDe } = await import('@/lib/pluggy-servidor')
    const { supabaseAdmin } = await import('@/lib/supabase/server')
    const admin = supabaseAdmin()
    await guardarItens(admin, userId, (await itensDe(admin, userId)).filter(i => i.id !== id))
  })
}

export async function sincronizarAgora(tudo = false) {
  return tentar(async () => {
    const { userId } = await usuario()
    const { sincronizarPluggy } = await import('@/lib/pluggy-servidor')
    const { supabaseAdmin } = await import('@/lib/supabase/server')
    return sincronizarPluggy(supabaseAdmin(), userId, tudo)
  })
}

/** Ao abrir Finanças: lê o Meu Pluggy se a última leitura tem mais de meia hora. Sem revalidar: a tela só recarrega se veio algo. */
export async function sincronizarAoAbrir(): Promise<Resultado<number>> {
  try {
    const { userId } = await usuario()
    const { sincronizarSeVelho, temPluggy } = await import('@/lib/pluggy-servidor')
    if (!temPluggy()) return { dados: 0 }
    const { supabaseAdmin } = await import('@/lib/supabase/server')
    const n = await sincronizarSeVelho(supabaseAdmin(), userId)
    if (n) revalidatePath('/', 'layout')
    return { dados: n }
  } catch (e) { return { erro: (e as Error).message } }
}
