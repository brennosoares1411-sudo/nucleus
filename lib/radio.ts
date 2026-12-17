// Rádio, sem banco e sem tela: ler o feed RSS de um podcast (ou de um audiolivro do LibriVox), durações e horas ouvidas.
// Sem imports com alias: o teste roda com `node lib/radio.check.ts`.

export type EpisodioFeed = { guid: string; titulo: string; audio: string; publicado_em: string | null; duracao: number | null; capitulo: number | null }
export type Feed = { titulo: string; autor: string | null; capa: string | null; episodios: EpisodioFeed[] }

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
export function desescapar(s: string) {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e.toLowerCase()] ?? m)
    .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}
const tag = (xml: string, nome: string) => { const m = xml.match(new RegExp(`<${nome}(?:\\s[^>]*)?>([\\s\\S]*?)</${nome}>`, 'i')); return m ? desescapar(m[1]) : null }
const attr = (xml: string, nome: string, a: string) => { const m = xml.match(new RegExp(`<${nome}\\s[^>]*?${a}\\s*=\\s*["']([^"']+)["']`, 'i')); return m ? desescapar(m[1]) : null }

/** "1:02:03", "62:03", "3723" → segundos. */
export function duracao(s: string | null | undefined): number | null {
  if (!s) return null
  const t = s.trim()
  if (/^\d+$/.test(t)) return Number(t)
  const p = t.split(':').map(Number)
  if (p.some(n => Number.isNaN(n)) || p.length > 3) return null
  return p.reduce((acc, n) => acc * 60 + n, 0)
}

/** Lê um feed RSS 2.0 (com as tags do iTunes). Só itens com áudio. `max` limita aos mais recentes. */
export function lerFeed(xml: string, max = 100): Feed {
  const canal = xml.split(/<item[\s>]/i)[0]
  const itens = [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(m => m[0])
  const episodios: EpisodioFeed[] = []
  for (const it of itens) {
    const audio = attr(it, 'enclosure', 'url')
    if (!audio || !/^https?:\/\//.test(audio)) continue
    const data = tag(it, 'pubDate'), d = data ? new Date(data) : null
    episodios.push({
      guid: (tag(it, 'guid') || audio).slice(0, 500), titulo: (tag(it, 'title') || 'Sem título').slice(0, 300), audio: audio.replace(/^http:\/\//, 'https://'),
      publicado_em: d && !Number.isNaN(d.getTime()) ? d.toISOString() : null, duracao: duracao(tag(it, 'itunes:duration')), capitulo: null,
    })
    if (episodios.length >= max) break
  }
  return {
    titulo: (tag(canal, 'title') || 'Sem título').slice(0, 200), autor: tag(canal, 'itunes:author') ?? tag(canal, 'managingEditor'),
    capa: attr(canal, 'itunes:image', 'href') ?? (canal.match(/<image>[\s\S]*?<url>([\s\S]*?)<\/url>/i)?.[1]?.trim() ?? null), episodios,
  }
}

export const mmss = (s: number) => { const t = Math.max(0, Math.floor(s)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = t % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}` }
export const horas = (s: number) => s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(s < 36000 ? 1 : 0).replace('.', ',')} h`
/** Quanto falta: "faltam 23 min" ou "novo". */
export function falta(e: { duracao: number | null; pos: number; terminado: boolean }) {
  if (e.terminado) return 'ouvido'
  if (!e.pos) return e.duracao ? horas(e.duracao) : 'novo'
  return e.duracao ? `faltam ${horas(Math.max(0, e.duracao - e.pos))}` : `parou em ${mmss(e.pos)}`
}
/** Próxima posição livre no fim da fila. */
export const fimDaFila = (filas: (number | null)[]) => Math.max(0, ...filas.filter((n): n is number => n != null)) + 1
