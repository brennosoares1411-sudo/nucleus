import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { limitesDoMes, mesFinanceiro, salarioPrevisto, somarMeses, vencimentoDaCompra } from '@/lib/financas'
import { garantirCategorias, type Categoria, type Conta, type Transacao } from '@/lib/financas-banco'
import { TelaFinancas } from './tela'

const CAMPOS = 'id, conta_id, data, descricao, valor, categoria_id, revisar, sugestao_id, fatura, compra_id, parcela, parcelas, origem, notas, criado_em'

export default async function Financas({ searchParams }: { searchParams: Promise<{ m?: string; aba?: string; f?: string; cartao?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const { data: claims } = await supabase.auth.getClaims()
  await garantirCategorias(supabase, claims!.claims.sub)
  const hoje = hojeSP().data

  const [{ data: contas }, { data: categorias }, { data: pref }, { data: revisar }] = await Promise.all([
    supabase.from('contas').select('*').eq('arquivada', false).order('criado_em'),
    supabase.from('categorias').select('id, nome, pai_id, grupo, icone, cor, fixa, ordem').order('ordem'),
    supabase.from('preferencias').select('salarios').maybeSingle(),
    supabase.from('transacoes').select(CAMPOS).eq('revisar', true).order('data', { ascending: false }).limit(200),
  ])
  const salarios = (pref?.salarios ?? {}) as Record<string, string>
  const mesHoje = mesFinanceiro(hoje, salarios)
  const mes = /^\d{4}-\d{2}$/.test(q.m ?? '') ? q.m! : mesHoje
  const { inicio, fim } = limitesDoMes(mes, salarios)

  // Lista do mês: cada compra no dia em que foi feita; parcela 2 em diante aparece no vencimento da sua fatura.
  const [{ data: doDia }, { data: parcelas }] = await Promise.all([
    supabase.from('transacoes').select(CAMPOS).gte('data', inicio).lte('data', fim).or('parcela.is.null,parcela.eq.1').order('data', { ascending: false }).limit(2000),
    supabase.from('transacoes').select(CAMPOS).gt('parcela', 1).gte('fatura', inicio).lte('fatura', fim),
  ])

  // Cartão
  const cartoes = (contas ?? []).filter(c => c.tipo === 'cartao' && c.fecha && c.vence) as Conta[]
  const cartao = cartoes.find(c => c.id === q.cartao) ?? cartoes[0]
  let fatura = null
  if (cartao) {
    const aberta = vencimentoDaCompra(hoje, cartao.fecha!, cartao.vence!)
    const anterior = vencimentoDaCompra(somarDias(aberta, -40), cartao.fecha!, cartao.vence!)
    const sel = /^\d{4}-\d{2}-\d{2}$/.test(q.f ?? '') ? q.f! : (hoje <= anterior ? anterior : aberta)
    const { data: futuras } = await supabase.from('transacoes').select(CAMPOS).eq('conta_id', cartao.id).gte('fatura', anterior).order('data')
    const { data: itens } = sel < anterior ? await supabase.from('transacoes').select(CAMPOS).eq('conta_id', cartao.id).eq('fatura', sel).order('data') : { data: null }
    fatura = { cartao, aberta, anterior, sel, itens: (itens ?? futuras ?? []) as Transacao[], futuras: (futuras ?? []) as Transacao[] }
  }

  // Confirmação do salário: a partir de 3 dias antes do previsto, se o mês de hoje não foi confirmado.
  const proximo = somarMeses(mesHoje, 1)
  const alvo = !salarios[proximo] && hoje >= somarDias(salarioPrevisto(proximo), -3) ? proximo : !salarios[mesHoje] ? mesHoje : null
  let salario = null
  if (alvo) {
    const previsto = salarioPrevisto(alvo)
    const salCat = (categorias ?? []).find(c => c.nome === 'Salário' && !c.pai_id)?.id
    const { data: caiu } = salCat ? await supabase.from('transacoes').select('data').eq('categoria_id', salCat).gte('data', somarDias(previsto, -6)).lte('data', somarDias(previsto, 6)).order('data').limit(1) : { data: [] }
    salario = { mes: alvo, previsto, detectado: caiu?.[0]?.data ?? null }
  }

  return (
    <TelaFinancas
      aba={['transacoes', 'cartao', 'contas'].includes(q.aba ?? '') ? q.aba! : 'transacoes'}
      hoje={hoje} mes={mes} mesHoje={mesHoje} inicio={inicio} fim={fim}
      contas={(contas ?? []) as Conta[]} categorias={(categorias ?? []) as Categoria[]}
      transacoes={[...(doDia ?? []), ...(parcelas ?? [])] as Transacao[]} revisar={(revisar ?? []) as Transacao[]}
      cartoes={cartoes} fatura={fatura} salario={salario}
    />
  )
}
