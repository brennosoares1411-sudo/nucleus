import { menorPreco } from '@/lib/mundo'
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { dataQueConta, limitesDoMes, mesFinanceiro, resumoDoMes, salarioPrevisto, somarMeses, vencimentoDaCompra } from '@/lib/financas'
import { garantirCategorias, type Conta, type Transacao } from '@/lib/financas-banco'
import { CAMPOS_TX, carregarMes, queContam, saldos, todas, vencimentos, type Recorrencia } from '@/lib/financas-dados'
import { TelaFinancas, type Dados } from './tela'
import { ABAS, type Aba } from './comum'

export default async function Financas({ searchParams }: { searchParams: Promise<{ m?: string; aba?: string; f?: string; cartao?: string; cat?: string; item?: string }> }) {
  const q = await searchParams
  const aba: Aba = (ABAS as readonly string[]).includes(q.aba ?? '') ? q.aba as Aba : 'painel'
  const supabase = await supabaseServidor()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims!.claims.sub
  await garantirCategorias(supabase, userId)
  const hoje = hojeSP().data

  const ctx = await carregarMes(supabase, userId, hoje, q.m)
  const { contas, categorias, salarios, mes, mesHoje, inicio, fim } = ctx
  const { data: revisar } = await supabase.from('transacoes').select(CAMPOS_TX).eq('revisar', true).order('data', { ascending: false }).limit(200)
  const dados: Dados = { aba, hoje, mes, mesHoje, inicio, fim, contas, categorias, revisar: (revisar ?? []) as Transacao[], resumo: ctx.resumo, recorrencias: ctx.recorrencias, filtroCat: q.cat ?? null }

  // Lista do mês por data de compra (parcela 2+ no vencimento da sua fatura): Transações e o "dia a dia" do Painel.
  if (aba === 'transacoes' || aba === 'painel') {
    const [doDia, { data: parcelas }] = await Promise.all([
      todas<Transacao>((a, b) => supabase.from('transacoes').select(CAMPOS_TX).gte('data', inicio).lte('data', fim).or('parcela.is.null,parcela.eq.1').order('data', { ascending: false }).range(a, b)),
      supabase.from('transacoes').select(CAMPOS_TX).gt('parcela', 1).gte('fatura', inicio).lte('fatura', fim),
    ])
    dados.transacoes = [...doDia, ...(parcelas ?? [])] as Transacao[]
  }

  if (aba === 'painel' || aba === 'metas' || aba === 'contas' || aba === 'fixas' || aba === 'simulador') dados.saldos = await saldos(supabase, userId, contas, hoje)
  if (aba === 'painel') dados.vencimentos = await vencimentos(supabase, userId, hoje, fim, ctx)
  if (aba === 'fixas') dados.vencimentos = await vencimentos(supabase, userId, hoje, somarDias(hoje, 60), ctx)

  if (aba === 'cartao') {
    const cartoes = contas.filter(c => c.tipo === 'cartao' && c.fecha && c.vence) as Conta[]
    const cartao = cartoes.find(c => c.id === q.cartao) ?? cartoes[0]
    if (cartao) {
      const aberta = vencimentoDaCompra(hoje, cartao.fecha!, cartao.vence!)
      const anterior = vencimentoDaCompra(somarDias(aberta, -40), cartao.fecha!, cartao.vence!)
      const sel = /^\d{4}-\d{2}-\d{2}$/.test(q.f ?? '') ? q.f! : (hoje <= anterior ? anterior : aberta)
      const { data: futuras } = await supabase.from('transacoes').select(CAMPOS_TX).eq('conta_id', cartao.id).gte('fatura', anterior).order('data')
      const { data: itens } = sel < anterior ? await supabase.from('transacoes').select(CAMPOS_TX).eq('conta_id', cartao.id).eq('fatura', sel).order('data') : { data: null }
      dados.fatura = { cartao, aberta, anterior, sel, itens: (itens ?? []) as Transacao[], futuras: (futuras ?? []) as Transacao[] }
    }
    dados.cartoes = cartoes
  }

  if (aba === 'metas') {
    const [{ data: metas }, { data: dividas }] = await Promise.all([supabase.from('metas').select('*').order('criado_em'), supabase.from('dividas').select('*').order('criado_em')])
    dados.metas = metas ?? []; dados.dividas = dividas ?? []
  }
  if (aba === 'pessoas') dados.acertos = (await supabase.from('acertos').select('*').order('data', { ascending: false })).data ?? []

  // Relatórios: 12 meses financeiros, cada transação no mês em que conta.
  if (aba === 'relatorios') {
    const de = limitesDoMes(somarMeses(mesHoje, -11), salarios).inicio, ate = limitesDoMes(mesHoje, salarios).fim
    const tipo = new Map(contas.map(c => [c.id, c.tipo]))
    dados.historico = (await queContam(supabase, userId, de, ate)).map(t => ({ ...t, mes: mesFinanceiro(dataQueConta(t, tipo.get(t.conta_id)), salarios) }))
  }

  // Simulador: base de 12 meses a partir do mês atual.
  if (aba === 'simulador') {
    const [{ data: cenarios }, parcelasFuturas] = await Promise.all([
      supabase.from('cenarios').select('*').order('ordem').order('criado_em'),
      todas<Transacao>((a, b) => supabase.from('transacoes').select(CAMPOS_TX).gt('parcelas', 1).gte('fatura', limitesDoMes(mesHoje, salarios).inicio).range(a, b)),
    ])
    const meses = Array.from({ length: 12 }, (_, i) => somarMeses(mesHoje, i))
    const parcelasExistentes = meses.map(m => -parcelasFuturas.filter(t => t.fatura && mesFinanceiro(t.fatura, salarios) === m).reduce((s, t) => s + Number(t.valor), 0))
    // Média dos 3 meses fechados anteriores, por categoria (gasto variável, sem fixas nem parcelas).
    const anteriores = await Promise.all([1, 2, 3].map(async i => {
      const m = somarMeses(mesHoje, -i), l = limitesDoMes(m, salarios)
      const txs = await queContam(supabase, userId, l.inicio, l.fim)
      return resumoDoMes({ txs: txs.map(t => ({ ...t, valor: Number(t.valor) })), contas, cats: categorias, recs: ctx.recorrencias.map(r => ({ ...r, valor: Number(r.valor) })), hoje, inicio: l.inicio, fim: l.fim })
    }))
    const media: Record<string, number> = {}
    for (const r of anteriores) for (const [c, v] of Object.entries(r.porVar)) media[c] = (media[c] ?? 0) + v / 3
    const semCategoria = anteriores.reduce((s, r) => s + r.variavel - Object.values(r.porVar).reduce((x, y) => x + y, 0), 0) / 3
    const ativas = ctx.recorrencias.filter(r => r.ativa)
    const item = /^[0-9a-f-]{36}$/i.test(q.item ?? '') ? (await supabase.from('desejos').select('nome, lojas(preco)').eq('id', q.item!).maybeSingle()).data : null
    dados.simulador = {
      compra: item ? { nome: item.nome, valor: menorPreco(item.lojas) ?? 0 } : undefined,
      meses, parcelasExistentes, media, semCategoria, cenarios: cenarios ?? [], colchao: ctx.financas.colchao ?? 500,
      renda: ativas.filter(r => r.tipo === 'renda').reduce((s, r) => s + Number(r.valor), 0) || ctx.resumo.renda,
      fixas: ativas.filter(r => r.tipo !== 'renda').reduce((s, r) => s + Number(r.valor), 0),
      fixasLista: ativas.filter(r => r.tipo !== 'renda') as Recorrencia[],
      limite: contas.filter(c => c.tipo === 'cartao').reduce((s, c) => s + Number(c.limite ?? 0), 0) || null,
    }
  }

  // Confirmação do salário: a partir de 3 dias antes do previsto, se o mês de hoje não foi confirmado.
  const proximo = somarMeses(mesHoje, 1)
  const alvo = !salarios[proximo] && hoje >= somarDias(salarioPrevisto(proximo), -3) ? proximo : !salarios[mesHoje] ? mesHoje : null
  if (alvo) {
    const previsto = salarioPrevisto(alvo)
    const salCat = categorias.find(c => c.nome === 'Salário' && !c.pai_id)?.id
    const { data: caiu } = salCat ? await supabase.from('transacoes').select('data').eq('categoria_id', salCat).gte('data', somarDias(previsto, -6)).lte('data', somarDias(previsto, 6)).order('data').limit(1) : { data: [] }
    dados.salario = { mes: alvo, previsto, detectado: caiu?.[0]?.data ?? null }
  }

  return <TelaFinancas {...dados} />
}
