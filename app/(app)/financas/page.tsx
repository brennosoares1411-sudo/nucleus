import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { dataQueConta, limitesDoMes, mesFinanceiro, salarioPrevisto, somarMeses, vencimentoDaCompra } from '@/lib/financas'
import { aplicarRegrasFixas, garantirCategorias, tirarParcelasSemMarca, type Conta, type Transacao } from '@/lib/financas-banco'
import { CAMPOS_TX, carregarMes, queContam, saldos, todas, vencimentos } from '@/lib/financas-dados'
import { TelaFinancas, type Dados } from './tela'
import { ABAS, type Aba } from './comum'

export default async function Financas({ searchParams }: { searchParams: Promise<{ m?: string; aba?: string; f?: string; cartao?: string; cat?: string; item?: string }> }) {
  const q = await searchParams
  const aba: Aba = (ABAS as readonly string[]).includes(q.aba ?? '') ? q.aba as Aba : 'painel'
  const supabase = await supabaseServidor()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims!.claims.sub
  const hoje = hojeSP().data

  // Tudo que não depende do resto sai junto: cada ida ao banco custa uma viagem de rede.
  const buscarRevisar = () => supabase.from('transacoes').select(CAMPOS_TX).eq('revisar', true).order('data', { ascending: false }).limit(200)
  await Promise.all([aplicarRegrasFixas(supabase, userId).catch(() => {}), tirarParcelasSemMarca(supabase, userId, somarDias(hoje, -75)).catch(() => {})])
  let [ctx, { data: revisar }] = await Promise.all([carregarMes(supabase, userId, hoje, q.m), buscarRevisar()])
  if (!ctx.categorias.length) { await garantirCategorias(supabase, userId); ctx = await carregarMes(supabase, userId, hoje, q.m) }
  const { contas, categorias, salarios, mes, mesHoje, inicio, fim } = ctx
  const dados: Dados = { aba, hoje, mes, mesHoje, inicio, fim, contas, categorias, revisar: (revisar ?? []) as Transacao[], resumo: ctx.resumo, recorrencias: ctx.recorrencias, filtroCat: q.cat ?? null }

  // Lista do mês por data de compra (parcela 2+ no vencimento da sua fatura): Transações e o "dia a dia" do Painel.
  // Lista, saldos e vencimentos não dependem um do outro: saem juntos.
  const listaDoMes = async () => {
    const [doDia, { data: parcelas }] = await Promise.all([
      todas<Transacao>((a, b) => supabase.from('transacoes').select(CAMPOS_TX).gte('data', inicio).lte('data', fim).or('parcela.is.null,parcela.eq.1').order('data', { ascending: false }).range(a, b)),
      supabase.from('transacoes').select(CAMPOS_TX).gt('parcela', 1).gte('fatura', inicio).lte('fatura', fim),
    ])
    dados.transacoes = [...doDia, ...(parcelas ?? [])] as Transacao[]
  }
  // Início: últimos 30 dias (gastei hoje, barras e evolução do saldo) e a fatura aberta de cada cartão, item a item.
  const inicio_ = async () => {
    const mov = new Set(categorias.filter(c => c.grupo === 'movimento').map(c => c.id))
    const cartoes = contas.filter(c => c.tipo === 'cartao' && c.fecha && c.vence && !c.arquivada)
    const [ultimos, faturas] = await Promise.all([
      todas<Transacao>((a, b) => supabase.from('transacoes').select(CAMPOS_TX).gte('data', somarDias(hoje, -30)).lte('data', hoje).order('data', { ascending: false }).range(a, b)),
      Promise.all(cartoes.map(async c => {
        const venc = vencimentoDaCompra(hoje, c.fecha!, c.vence!)
        const anterior = vencimentoDaCompra(somarDias(venc, -40), c.fecha!, c.vence!)
        const { data } = await supabase.from('transacoes').select(CAMPOS_TX).eq('conta_id', c.id).gte('fatura', anterior).lte('fatura', venc).order('data', { ascending: false })
        const txs = ((data ?? []) as Transacao[]).filter(t => !t.categoria_id || !mov.has(t.categoria_id))
        const soma = (f: string) => -txs.filter(t => t.fatura === f).reduce((s, t) => s + Number(t.valor), 0)
        const itens = txs.filter(t => t.fatura === venc && t.valor < 0)
        const fechada = anterior >= hoje && soma(anterior) > 0 ? { data: anterior, valor: soma(anterior) } : null
        return { conta: c as Conta, venc, total: soma(venc), itens, fechada }
      })),
    ])
    dados.ultimos = ultimos
    dados.faturasAbertas = faturas.sort((a, b) => b.total - a.total)
  }
  await Promise.all([
    aba === 'transacoes' || aba === 'painel' ? listaDoMes() : null,
    aba === 'painel' || aba === 'metas' || aba === 'orcamento' || aba === 'contas' || aba === 'fixas' ? saldos(supabase, userId, contas, hoje).then(v => { dados.saldos = v }) : null,
    aba === 'painel' ? vencimentos(supabase, userId, hoje, somarDias(hoje, 35), ctx).then(v => { dados.vencimentos = v }) : null,
    aba === 'painel' ? inicio_() : null,
    aba === 'fixas' ? vencimentos(supabase, userId, hoje, somarDias(hoje, 60), ctx).then(v => { dados.vencimentos = v }) : null,
    // Fixas: o extrato dos últimos 7 meses, para achar o que se repete e para escolher de lá.
    aba === 'fixas' ? todas<Transacao>((a, b) => supabase.from('transacoes').select(CAMPOS_TX).gte('data', somarDias(hoje, -215)).or('parcelas.is.null,parcelas.eq.1').order('data', { ascending: false }).range(a, b)).then(v => { dados.extrato = v }) : null,
  ])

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

  if (aba === 'metas' || aba === 'orcamento') {
    const [{ data: metas }, { data: dividas }] = await Promise.all([supabase.from('metas').select('*').order('criado_em'), supabase.from('dividas').select('*').order('criado_em')])
    dados.metas = metas ?? []; dados.dividas = dividas ?? []
  }
  if (aba === 'contas') {
    const { itensDe, temPluggy } = await import('@/lib/pluggy-servidor')
    const { supabaseAdmin } = await import('@/lib/supabase/server')
    dados.pluggy = { ativo: temPluggy(), itens: await itensDe(supabaseAdmin(), userId) }
  }
  if (aba === 'pessoas') dados.acertos = (await supabase.from('acertos').select('*').order('data', { ascending: false })).data ?? []

  // Relatórios: 12 meses financeiros, cada transação no mês em que conta.
  if (aba === 'relatorios') {
    const de = limitesDoMes(somarMeses(mesHoje, -11), salarios).inicio, ate = limitesDoMes(mesHoje, salarios).fim
    const tipo = new Map(contas.map(c => [c.id, c.tipo]))
    dados.historico = (await queContam(supabase, userId, de, ate)).map(t => ({ ...t, mes: mesFinanceiro(dataQueConta(t, tipo.get(t.conta_id)), salarios) }))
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
