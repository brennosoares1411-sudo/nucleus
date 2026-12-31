'use server'
// Estudos (M1), fase E1: cursos, fases, módulos, aulas e fontes; playlist do YouTube; concluir e posição do vídeo.
import { detalhesDosVideos, idDaPlaylist, itensDaPlaylist, limparTitulo, matizDe, TIPOS_CURSO, IDIOMAS, type TipoFonte } from '@/lib/estudos'
import { idDoYoutube } from '@/lib/youtube'
import { ok, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { apagarArquivos, arquivosDe } from '@/lib/estudos-arquivos'
import { salvarCapa } from './acoes-capa'
import { acompanharTarefa } from './acoes-hoje'

const FALTA = 'Falta rodar a migração 0031_estudos.sql no Supabase.'
const traduzir = (m: string) => /estudos_|does not exist|schema cache/.test(m) ? FALTA : m
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => { if (r.error) throw new Error(traduzir(r.error.message)); return r.data as T }

const SEM_CHAVE = 'Falta a chave do YouTube no servidor (YOUTUBE_API_KEY). É grátis: Google Cloud → APIs → YouTube Data API v3 → Credenciais.'

async function youtube(caminho: string, q: Record<string, string>) {
  const chave = process.env.YOUTUBE_API_KEY
  if (!chave) throw new Error(SEM_CHAVE)
  const r = await fetch(`https://www.googleapis.com/youtube/v3/${caminho}?${new URLSearchParams({ ...q, key: chave })}`, { signal: AbortSignal.timeout(12000), cache: 'no-store' })
  if (r.status === 404) throw new Error('O YouTube não achou essa playlist (ela é pública?).')
  if (!r.ok) throw new Error(`O YouTube respondeu ${r.status}${r.status === 403 ? ' (chave errada ou cota do dia acabou)' : ''}.`)
  return r.json()
}
/** Duração e se deixa incorporar, de até 50 vídeos por pedido (1 unidade da cota cada). */
async function detalhes(ids: string[]) {
  const tudo = new Map<string, { duracao: number | null; incorporavel: boolean }>()
  for (let i = 0; i < ids.length; i += 50) for (const [k, v] of detalhesDosVideos(await youtube('videos', { part: 'contentDetails,status', id: ids.slice(i, i + 50).join(','), maxResults: '50' }))) tudo.set(k, v)
  return tudo
}

/** Link colado → tipo da fonte. */
function fonteDoLink(link: string): { tipo: TipoFonte; url: string; ref: string | null } | null {
  const url = link.trim()
  if (!url) return null
  const yt = idDoYoutube(url)
  if (yt) return { tipo: 'youtube', url: `https://www.youtube.com/watch?v=${yt}`, ref: yt }
  if (!/^https?:\/\//i.test(url)) throw new Error('O link precisa começar com http:// ou https://.')
  if (/^https?:\/\/(t\.me|telegram\.me)\//i.test(url)) return { tipo: 'telegram', url, ref: url.replace(/^https?:\/\/(t\.me|telegram\.me)\//i, '').slice(0, 200) }
  if (/\.pdf(\?|#|$)/i.test(url)) return { tipo: 'pdf', url, ref: null }
  if (/\.(mp3|m4a|ogg|wav|aac)(\?|#|$)/i.test(url)) return { tipo: 'audio', url, ref: null }
  return { tipo: 'link', url, ref: null }
}
const segundosOuNull = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 86400 * 2 ? Math.round(n) : null

export type DadosCurso = { titulo: string; descricao: string; tipo: string; idioma: string }
export async function salvarCurso(d: DadosCurso & { id?: string }) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const titulo = texto(d.titulo, 200)
    if (!titulo) throw new Error('Dê um nome ao curso.')
    const linha = { titulo, descricao: texto(d.descricao, 2000), tipo: d.tipo in TIPOS_CURSO ? d.tipo : 'videoaulas', idioma: d.tipo === 'idioma' && d.idioma in IDIOMAS ? d.idioma : null }
    const r = d.id ? await supabase.from('estudos_cursos').update(linha).eq('id', d.id).select('id').single()
      : await supabase.from('estudos_cursos').insert({ ...linha, matiz: matizDe(titulo) }).select('id').single()
    return { id: certo<{ id: string }>(r).id }
  })
}
export async function apagarCurso(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const pdfs = await arquivosDe(supabase, 'curso', id)
    certo(await supabase.from('estudos_cursos').delete().eq('id', id))
    await salvarCapa(id, null) // a capa própria sai junto; se falhar, só sobra um arquivo
    await apagarArquivos(supabase, pdfs)
  })
}
export async function abrirCurso(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); certo(await supabase.from('estudos_cursos').update({ aberto_em: new Date().toISOString() }).eq('id', id)) })
}

/** Curso novo a partir de uma playlist pública do YouTube: uma aula por vídeo, com título e duração. */
export async function cursoDaPlaylist(link: string) {
  return tentar<{ id: string; aulas: number }>(async () => {
    const { supabase } = await usuario()
    const lista = idDaPlaylist(link)
    if (!lista) throw new Error('Não achei a playlist nesse link. Cole o endereço que tem "list=".')
    const info = await youtube('playlists', { part: 'snippet', id: lista })
    const sn = (info as { items?: { snippet?: { title?: string; description?: string; channelTitle?: string } }[] }).items?.[0]?.snippet
    if (!sn) throw new Error('O YouTube não achou essa playlist (ela é pública?).')
    const itens: ReturnType<typeof itensDaPlaylist> = []
    let pagina = ''
    for (let i = 0; i < 20; i++) {   // até 1.000 vídeos
      const j = await youtube('playlistItems', { part: 'snippet,status', playlistId: lista, maxResults: '50', ...(pagina ? { pageToken: pagina } : {}) })
      itens.push(...itensDaPlaylist(j))
      pagina = (j as { nextPageToken?: string }).nextPageToken ?? ''
      if (!pagina) break
    }
    if (!itens.length) throw new Error('A playlist está vazia ou só tem vídeos privados.')
    const det = await detalhes(itens.map(i => i.id))
    const titulo = (sn.title ?? 'Curso do YouTube').trim().slice(0, 200)
    const curso = certo<{ id: string }>(await supabase.from('estudos_cursos').insert({
      titulo, descricao: texto(sn.description, 2000), tipo: 'videoaulas', matiz: matizDe(titulo), origem: `https://www.youtube.com/playlist?list=${lista}`,
    }).select('id').single())
    const aulas = certo<{ id: string; ordem: number }[]>(await supabase.from('estudos_aulas').insert(itens.map((it, i) => ({ curso_id: curso.id, ordem: i, titulo: limparTitulo(it.titulo, titulo).slice(0, 300) }))).select('id, ordem'))
    const porOrdem = new Map(aulas.map(a => [a.ordem, a.id]))
    certo(await supabase.from('estudos_fontes').insert(itens.map((it, i) => ({
      aula_id: porOrdem.get(i), tipo: 'youtube', professor: texto(sn.channelTitle, 120), url: `https://www.youtube.com/watch?v=${it.id}`, ref: it.id,
      duracao: det.get(it.id)?.duracao ?? null, titulo: det.get(it.id)?.incorporavel === false ? 'sem incorporar' : null,
    }))))
    return { id: curso.id, aulas: itens.length }
  })
}

export async function salvarFase(d: { id?: string; curso_id: string; titulo: string; porque: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const titulo = texto(d.titulo, 200)
    if (!titulo) throw new Error('Dê um nome à fase.')
    if (d.id) return void certo(await supabase.from('estudos_fases').update({ titulo, porque: texto(d.porque, 2000) }).eq('id', d.id))
    const n = (await supabase.from('estudos_fases').select('id', { count: 'exact', head: true }).eq('curso_id', d.curso_id)).count ?? 0
    certo(await supabase.from('estudos_fases').insert({ curso_id: d.curso_id, titulo, porque: texto(d.porque, 2000), ordem: n }))
  })
}
export async function salvarModulo(d: { id?: string; curso_id: string; titulo: string; fase_id: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const titulo = texto(d.titulo, 200)
    if (!titulo) throw new Error('Dê um nome ao módulo.')
    const fase_id = uuidOuNull(d.fase_id)
    if (d.id) return void certo(await supabase.from('estudos_modulos').update({ titulo, fase_id }).eq('id', d.id))
    const n = (await supabase.from('estudos_modulos').select('id', { count: 'exact', head: true }).eq('curso_id', d.curso_id)).count ?? 0
    certo(await supabase.from('estudos_modulos').insert({ curso_id: d.curso_id, titulo, fase_id, ordem: n }))
  })
}
export async function apagarParte(tabela: 'estudos_fases' | 'estudos_modulos' | 'estudos_aulas' | 'estudos_fontes', id: string) {
  return tentar(async () => {
    if (!['estudos_fases', 'estudos_modulos', 'estudos_aulas', 'estudos_fontes'].includes(tabela)) throw new Error('Parte desconhecida.')
    const { supabase } = await usuario()
    const dono = ({ estudos_modulos: 'modulo', estudos_aulas: 'aula', estudos_fontes: 'fonte' } as const)[tabela as 'estudos_aulas']
    const pdfs = dono ? await arquivosDe(supabase, dono, id) : []
    certo(await supabase.from(tabela).delete().eq('id', id))
    await apagarArquivos(supabase, pdfs)
  })
}
/** Sobe ou desce uma parte na ordem (troca a ordem com a vizinha). */
export async function mover(tabela: 'estudos_fases' | 'estudos_modulos' | 'estudos_aulas', id: string, ids: string[]) {
  return tentar(async () => {
    if (!['estudos_fases', 'estudos_modulos', 'estudos_aulas'].includes(tabela) || !ids.includes(id)) throw new Error('Ordem inválida.')
    const { supabase } = await usuario()
    await Promise.all(ids.slice(0, 500).map((x, i) => supabase.from(tabela).update({ ordem: i }).eq('id', x)))
  })
}

export type DadosAula = { id?: string; curso_id: string; modulo_id: string; titulo: string; texto: string; requisitos: string[]; link: string; professor: string; duracaoMin: number | null }
/** Aula nova (com a primeira fonte, se houver link) ou edição dos dados da aula. */
export async function salvarAula(d: DadosAula) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const fonte = fonteDoLink(d.link)
    let titulo = texto(d.titulo, 300)
    let duracao = segundosOuNull((d.duracaoMin ?? 0) * 60)
    if (fonte?.tipo === 'youtube' && (!titulo || !duracao)) {
      if (!titulo) {
        const o = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(fonte.url)}&format=json`, { signal: AbortSignal.timeout(8000) }).then(r => r.ok ? r.json() : null).catch(() => null)
        titulo = texto((o as { title?: string } | null)?.title, 300)
      }
      if (!duracao && process.env.YOUTUBE_API_KEY) duracao = (await detalhes([fonte.ref!]).catch(() => new Map())).get(fonte.ref!)?.duracao ?? null
    }
    if (!titulo) throw new Error('Dê um nome à aula.')
    const linha = { titulo, texto: texto(d.texto, 100000), modulo_id: uuidOuNull(d.modulo_id), requisitos: d.requisitos.filter(uuidOuNull).slice(0, 20) }
    if (d.id) { certo(await supabase.from('estudos_aulas').update(linha).eq('id', d.id)); return { id: d.id } }
    const n = (await supabase.from('estudos_aulas').select('id', { count: 'exact', head: true }).eq('curso_id', d.curso_id)).count ?? 0
    const aula = certo<{ id: string }>(await supabase.from('estudos_aulas').insert({ ...linha, curso_id: d.curso_id, ordem: n }).select('id').single())
    if (fonte) certo(await supabase.from('estudos_fontes').insert({ aula_id: aula.id, ...fonte, professor: texto(d.professor, 120), duracao }))
    return { id: aula.id }
  })
}

/** Outra fonte da mesma aula: outro professor, a apostila, o áudio, o capítulo do livro. */
export async function salvarFonte(d: { aula_id: string; link: string; professor: string; titulo: string; duracaoMin: number | null; paginas: string; tipo?: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const livro = d.tipo === 'livro'
    const fonte = livro ? { tipo: 'livro' as const, url: null, ref: null } : fonteDoLink(d.link)
    if (!fonte) throw new Error('Cole o link do vídeo, PDF ou página.')
    if (livro && !texto(d.titulo, 300)) throw new Error('Diga o livro e o capítulo.')
    let duracao = segundosOuNull((d.duracaoMin ?? 0) * 60)
    if (!duracao && fonte.tipo === 'youtube' && process.env.YOUTUBE_API_KEY) duracao = (await detalhes([fonte.ref!]).catch(() => new Map())).get(fonte.ref!)?.duracao ?? null
    const n = (await supabase.from('estudos_fontes').select('id', { count: 'exact', head: true }).eq('aula_id', d.aula_id)).count ?? 0
    certo(await supabase.from('estudos_fontes').insert({ aula_id: d.aula_id, ...fonte, professor: texto(d.professor, 120), titulo: texto(d.titulo, 300), duracao, paginas: texto(d.paginas, 60), ordem: n }))
  })
}

/** Concluir (ou desfazer). */
export async function concluirAula(id: string, feita: boolean) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudos_aulas').update({ concluida_em: feita ? new Date().toISOString() : null }).eq('id', id))
    await acompanharTarefa(id, feita)
  })
}

/** O texto de uma aula (a lista do curso não traz, para ficar leve). */
export async function textoDaAula(id: string): Promise<{ erro?: string; texto?: string | null }> {
  try {
    const { supabase } = await usuario()
    return { texto: certo<{ texto: string | null }>(await supabase.from('estudos_aulas').select('texto').eq('id', id).single()).texto }
  } catch (e) { return { erro: (e as Error).message } }
}
