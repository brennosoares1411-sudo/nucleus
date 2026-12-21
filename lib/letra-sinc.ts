// Letra que acompanha a música (player do Nucleus): escolhe no LRCLIB a versão com a duração mais parecida e lê os tempos (LRC).
// Puro (sem rede): roda em `node lib/letra-sinc.check.ts`.

export type Verso = { ms: number; texto: string }
export type Letra = { versos: Verso[]; texto: string | null }

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')
/** "Música - Remastered 2011 (feat. Fulano)" vira "Música": o LRCLIB guarda o nome simples. */
export const nomeLimpo = (t: string) => t.replace(/\s+[-–]\s+.*(remaster|live|ao vivo|version|versão|mix|edit|mono|stereo|bonus).*$/i, '').replace(/\s*[([](feat|ft|with|com|part)\b[^)\]]*[)\]]/gi, '').trim() || t

/** Lê "[01:23.45]verso" (uma linha pode ter vários tempos), em ordem. */
export function lerSinc(lrc: string): Verso[] {
  const out: Verso[] = []
  for (const l of lrc.replace(/\r/g, '').split('\n').slice(0, 1000)) {
    const tempos = [...l.matchAll(/\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g)]
    if (!tempos.length) continue
    const texto = l.replace(/\[[^\]]*\]/g, '').trim().slice(0, 300)
    for (const [, m, s, f] of tempos) out.push({ ms: Number(m) * 60000 + Number(s) * 1000 + (f ? Math.round(Number(`0.${f}`) * 1000) : 0), texto })
  }
  return out.sort((a, b) => a.ms - b.ms)
}

/** Índice do verso cantado em `ms` (-1 antes do primeiro). */
export function versoEm(versos: Verso[], ms: number) {
  let i = -1
  while (i + 1 < versos.length && versos[i + 1].ms <= ms) i++
  return i
}

/** Da resposta da busca, a melhor letra: mesmo artista, sincronizada, com a duração mais próxima. Tempos só valem a até 4 s de diferença. */
export function escolherLetra(r: unknown, artista: string, durMs: number): Letra | null {
  type Item = { instrumental?: boolean; plainLyrics?: unknown; syncedLyrics?: unknown; artistName?: unknown; duration?: unknown }
  const a = norm(artista.split(',')[0])
  const l = (Array.isArray(r) ? r : []).filter((x): x is Item => Boolean(x) && !x.instrumental && typeof x.artistName === 'string' && (norm(x.artistName).includes(a) || a.includes(norm(x.artistName) || '?')))
  const longe = (x: Item) => Math.abs((Number(x.duration) || 0) * 1000 - durMs)
  l.sort((x, y) => longe(x) - longe(y))
  for (const x of l) {
    if (typeof x.syncedLyrics !== 'string' || longe(x) > 4000) continue
    const versos = lerSinc(x.syncedLyrics)
    if (versos.length > 2) return { versos, texto: null }
  }
  const s = l.find(x => typeof x.plainLyrics === 'string' && x.plainLyrics.trim().length > 20)
  return s ? { versos: [], texto: (s.plainLyrics as string).replace(/\r/g, '').trim().slice(0, 20000) } : null
}
