import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { maisDias, NOME_REFEICAO } from '@/lib/casa'
import { deLink, enderecoOk, paginasDoLote, vitrinesDe, type Estimativa, type Novidade } from '@/lib/descobrir'
import { escolherDoCaderno, estimarNomes, estimarReceita, garimpar, lerNova, lerPaginas, type Contexto } from '@/lib/descobrir-ia'

// Descobrir: mural, contas da IA, seleção do dia, conversa e abrir uma receita. É rota, e não ação, porque ações do servidor andam
// em fila: a seleção do dia travaria o mural. As contas e a seleção ficam guardadas (migração 0064); sem ela, tudo funciona, só pergunta de novo.
export const maxDuration = 60

type Supa = Awaited<ReturnType<typeof supabaseServidor>>
const texto = (x: unknown, n: number) => typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : ''
async function comContas(supabase: Supa, l: Novidade[]): Promise<Novidade[]> {
  if (!l.length) return l
  const { data } = await supabase.from('descobertas').select('u, est').in('u', l.map(x => x.u))
  const m = new Map((data ?? []).map(d => [d.u as string, d.est as Estimativa]))
  return l.map(x => m.has(x.u) ? { ...x, est: m.get(x.u) } : x)
}
const guardar = async (supabase: Supa, l: { u: string; est: Estimativa }[]) => { if (l.length) await supabase.from('descobertas').upsert(l, { onConflict: 'user_id,u' }) }

async function contexto(supabase: Supa, repetidas: Novidade[] = []): Promise<Contexto> {
  const [rec, est] = await Promise.all([
    supabase.from('receitas').select('nome, favorita, nota, testar, fonte_url').order('atualizado_em', { ascending: false }).limit(1000),
    supabase.from('estoque').select('nome').eq('tipo', 'comida').gt('quantidade', 0).neq('estado', 'acabou').order('validade', { nullsFirst: false }).limit(40),
  ])
  const l = rec.data ?? [], nossas = new Set([...l.map(r => deLink(r.fonte_url)), ...repetidas.map(x => x.u.split('-')[0])])
  const gosto = [...l.filter(r => r.favorita || (r.nota ?? 0) >= 4), ...l.filter(r => r.testar)]
  return { casa: (est.data ?? []).map(e => e.nome), gosto: [...new Set(gosto.map(r => r.nome as string))].slice(0, 30), fora: u => nossas.has(u.split('-')[0]) }
}

const JEITO: Record<string, string> = { casa: 'Use o que ela tem em casa, principalmente o que vence antes.', rapida: 'Precisa ficar pronto em até 20 minutos.', fit: 'Precisa ser leve e com bastante proteína.', junto: 'Quer só acompanhamentos (salada, legume, arroz, purê, farofa), não outro prato principal.' }
/** O pedido das sugestões para um espaço do cardápio. */
function pedidoRefeicao(f: Record<string, unknown>) {
  const nome = NOME_REFEICAO[texto(f.tipo, 20)] ?? 'Almoço', ja = (Array.isArray(f.ja) ? f.ja : []).slice(0, 8).map(x => texto(x, 80)).filter(Boolean)
  return [`Sugestões para ${nome === 'Café' ? 'o café da manhã' : `o ${nome.toLowerCase()}`}, variadas entre si e próprias para essa hora.`, JEITO[texto(f.jeito, 10)], ja.length && `Já vai ter: ${ja.join('; ')}. Sugira o que combina com isso, sem repetir.`].filter(Boolean).join(' ')
}

export async function POST(req: Request) {
  const supabase = await supabaseServidor()
  const { data: sessao } = await supabase.auth.getClaims()
  if (!sessao?.claims) return Response.json({ erro: 'Entre de novo no Nucleus.' }, { status: 401 })
  const f = await req.json().catch(() => ({})) as Record<string, unknown>
  try {
    if (f.o === 'mural') {
      const lote = Math.min(5000, Math.max(0, Math.floor(Number(f.lote) || 0))), { paginas, fim } = paginasDoLote(vitrinesDe(texto(f.filtro, 60), f.fit === true), lote, texto(f.semente, 20))
      return Response.json({ itens: await comContas(supabase, await lerPaginas(paginas)), fim })
    }
    if (f.o === 'contas') {
      const l = (Array.isArray(f.itens) ? f.itens : []).slice(0, 40).map(x => ({ u: x?.u, n: texto(x?.n, 120) })).filter((x): x is { u: string; n: string } => enderecoOk(x.u) && Boolean(x.n))
      if (!l.length) return Response.json({ contas: {} })
      const r = await estimarNomes(l.map(x => x.n)), prontas = l.flatMap((x, i) => r[i] ? [{ u: x.u, est: r[i] }] : [])
      await guardar(supabase, prontas)
      return Response.json({ contas: Object.fromEntries(prontas.map(x => [x.u, x.est])) })
    }
    if (f.o === 'abrir' || f.o === 'conta') {
      if (!enderecoOk(f.u)) return Response.json({ erro: 'Link inválido.' }, { status: 400 })
      const [receita, [salva]] = await Promise.all([lerNova(f.u), comContas(supabase, [{ u: f.u, n: '', f: '', v: 0 }])])
      if (f.o === 'abrir') return Response.json({ receita, est: salva.est ?? null })
      if (salva.est?.certo) return Response.json({ est: salva.est })
      const est = await estimarReceita(receita)
      if (est) await guardar(supabase, [{ u: f.u, est }])
      return Response.json({ est })
    }
    if (f.o === 'conversa') {
      const pedido = texto(f.pedido, 300)
      if (!pedido) return Response.json({ erro: 'Escreva o que você quer comer.' }, { status: 400 })
      const antes = (Array.isArray(f.antes) ? f.antes : []).slice(-3).map(x => `Antes pediu "${texto(x?.pedido, 300)}" e recebeu: ${(Array.isArray(x?.nomes) ? x.nomes : []).slice(0, 8).map((n: unknown) => texto(n, 80)).join('; ')}.`)
      const jaVistas = (Array.isArray(f.vistas) ? f.vistas : []).slice(0, 60).filter(enderecoOk).map((u): Novidade => ({ u, n: '', f: '', v: 0 }))
      const r = await garimpar(pedido, antes.length ? `${antes.join('\n')}\nO pedido novo pode ser um ajuste desses.\n` : '', await contexto(supabase, jaVistas), 8)
      return Response.json({ ...r, itens: await comContas(supabase, r.itens) })
    }
    // Montar a semana: sugestões só quando pedidas. São dois pedidos, para o caderno (rápido) não esperar o site.
    if (f.o === 'caderno') {
      const fora = new Set((Array.isArray(f.vistas) ? f.vistas : []).slice(0, 100))
      const [c, r] = await Promise.all([contexto(supabase), supabase.from('receitas').select('id, nome, tempo, ingredientes').eq('rascunho', false).order('atualizado_em', { ascending: false }).limit(300)])
      if (r.error) throw new Error(r.error.message)
      const lista = r.data.filter(x => !fora.has(x.id)).map(x => ({ id: x.id as string, nome: x.nome as string, tempo: x.tempo as number | null, ingredientes: ((x.ingredientes ?? []) as { nome: string }[]).slice(0, 8).map(i => i.nome) }))
      return Response.json({ itens: await escolherDoCaderno(pedidoRefeicao(f), lista, c, 4) })
    }
    if (f.o === 'novas') {
      const vistas = (Array.isArray(f.vistas) ? f.vistas : []).slice(0, 60).filter(enderecoOk).map((u): Novidade => ({ u, n: '', f: '', v: 0 }))
      const r = await garimpar(pedidoRefeicao(f), '', await contexto(supabase, vistas), 4)
      return Response.json({ itens: await comContas(supabase, r.itens) })
    }
    if (f.o === 'dia') {
      const hoje = hojeSP().data
      const { data: dias, error } = await supabase.from('descobrir_dia').select('data, itens').gte('data', maisDias(hoje, -14)).order('data')
      const pronto = (dias ?? []).find(d => d.data === hoje)?.itens as Novidade[] | undefined
      if (pronto?.length && f.outra !== true) return Response.json({ itens: await comContas(supabase, pronto) })
      const r = await garimpar('Monte a seleção de receitas novas de hoje. Pesam, nesta ordem: usar o que ela tem em casa, principalmente o que vence antes; parecer com o que ela gosta, sem ser a mesma receita; ser fit e com bastante proteína. Quase tudo prato de almoço ou jantar, mais um ou dois de café da manhã ou lanche.',
        '', await contexto(supabase, (dias ?? []).flatMap(d => d.itens as Novidade[])), 10)
      if (r.itens.length && !error) await supabase.from('descobrir_dia').upsert({ data: hoje, itens: r.itens }, { onConflict: 'user_id,data' })
      return Response.json({ itens: r.itens, semTabela: Boolean(error) })
    }
    return Response.json({ erro: 'Pedido desconhecido.' }, { status: 400 })
  } catch (e) {
    const m = (e as Error).message
    return Response.json({ erro: /timeout|aborted/i.test(m) ? 'Demorou demais. Tente de novo.' : /^Gemini \d|JSON/.test(m) ? 'A IA não respondeu direito agora. Tente de novo.' : m })
  }
}
