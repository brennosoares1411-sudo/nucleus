'use server'
// Estúdio · S9: referências de uma música (Spotify ou YouTube) com o ponto, etiqueta, nota e o bloco.
// O título e a capa vêm do oEmbed público (sem chave, sem dado seu).
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { ETIQUETAS, lerLinkRef, linkNoPonto } from '@/lib/estudio-refs'

const FALTA = 'Falta rodar a migração 0044_estudio_refs.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/estudio_referencias|does not exist|schema cache/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}
const tempoCerto = (v: unknown) => { const n = Math.round(Number(v) * 10) / 10; return isFinite(n) && n >= 0 && n <= 36000 ? n : 0 }
const etiquetaCerta = (v: unknown) => typeof v === 'string' && (ETIQUETAS as readonly string[]).includes(v) ? v : texto(v, 30)

async function oembed(fonte: 'spotify' | 'youtube', externo: string) {
  const alvo = linkNoPonto({ fonte, externo, tempo: 0 })
  const url = fonte === 'youtube' ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(alvo)}` : `https://open.spotify.com/oembed?url=${encodeURIComponent(alvo)}`
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) })
    if (!r.ok) return {}
    const j = await r.json() as { title?: string; author_name?: string; thumbnail_url?: string }
    return { titulo: texto(j.title, 200), artista: texto(j.author_name, 200), capa: typeof j.thumbnail_url === 'string' && j.thumbnail_url.startsWith('https://') ? j.thumbnail_url : null }
  } catch { return {} }
}

export type NovaRef = { link: string; tempo?: number | null; etiqueta?: string | null; nota?: string | null; bloco_id?: string | null; titulo?: string | null; artista?: string | null }

export async function novaReferencia(musica: string, d: NovaRef) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const mid = uuidOuNull(musica), l = lerLinkRef(String(d.link ?? ''))
    if (!mid) throw new Error('Música não encontrada.')
    if (!l) throw new Error('Cole um link de faixa do Spotify ou de vídeo do YouTube.')
    const meta = await oembed(l.fonte, l.externo)
    certo(await supabase.from('estudio_referencias').insert({
      musica_id: mid, fonte: l.fonte, externo: l.externo, tempo: tempoCerto(d.tempo ?? l.tempo),
      titulo: texto(d.titulo, 200) ?? meta.titulo ?? null, artista: texto(d.artista, 200) ?? meta.artista ?? null, capa: meta.capa ?? null,
      etiqueta: etiquetaCerta(d.etiqueta), nota: texto(d.nota, 1000), bloco_id: uuidOuNull(d.bloco_id),
    }))
  })
}

export async function editarReferencia(id: string, d: { tempo?: number; etiqueta?: string | null; nota?: string | null; bloco_id?: string | null }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const m: Record<string, unknown> = {}
    if ('tempo' in d) m.tempo = tempoCerto(d.tempo)
    if ('etiqueta' in d) m.etiqueta = etiquetaCerta(d.etiqueta)
    if ('nota' in d) m.nota = texto(d.nota, 1000)
    if ('bloco_id' in d) m.bloco_id = uuidOuNull(d.bloco_id)
    certo(await supabase.from('estudio_referencias').update(m).eq('id', uuidOuNull(id) ?? ''))
  })
}

export async function apagarReferencia(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudio_referencias').delete().eq('id', uuidOuNull(id) ?? ''))
  })
}

/** Para o "Virar referência" do mini-player: as músicas, das mexidas por último. */
export async function musicasParaReferencia() {
  const { supabase } = await usuario()
  const r = await supabase.from('estudio_musicas').select('id, titulo').order('mexida_em', { ascending: false }).limit(60)
  return (r.data ?? []) as { id: string; titulo: string }[]
}
