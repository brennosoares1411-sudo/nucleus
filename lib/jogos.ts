// Jogos (IGDB). Sem imports: roda no aparelho, no servidor e no teste (node lib/jogos.check.ts).

export type EstadoJogo = 'quero' | 'jogando' | 'zerei' | 'aband'
export const ESTADOS_JOGO: [EstadoJogo, string, string][] = [['jogando', 'Jogando', '#d38bff'], ['quero', 'Quero jogar', '#5b8cff'], ['zerei', 'Zerei', '#34d27f'], ['aband', 'Abandonei', '#9a9aa2']]
export const ONDE = ['Epic Games', 'Steam', 'Riot', 'Game Pass', 'Outro']

/** Imagem do IGDB pelo image_id. Tamanhos: cover_big (264×374), screenshot_big (889×500), 1080p. */
export const imgIgdb = (id: string | null | undefined, tam: 'cover_big' | 'screenshot_big' | '1080p' | 'thumb' = 'cover_big') =>
  id && /^[\w-]+$/.test(id) ? `https://images.igdb.com/igdb/image/upload/t_${tam}/${id}.jpg` : null

export type JogoIgdb = { igdb_id: number; titulo: string; ano: number | null; capa: string | null; fundo: string | null; generos: string[]; plataformas: string[]; estudio: string | null; resumo: string | null }

/** Pedido de busca do IGDB (linguagem "apicalypse"). Aspas e barras saem do texto. */
export const consultaBusca = (q: string, offset = 0) =>
  `search "${q.replace(/["\\]/g, ' ').trim().slice(0, 80)}"; fields name,first_release_date,cover.image_id,artworks.image_id,screenshots.image_id,genres.name,platforms.abbreviation,summary,involved_companies.company.name,involved_companies.developer; where version_parent = null; limit 20; offset ${Math.max(0, Math.round(offset))};`

type Bruto = {
  id?: unknown; name?: unknown; first_release_date?: unknown; summary?: unknown
  cover?: { image_id?: unknown }; artworks?: { image_id?: unknown }[]; screenshots?: { image_id?: unknown }[]
  genres?: { name?: unknown }[]; platforms?: { abbreviation?: unknown }[]; involved_companies?: { developer?: unknown; company?: { name?: unknown } }[]
}
const txt = (v: unknown) => typeof v === 'string' && v.trim() ? v.trim() : null
/** Resposta do IGDB → jogos (descarta o que vier sem id ou nome). Fundo: uma arte; sem arte, uma captura de tela. */
export function lerJogos(bruto: unknown): JogoIgdb[] {
  if (!Array.isArray(bruto)) return []
  return (bruto as Bruto[]).filter(j => typeof j?.id === 'number' && txt(j.name)).map(j => {
    const seg = typeof j.first_release_date === 'number' ? j.first_release_date : null
    const dev = (j.involved_companies ?? []).find(c => c?.developer) ?? (j.involved_companies ?? [])[0]
    return {
      igdb_id: j.id as number, titulo: txt(j.name)!.slice(0, 200),
      ano: seg ? new Date(seg * 1000).getUTCFullYear() : null,
      capa: txt(j.cover?.image_id), fundo: txt(j.artworks?.[0]?.image_id) ?? txt(j.screenshots?.[0]?.image_id),
      generos: (j.genres ?? []).map(g => txt(g?.name)).filter((g): g is string => Boolean(g)).slice(0, 4),
      plataformas: (j.platforms ?? []).map(p => txt(p?.abbreviation)).filter((p): p is string => Boolean(p)).slice(0, 8),
      estudio: txt(dev?.company?.name), resumo: txt(j.summary)?.slice(0, 1200) ?? null,
    }
  })
}

/** Canal seguinte na TV (dá a volta nos dois sentidos). */
export const canal = (i: number, passo: number, total: number) => total ? ((i + passo) % total + total) % total : 0
