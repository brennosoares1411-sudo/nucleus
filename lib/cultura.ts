// Regras de Cultura (filmes e séries, música, livros). Sem imports: roda no aparelho, no servidor e no teste (node lib/cultura.check.ts).

export const normal = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** CSV com aspas (campo com vírgula, aspas duplas e quebra de linha). Devolve objetos pelo cabeçalho. */
export function lerCsv(texto: string): Record<string, string>[] {
  const linhas: string[][] = []
  let campo = '', linha: string[] = [], aspas = false
  const t = texto.replace(/^﻿/, '')
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (aspas) { if (c === '"') { if (t[i + 1] === '"') { campo += '"'; i++ } else aspas = false } else campo += c }
    else if (c === '"') aspas = true
    else if (c === ',') { linha.push(campo); campo = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; linha.push(campo); campo = ''; if (linha.some(x => x)) linhas.push(linha); linha = [] }
    else campo += c
  }
  if (campo || linha.length) { linha.push(campo); if (linha.some(x => x)) linhas.push(linha) }
  const [cab, ...resto] = linhas
  if (!cab) return []
  const nomes = cab.map(x => x.trim().toLowerCase())
  return resto.map(l => Object.fromEntries(nomes.map((n, i) => [n, (l[i] ?? '').trim()])))
}

export type DoLetterboxd = { nome: string; ano: number | null; estado: 'vi' | 'quero'; nota: number | null; visto_em: string | null; comentario: string | null }
const notaLb = (r: string) => { const n = parseFloat(r); return n > 0 ? Math.min(5, Math.max(1, Math.round(n))) : null } // 0,5–5 → 1–5

/** Junta os CSVs do Letterboxd (nome do arquivo sem pasta → texto) em um registro por filme. */
export function lerLetterboxd(arquivos: Record<string, string>): DoLetterboxd[] {
  const por = new Map<string, DoLetterboxd>()
  const pegar = (nome: string) => { const k = Object.keys(arquivos).find(a => a.split('/').pop()!.toLowerCase() === nome); return k ? lerCsv(arquivos[k]) : [] }
  const chave = (l: Record<string, string>) => `${normal(l.name ?? '')}|${l.year ?? ''}`
  const dia = (s: string | undefined) => s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null
  const garantir = (l: Record<string, string>, estado: 'vi' | 'quero') => {
    const k = chave(l)
    if (!l.name) return null
    if (!por.has(k)) por.set(k, { nome: l.name, ano: Number(l.year) || null, estado, nota: null, visto_em: null, comentario: null })
    return por.get(k)!
  }
  for (const l of pegar('watched.csv')) { const f = garantir(l, 'vi'); if (f) { f.estado = 'vi'; f.visto_em ??= dia(l.date) } }
  for (const l of pegar('diary.csv')) { const f = garantir(l, 'vi'); if (f) { f.estado = 'vi'; const d = dia(l['watched date']) ?? dia(l.date); if (d && (!f.visto_em || d > f.visto_em)) f.visto_em = d; f.nota ??= notaLb(l.rating) } }
  for (const l of pegar('ratings.csv')) { const f = garantir(l, 'vi'); if (f) { f.estado = 'vi'; f.nota = notaLb(l.rating) ?? f.nota; f.visto_em ??= dia(l.date) } }
  for (const l of pegar('reviews.csv')) { const f = garantir(l, 'vi'); if (f) { f.estado = 'vi'; if (l.review) f.comentario = l.review; f.nota ??= notaLb(l.rating); f.visto_em ??= dia(l['watched date']) ?? dia(l.date) } }
  for (const l of pegar('watchlist.csv')) garantir(l, 'quero') // só entra como "quero ver" se não foi visto
  return [...por.values()]
}

export type Candidato = { id: number; titulo: string; original?: string | null; ano: number | null }
/** Escolhe o resultado do TMDB para um filme do Letterboxd: título igual e ano igual (ou ±1). Sem certeza, devolve null para a pessoa revisar. */
export function parTmdb(nome: string, ano: number | null, resultados: Candidato[]): Candidato | null {
  const n = normal(nome)
  const iguais = resultados.filter(r => normal(r.titulo) === n || (r.original && normal(r.original) === n))
  const exato = iguais.filter(r => ano != null && r.ano === ano)
  if (exato.length === 1) return exato[0]
  if (exato.length > 1) return null
  const perto = iguais.filter(r => ano != null && r.ano != null && Math.abs(r.ano - ano) <= 1)
  return perto.length === 1 ? perto[0] : null
}

/** Série com episódio novo hoje: o próximo episódio sai hoje e eu estou vendo. */
export const episodioHoje = (estado: string, proximo: string | null, hoje: string) => estado === 'vendo' && proximo === hoje

export type SerieTmdb = { next_episode_to_air?: { air_date?: string | null; season_number?: number; episode_number?: number; name?: string } | null }
/** Do detalhe da série no TMDB para o que o app guarda. */
export const proximoEpisodio = (s: SerieTmdb) => {
  const e = s.next_episode_to_air
  return e?.air_date ? { data: e.air_date, info: `T${e.season_number} · ep. ${e.episode_number}${e.name ? ` · ${e.name}` : ''}` } : null
}

/** Porcentagem lida (0–100). */
export const progresso = (atual: number | null, total: number | null) => !atual || !total ? 0 : Math.min(100, Math.round(atual / total * 100))

/** ISBN-10 ou 13 só com dígitos (e X final); null se o formato não bate. */
export function limparIsbn(s: string) {
  const t = s.replace(/[\s-]/g, '').toUpperCase()
  return /^(\d{13}|\d{9}[\dX])$/.test(t) ? t : null
}
