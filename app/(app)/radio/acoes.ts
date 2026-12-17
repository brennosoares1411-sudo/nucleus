'use server'
// Rádio (M38): busca de podcasts (iTunes), rádios (Radio Browser) e audiolivros (LibriVox), assinaturas, fila, posição e recortes.
// As buscas e os feeds são lidos aqui no servidor: o navegador não precisa falar com esses sites (nem esbarrar em CORS).
import { lerFeed, fimDaFila, type Feed } from '@/lib/radio'
import { ok, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

export type Tipo = 'podcast' | 'radio' | 'audiolivro'
export type Achado = { tipo: Tipo; titulo: string; autor: string | null; capa: string | null; fonte: string; extra: string | null }
const FALTA = 'Falta rodar a migração 0027 no Supabase.'
const traduzir = (e: unknown) => { const m = (e as Error).message; return /radio_|does not exist|schema cache/.test(m) ? FALTA : m }

async function pegar(url: string, tipo: 'json' | 'texto' = 'json') {
  const r = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'Nucleus/1.0 (app pessoal)' }, cache: 'no-store' })
  if (!r.ok) throw new Error(`O site respondeu ${r.status}.`)
  return tipo === 'json' ? r.json() : r.text()
}
const httpsOuNull = (s: unknown) => typeof s === 'string' && /^https?:\/\//.test(s) ? s.replace(/^http:\/\//, 'https://').slice(0, 600) : null

async function lerFeedDe(url: string): Promise<Feed> {
  if (!/^https?:\/\//.test(url)) throw new Error('Endereço de feed inválido.')
  const xml = await pegar(url, 'texto') as string
  if (!/<rss|<feed|<channel/i.test(xml.slice(0, 3000))) throw new Error('Esse endereço não é um feed de podcast.')
  return lerFeed(xml, 400)
}

export async function buscar(tipo: Tipo, termo: string): Promise<{ erro?: string; achados?: Achado[] }> {
  const t = termo.trim().slice(0, 120)
  if (!t) return { achados: [] }
  try {
    await usuario()
    if (tipo === 'podcast') {
      if (/^https?:\/\//.test(t)) { const f = await lerFeedDe(t); return { achados: [{ tipo, titulo: f.titulo, autor: f.autor, capa: f.capa, fonte: t, extra: `${f.episodios.length} episódios` }] } }
      const j = await pegar(`https://itunes.apple.com/search?media=podcast&country=BR&limit=15&term=${encodeURIComponent(t)}`) as { results: { collectionName: string; artistName?: string; artworkUrl600?: string; feedUrl?: string; trackCount?: number; primaryGenreName?: string }[] }
      return { achados: j.results.filter(r => r.feedUrl).map(r => ({ tipo, titulo: r.collectionName, autor: r.artistName ?? null, capa: httpsOuNull(r.artworkUrl600), fonte: r.feedUrl!, extra: [r.primaryGenreName, r.trackCount ? `${r.trackCount} episódios` : ''].filter(Boolean).join(' · ') || null })) }
    }
    if (tipo === 'radio') {
      const j = await pegar(`https://de1.api.radio-browser.info/json/stations/search?name=${encodeURIComponent(t)}&limit=20&hidebroken=true&order=clickcount&reverse=true`) as { name: string; url_resolved: string; favicon: string; country: string; state: string; tags: string; codec: string; bitrate: number }[]
      return { achados: j.filter(r => r.url_resolved).map(r => ({ tipo, titulo: r.name.trim().slice(0, 200), autor: [r.state, r.country].filter(Boolean).join(', ') || null, capa: httpsOuNull(r.favicon), fonte: r.url_resolved.slice(0, 800), extra: [r.tags.split(',').slice(0, 3).join(', '), r.bitrate ? `${r.bitrate} kbps` : ''].filter(Boolean).join(' · ') || null })) }
    }
    const j = await pegar(`https://librivox.org/api/feed/audiobooks/?format=json&extended=1&limit=15&title=${encodeURIComponent('^' + t)}`).catch(() => ({ books: [] })) as { books?: { id: string; title: string; authors?: { first_name: string; last_name: string }[]; url_rss: string; language?: string; totaltime?: string; coverart_jpg?: string; coverart_thumbnail?: string }[] }
    return { achados: (j.books ?? []).filter(b => b.url_rss).map(b => ({ tipo, titulo: b.title, autor: b.authors?.map(a => `${a.first_name} ${a.last_name}`.trim()).join(', ') || null, capa: httpsOuNull(b.coverart_thumbnail ?? b.coverart_jpg), fonte: b.url_rss, extra: [b.language, b.totaltime].filter(Boolean).join(' · ') || null })) }
  } catch (e) { return { erro: `Não deu para buscar agora (${(e as Error).message}).` } }
}

/** Grava os episódios novos do feed (os que já existem ficam como estão: posição e fila não se perdem). */
async function gravarEpisodios(supabase: Awaited<ReturnType<typeof usuario>>['supabase'], programa_id: string, f: Feed, livro: boolean) {
  const linhas = f.episodios.map((e, i) => ({ programa_id, guid: e.guid, titulo: e.titulo, audio: e.audio, publicado_em: e.publicado_em, duracao: e.duracao, capitulo: livro ? i + 1 : null }))
  for (let i = 0; i < linhas.length; i += 200) ok(await supabase.from('radio_episodios').upsert(linhas.slice(i, i + 200), { onConflict: 'programa_id,guid', ignoreDuplicates: true }))
  ok(await supabase.from('radio_programas').update({ atualizado_em: new Date().toISOString() }).eq('id', programa_id))
}

export async function assinar(a: Achado) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    if (!['podcast', 'radio', 'audiolivro'].includes(a.tipo)) throw new Error('Tipo desconhecido.')
    const fonte = texto(a.fonte, 800)
    if (!fonte || !/^https?:\/\//.test(fonte)) throw new Error('Endereço inválido.')
    const feed = a.tipo === 'radio' ? null : await lerFeedDe(fonte)
    const linha = { tipo: a.tipo, titulo: texto(a.titulo || feed?.titulo, 200) ?? 'Sem título', autor: texto(a.autor ?? feed?.autor, 200), capa: httpsOuNull(a.capa ?? feed?.capa), fonte }
    const r = await supabase.from('radio_programas').upsert(linha, { onConflict: 'user_id,tipo,fonte' }).select('id').single()
    if (r.error) throw new Error(traduzir(r.error))
    if (feed) await gravarEpisodios(supabase, r.data.id, feed, a.tipo === 'audiolivro')
    return { id: r.data.id as string }
  })
}

/** Relê os feeds (um programa ou todos os que não são lidos há mais de 6 horas). Devolve quantos episódios novos chegaram. */
export async function atualizar(programa?: string) {
  return tentar<{ novos: number }>(async () => {
    const { supabase } = await usuario()
    let q = supabase.from('radio_programas').select('id, tipo, fonte, atualizado_em').neq('tipo', 'radio')
    if (programa) q = q.eq('id', programa)
    const lista = ok<{ id: string; tipo: Tipo; fonte: string; atualizado_em: string | null }[]>(await q)
      .filter(p => programa || !p.atualizado_em || Date.now() - new Date(p.atualizado_em).getTime() > 6 * 3600e3).slice(0, 12)
    const antes = (await supabase.from('radio_episodios').select('id', { count: 'exact', head: true })).count ?? 0
    const erros: string[] = []
    await Promise.all(lista.map(p => lerFeedDe(p.fonte).then(f => gravarEpisodios(supabase, p.id, f, p.tipo === 'audiolivro')).catch(e => { erros.push((e as Error).message) })))
    const depois = (await supabase.from('radio_episodios').select('id', { count: 'exact', head: true })).count ?? 0
    if (programa && erros.length) throw new Error(`Não deu para ler o feed (${erros[0]}).`)
    return { novos: depois - antes }
  })
}

export const apagarPrograma = async (id: string) => tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('radio_programas').delete().eq('id', id)) })

/** Salva onde parou e soma o tempo ouvido. Chamada pelo player a cada ~15 s: não recarrega a página. */
export async function marcarPosicao(p: { episodio: string | null; programa: string; pos: number; duracao: number | null; ouvidos: number }) {
  try {
    const { supabase } = await usuario()
    const programa = uuidOuNull(p.programa)
    if (!programa) return {}
    const segundos = Math.round(Math.min(Math.max(p.ouvidos, 0), 120))
    if (segundos) await supabase.rpc('radio_ouvir', { p: programa, segundos })
    const ep = uuidOuNull(p.episodio)
    if (ep) {
      const pos = Math.max(0, Math.round(p.pos)), dur = p.duracao && p.duracao > 0 && Number.isFinite(p.duracao) ? Math.round(p.duracao) : null
      await supabase.from('radio_episodios').update({ pos, ouvido_em: new Date().toISOString(), ...(dur ? { duracao: dur } : {}), ...(dur && pos >= dur - 20 ? { terminado: true, fila: null } : {}) }).eq('id', ep)
    }
    return {}
  } catch (e) { return { erro: (e as Error).message } }
}

export type Proximo = { id: string; programa_id: string; titulo: string; audio: string; pos: number; duracao: number | null }
/** Fim do episódio: marca ouvido, tira da fila e devolve o próximo da fila (ou o próximo capítulo do livro). */
export async function terminar(ep: string): Promise<{ erro?: string; proximo?: Proximo | null }> {
  try {
    const { supabase } = await usuario()
    const atual = ok<{ programa_id: string; capitulo: number | null; duracao: number | null }>(await supabase.from('radio_episodios').update({ terminado: true, fila: null }).eq('id', ep).select('programa_id, capitulo, duracao').single())
    if (atual.duracao) await supabase.from('radio_episodios').update({ pos: atual.duracao }).eq('id', ep)
    const campos = 'id, programa_id, titulo, audio, pos, duracao'
    const fila = await supabase.from('radio_episodios').select(campos).not('fila', 'is', null).order('fila').limit(1).maybeSingle()
    if (fila.data) return { proximo: fila.data as Proximo }
    if (atual.capitulo != null) {
      const cap = await supabase.from('radio_episodios').select(campos).eq('programa_id', atual.programa_id).gt('capitulo', atual.capitulo).order('capitulo').limit(1).maybeSingle()
      return { proximo: (cap.data as Proximo) ?? null }
    }
    return { proximo: null }
  } catch (e) { return { erro: (e as Error).message } }
}

export async function naFila(ep: string, sim: boolean) {
  return tentar(async () => {
    const { supabase } = await usuario()
    let fila: number | null = null
    if (sim) fila = fimDaFila(ok<{ fila: number | null }[]>(await supabase.from('radio_episodios').select('fila').not('fila', 'is', null)).map(x => x.fila))
    ok(await supabase.from('radio_episodios').update({ fila }).eq('id', ep))
  })
}
/** Reordena a fila inteira (ids na ordem nova). */
export async function ordenarFila(ids: string[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    await Promise.all(ids.filter(uuidOuNull).slice(0, 200).map((id, i) => supabase.from('radio_episodios').update({ fila: i + 1 }).eq('id', id)))
  })
}
export async function marcarOuvido(ep: string, sim: boolean) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('radio_episodios').update(sim ? { terminado: true, fila: null } : { terminado: false, pos: 0 }).eq('id', ep)) })
}

export async function salvarRecorte(r: { episodio: string; inicio: number; fim: number; nota: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const inicio = Math.max(0, Math.round(r.inicio)), fim = Math.round(r.fim)
    if (!uuidOuNull(r.episodio) || fim <= inicio) throw new Error('Recorte inválido.')
    const x = await supabase.from('radio_recortes').insert({ episodio_id: r.episodio, inicio, fim, nota: texto(r.nota, 1000) })
    if (x.error) throw new Error(traduzir(x.error))
  })
}
export const apagarRecorte = async (id: string) => tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('radio_recortes').delete().eq('id', id)) })
