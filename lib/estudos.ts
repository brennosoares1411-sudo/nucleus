// Estudos (M1), sem banco e sem tela: duração, horas, sequência, progresso, próxima aula, pré-requisitos e a playlist do YouTube.
// Sem imports com alias: o teste roda com `node lib/estudos.check.ts`.

export const TIPOS_CURSO = { videoaulas: 'Videoaulas', livro: 'Livro', idioma: 'Idioma' } as const
export type TipoCurso = keyof typeof TIPOS_CURSO
export const IDIOMAS = { en: 'Inglês', es: 'Espanhol', fr: 'Francês', libras: 'Libras' } as const
export const TIPOS_FONTE = { youtube: 'YouTube', telegram: 'Telegram', pdf: 'PDF', audio: 'Áudio', link: 'Link', livro: 'Livro' } as const
export type TipoFonte = keyof typeof TIPOS_FONTE

export type Fonte = { id: string; tipo: TipoFonte; professor: string | null; titulo: string | null; url: string | null; ref: string | null; duracao: number | null; paginas: string | null; ordem: number; arquivo?: string | null; ultima_pagina?: number | null }
export type Aula = { id: string; curso_id: string; modulo_id: string | null; ordem: number; titulo: string; requisitos: string[]; concluida_em: string | null; posicao: number; fonte_id: string | null; fontes: Fonte[] }
export type Modulo = { id: string; fase_id: string | null; ordem: number; titulo: string }
export type Fase = { id: string; ordem: number; titulo: string; porque: string | null }

/** Duração da aula: os vídeos de um mesmo professor somam (aula, pílula, resumo); entre professores vale o mais longo,
 *  porque você assiste um deles. Fonte sem professor conta sozinha. */
export function duracaoAula(a: { fontes: { duracao: number | null; professor?: string | null }[] }) {
  const por = new Map<string, number>()
  a.fontes.forEach((f, i) => { const k = f.professor ? `p:${f.professor}` : `f:${i}`; por.set(k, (por.get(k) ?? 0) + (f.duracao ?? 0)) })
  return Math.max(0, ...por.values())
}

/** Segundos → "8min", "48min", "1h 04min", "2.052 h" (grande). */
export function durTxt(s: number) {
  const m = Math.round(s / 60)
  if (m < 60) return `${m}min`
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min`
}
export function horasTxt(s: number) {
  const h = s / 3600
  if (h < 10) return `${h.toFixed(1).replace('.', ',').replace(',0', '')} h`
  return `${Math.round(h).toLocaleString('pt-BR')} h`
}
/** Tempo de vídeo: 805 → "13:25"; 3940 → "1:05:40". */
export function relogio(s: number) {
  s = Math.max(0, Math.round(s))
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** Horas estudadas: soma da duração das aulas concluídas (nada cronometrado). */
export const segundosEstudados = (aulas: { concluida_em: string | null; fontes: { duracao: number | null; professor?: string | null }[] }[]) =>
  aulas.reduce((t, a) => t + (a.concluida_em ? duracaoAula(a) : 0), 0)

const SP = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
/** Instante → dia em São Paulo ("2026-12-17"). */
export const diaSP = (iso: string) => SP.format(new Date(iso))
const menosUm = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) - 864e5).toISOString().slice(0, 10)

/** Dias seguidos com ao menos uma aula concluída. Hoje ainda sem aula não quebra a sequência de ontem. */
export function sequencia(concluidas: string[], hoje: string) {
  const dias = new Set(concluidas.map(diaSP))
  let d = dias.has(hoje) ? hoje : menosUm(hoje), n = 0
  while (dias.has(d)) { n++; d = menosUm(d) }
  return n
}

/** Aulas em ordem de estudo: pela ordem do módulo (aulas soltas vão pela própria ordem, antes dos módulos) e depois pela ordem da aula. */
export function emOrdem<A extends Pick<Aula, 'modulo_id' | 'ordem'>>(aulas: A[], modulos: Pick<Modulo, 'id' | 'ordem' | 'fase_id'>[], fases: Pick<Fase, 'id' | 'ordem'>[] = []) {
  const ordFase = new Map(fases.map(f => [f.id, f.ordem]))
  const mod = new Map(modulos.map(m => [m.id, [m.fase_id ? ordFase.get(m.fase_id) ?? 0 : -1, m.ordem] as const]))
  const chave = (a: A) => a.modulo_id && mod.has(a.modulo_id) ? [mod.get(a.modulo_id)![0], mod.get(a.modulo_id)![1], a.ordem] : [-2, 0, a.ordem]
  return aulas.slice().sort((x, y) => { const a = chave(x), b = chave(y); return a[0] - b[0] || a[1] - b[1] || a[2] - b[2] })
}

/** Próxima aula: a primeira não concluída depois da última concluída; se tudo antes está feito, a primeira pendente. */
export function proximaAula<A extends Pick<Aula, 'concluida_em'>>(ordenadas: A[]): A | null {
  let ult = -1
  ordenadas.forEach((a, i) => { if (a.concluida_em) ult = i })
  return ordenadas.slice(ult + 1).find(a => !a.concluida_em) ?? ordenadas.find(a => !a.concluida_em) ?? null
}

export const progresso = (aulas: { concluida_em: string | null }[]) => {
  const feitas = aulas.filter(a => a.concluida_em).length
  return { feitas, total: aulas.length, pct: aulas.length ? Math.floor(feitas / aulas.length * 100) : 0 }
}

/** Pré-requisitos que faltam (só avisam). */
export const faltaAntes = <A extends Pick<Aula, 'id' | 'titulo' | 'concluida_em'>>(aula: Pick<Aula, 'requisitos'>, todas: A[]) =>
  aula.requisitos.map(id => todas.find(a => a.id === id)).filter((a): a is A => Boolean(a && !a.concluida_em))

/** Concluir sozinho quando o vídeo chega a 90%. */
export const chegouAoFim = (t: number, dur: number) => dur > 0 && t / dur >= 0.9

/** Matiz do curso a partir do título (cor estável sem pedir nada). */
export function matizDe(titulo: string) {
  let h = 0
  for (const c of titulo) h = (h * 31 + c.charCodeAt(0)) % 360
  return h
}

// ---------- YouTube ----------
/** Link da playlist → id ("PL…", "UU…", "OL…"). */
export function idDaPlaylist(texto: string): string | null {
  const s = texto.trim()
  if (/^(PL|UU|OL|FL|RD|LL)[\w-]{10,}$/.test(s)) return s
  try { const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); const l = u.searchParams.get('list'); return l && /^[\w-]{12,}$/.test(l) ? l : null } catch { return null }
}

/** Duração ISO 8601 do YouTube ("PT1H4M3S") → segundos. */
export function duracaoIso(d: string | null | undefined) {
  const m = d?.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/)
  if (!m) return null
  return (+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + (+(m[4] ?? 0))
}

export type ItemPlaylist = { id: string; titulo: string; posicao: number }
/** Resposta de playlistItems.list → vídeos públicos na ordem da playlist. */
export function itensDaPlaylist(j: unknown): ItemPlaylist[] {
  const itens = (j as { items?: { snippet?: { title?: string; position?: number; resourceId?: { videoId?: string } }; status?: { privacyStatus?: string } }[] })?.items ?? []
  return itens.filter(i => i.snippet?.resourceId?.videoId && !/^(Private|Deleted) video$/.test(i.snippet.title ?? '') && i.status?.privacyStatus !== 'private')
    .map(i => ({ id: i.snippet!.resourceId!.videoId!, titulo: (i.snippet!.title ?? '').trim(), posicao: i.snippet!.position ?? 0 }))
}
/** Resposta de videos.list (contentDetails,status) → duração e se deixa incorporar. */
export function detalhesDosVideos(j: unknown) {
  const itens = (j as { items?: { id?: string; contentDetails?: { duration?: string }; status?: { embeddable?: boolean } }[] })?.items ?? []
  return new Map(itens.filter(i => i.id).map(i => [i.id!, { duracao: duracaoIso(i.contentDetails?.duration), incorporavel: i.status?.embeddable !== false }]))
}

/** Tira o nome do curso repetido no começo do título das aulas ("Curso X - Aula 3: Tema" → "Aula 3: Tema"). */
export function limparTitulo(titulo: string, curso: string) {
  const c = curso.trim().toLowerCase()
  let t = titulo.trim()
  if (c && t.toLowerCase().startsWith(c)) t = t.slice(c.length).replace(/^[\s|:–—-]+/, '')
  return t || titulo.trim()
}
