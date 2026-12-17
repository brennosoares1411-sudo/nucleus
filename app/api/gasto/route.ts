import { supabaseAdmin } from '@/lib/supabase/server'
import { donoDaChave, texto } from '@/lib/atalho'
import { categoriaAuto, categoriaFixa, regraFixa, interpretarGasto } from '@/lib/financas'
import { lancar, type Conta } from '@/lib/financas-banco'
import { lerValor } from '@/lib/importar'
import { hojeSP } from '@/lib/linguagem'
import { EMOJI, enviarAviso } from '@/lib/avisos'

// Gasto pelo iPhone, com a mesma chave do Atalho de Ajustes. Duas formas:
//   Atalho "Gasto" (ditado ou digitado):  POST { texto: "mercado 87,50 nubank" }
//   Automação da Carteira (ao pagar):      POST { valor: "R$ 87,50", estabelecimento: "PAO DE ACUCAR", cartao: "Nubank" }
// Cai na revisão se a regra não souber a categoria. Na importação do extrato ele é reconhecido e não duplica.
export async function POST(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const { userId } = dono
  const db = supabaseAdmin()
  // JSON ou Formulário: o Atalho aceita os dois e é fácil escolher o errado.
  const bruto0 = await req.text().catch(() => '')
  let corpo: { texto?: string; valor?: string | number; estabelecimento?: string; cartao?: string }
  try { corpo = JSON.parse(bruto0) } catch { corpo = Object.fromEntries(new URLSearchParams(bruto0)) }
  // Guarda a última chamada (Ajustes mostra): se a Carteira não lança, dá para ver se o iPhone chegou a mandar.
  await db.from('integracoes').update({ atalho_ultima: { em: new Date().toISOString(), corpo: bruto0.slice(0, 500) } }).eq('user_id', userId)

  const { data: contas } = await db.from('contas').select('*').eq('user_id', userId).eq('arquivada', false).order('criado_em')
  const ativas = (contas ?? []) as Conta[]
  if (!ativas.length) return texto('Cadastre suas contas em Finanças no Nucleus primeiro.', 400)

  let g
  if (corpo.texto?.trim()) g = interpretarGasto(corpo.texto.slice(0, 200), ativas)
  else {
    const valor = Math.abs(typeof corpo.valor === 'number' ? corpo.valor : lerValor(String(corpo.valor ?? '').replace(/[^\d,.-]/g, '')))
    const cartao = String(corpo.cartao ?? '').toLowerCase()
    const conta = ativas.find(c => c.tipo === 'cartao' && cartao.includes(c.banco)) ?? ativas.find(c => cartao.includes(c.banco)) ?? ativas.find(c => c.tipo === 'cartao')
    g = { descricao: String(corpo.estabelecimento ?? '').trim().slice(0, 200), valor: Number.isFinite(valor) ? valor : null, parcelas: 1, entrada: false, data: hojeSP().data, conta_id: conta?.id ?? null }
  }
  // A automação da Carteira roda sem tela: se não entender, avisa por notificação com o texto que chegou.
  const bruto = (corpo.texto ?? JSON.stringify(corpo)).slice(0, 300)
  if (!g.valor) {
    await enviarAviso(userId, { titulo: `${EMOJI.gasto} Gasto não lançado`, corpo: `Não entendi “${bruto}”. Toque para lançar à mão.`, url: '/financas?lancar=1', tag: `gasto:${Date.now()}` }).catch(() => 0)
    return texto('Não entendi o valor. Ex.: "mercado 87,50 nubank".', 400)
  }
  const conta = ativas.find(c => c.id === g.conta_id) ?? ativas.find(c => c.tipo === 'cartao') ?? ativas[0]

  const [{ data: regras }, { data: cats }] = await Promise.all([
    db.from('regras').select('trecho, categoria_id').eq('user_id', userId),
    db.from('categorias').select('id, nome, pai_id, grupo').eq('user_id', userId),
  ])
  const fixa = regraFixa(g.descricao, (g.entrada ? 1 : -1) * g.valor)
  const categoria_id = (fixa && categoriaFixa(fixa.categoria, cats ?? [])) || categoriaAuto(g.descricao, regras ?? [], (cats ?? []).filter(c => c.grupo === (g.entrada ? 'entrada' : 'despesa')))
  try {
    await lancar(db, userId, conta, { data: g.data, descricao: g.descricao || 'Gasto', valor: (g.entrada ? 1 : -1) * g.valor, parcelas: conta.tipo === 'cartao' ? g.parcelas : 1, categoria_id, origem: 'atalho', notas: `Recebido: ${bruto}` })
  } catch (e) { return texto(`Não salvou: ${(e as Error).message}`, 500) }
  const nome = (cats ?? []).find(c => c.id === categoria_id)?.nome
  return texto(`${g.entrada ? 'Entrada' : 'Gasto'} lançado: ${g.descricao || 'gasto'} ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(g.valor)} · ${conta.nome}${nome ? ` · ${nome}` : ' · para revisar'}`)
}
