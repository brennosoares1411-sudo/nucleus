// Sala de teclado · letra de verdade no LRCLIB (banco aberto de letras, feito para apps; sem chave).
// E a junção com os acordes que a IA põe em cima dessa letra: o texto da letra nunca muda, só ganha [Acorde].
// Puro (sem rede): roda em `node lib/letra-busca.check.ts`.
import { escreverAcorde, lerAcorde } from './teoria.ts'
import { tomValido } from './estudio.ts'

export const urlLrclib = (titulo: string, artista: string) =>
  `https://lrclib.net/api/search?track_name=${encodeURIComponent(titulo)}&artist_name=${encodeURIComponent(artista)}`

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')
const semMarca = (s: string) => s.replace(/^\[\d+:\d+(?:\.\d+)?\]\s?/gm, '')
/** Primeira letra que não é instrumental: a simples ou a sincronizada sem os tempos. */
export function lerLrclib(r: unknown, artista?: string): string | null {
  type Item = { instrumental?: boolean; plainLyrics?: unknown; syncedLyrics?: unknown; artistName?: unknown }
  const l = (Array.isArray(r) ? r : [r]) as Item[]
  const doArtista = (x: Item) => !!artista && typeof x?.artistName === 'string' && norm(x.artistName).includes(norm(artista).slice(0, 12))
  const ordem = artista ? [...l.filter(doArtista), ...l.filter(x => !doArtista(x))] : l
  for (const x of ordem) {
    if (!x || x.instrumental) continue
    const t = typeof x.plainLyrics === 'string' && x.plainLyrics.trim() ? x.plainLyrics : typeof x.syncedLyrics === 'string' ? semMarca(x.syncedLyrics) : ''
    const limpa = t.replace(/\r/g, '').replace(/[#\[\]]/g, '').replace(/\n{3,}/g, '\n\n').trim()
    if (limpa.length > 20) return limpa.slice(0, 20000)
  }
  return null
}

/** Linhas da letra (até 200), com "" nas quebras de estrofe. */
export const linhasDaLetra = (letra: string) => letra.split('\n').map(l => l.trim()).slice(0, 200)

export function pedidoAcordesNaLetra(titulo: string, artista: string, linhas: string[], tom?: string | null) {
  return `Para tocar no teclado "${titulo.slice(0, 120)}" de ${artista.slice(0, 120)}${tom ? `, no tom ${tom}` : ''}, ponha os acordes (cifra americana: C, Am, F7M, G/B) em cima da letra abaixo.
Devolva "linhas" com o MESMO número de itens e o MESMO texto de cada linha, só acrescentando o acorde entre colchetes logo antes da sílaba onde ele entra ("[C]Hoje eu [G]acordei"). Linhas vazias continuam vazias.
"secoes": onde começa cada parte (índice da linha, a partir de 0) e o nome (Verso, Pré-refrão, Refrão, Ponte). "intro": acordes da introdução, se houver.
Diga também o tom original, o BPM e os tempos por compasso.
Responda só JSON: {"tom": "C", "bpm": 90, "compasso": 4, "intro": ["C", "G"], "secoes": [{"nome": "Verso", "inicio": 0}], "linhas": ["[C]...", ""]}
Letra:
${linhas.map((l, i) => `${i}: ${l}`).join('\n')}`
}

const acordesValidos = (l: string) => {
  let n = 0
  const s = l.replace(/\[([^\]]*)\]/g, (_, a: string) => { const ac = lerAcorde(a.trim()); if (!ac) return ''; n++; return `[${escreverAcorde(ac)}]` })
  return { s, n }
}

export type Junta = { letra: string; acordes: number; tom: string | null; bpm: number | null; compasso: number }
/** Letra original + acordes da IA. Linha que a IA mudou o texto fica sem acorde (a letra vale mais). */
export function juntarAcordes(linhas: string[], r: unknown): Junta {
  const o = (r ?? {}) as { tom?: unknown; bpm?: unknown; compasso?: unknown; intro?: unknown; secoes?: unknown; linhas?: unknown }
  const ia = Array.isArray(o.linhas) ? o.linhas : []
  const secoes = new Map<number, string>()
  if (Array.isArray(o.secoes)) for (const s of o.secoes as { nome?: unknown; inicio?: unknown }[]) {
    const i = Number(s?.inicio)
    if (Number.isInteger(i) && i >= 0 && i < linhas.length && typeof s?.nome === 'string' && s.nome.trim()) secoes.set(i, s.nome.trim().replace(/[#\[\]\n]/g, '').slice(0, 40))
  }
  const out: string[] = []
  let acordes = 0
  if (Array.isArray(o.intro)) {
    const intro = o.intro.slice(0, 16).map(a => typeof a === 'string' ? lerAcorde(a.trim()) : null).filter(a => a != null).map(a => `[${escreverAcorde(a)}]`)
    if (intro.length) { out.push('# Intro', intro.join(' ')); acordes += intro.length }
  }
  let parte = 0
  linhas.forEach((l, i) => {
    const nova = typeof ia[i] === 'string' ? acordesValidos(ia[i] as string) : null
    if (secoes.has(i)) out.push(`# ${secoes.get(i)}`)
    else if (i === 0 || (linhas[i - 1] === '' && l)) { if (!secoes.size && l) out.push(`# Parte ${++parte}`) }
    if (!l) { out.push(''); return }
    if (nova && norm(nova.s.replace(/\[[^\]]*\]/g, '')) === norm(l)) { out.push(nova.s.trim()); acordes += nova.n } else out.push(l)
  })
  const bpm = Number(o.bpm), c = Number(o.compasso)
  return { letra: out.join('\n').replace(/\n{3,}/g, '\n\n').trim(), acordes, tom: tomValido(o.tom),
    bpm: isFinite(bpm) && bpm >= 40 && bpm <= 220 ? Math.round(bpm) : null, compasso: [2, 3, 4, 6].includes(c) ? c : 4 }
}

/** Busca do Cifra Club para você abrir no navegador, copiar e colar (o site não aceita leitura automática). */
export const buscaCifraClub = (titulo: string, artista: string) => `https://www.cifraclub.com.br/?q=${encodeURIComponent(`${titulo} ${artista}`)}`

export type Achado = { titulo: string; artista: string; duracao: number | null }
/** Resultados da busca livre do LRCLIB (só músicas com letra), sem repetir título + artista. */
export function lerBuscaLrclib(r: unknown): Achado[] {
  if (!Array.isArray(r)) return []
  const vistos = new Set<string>(), out: Achado[] = []
  for (const x of r as { trackName?: unknown; artistName?: unknown; duration?: unknown; instrumental?: unknown }[]) {
    if (typeof x?.trackName !== 'string' || typeof x?.artistName !== 'string' || x.instrumental) continue
    const k = norm(x.trackName) + '|' + norm(x.artistName)
    if (vistos.has(k)) continue
    vistos.add(k); out.push({ titulo: x.trackName.slice(0, 120), artista: x.artistName.slice(0, 120), duracao: Number(x.duration) || null })
    if (out.length >= 20) break
  }
  return out
}
/** O resultado do Spotify tem letra no LRCLIB? (mesmo título e o primeiro artista dentro do nome) */
export const temLetraEm = (achados: Achado[], titulo: string, artista: string) =>
  achados.some(a => norm(a.titulo) === norm(titulo) && (norm(a.artista).includes(norm(artista.split(',')[0])) || norm(artista).includes(norm(a.artista))))
export const urlBuscaLrclib = (q: string) => `https://lrclib.net/api/search?q=${encodeURIComponent(q)}`
