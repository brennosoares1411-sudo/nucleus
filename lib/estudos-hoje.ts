// Estudos (M1), fase E6: o que o Estudos conta para a Agenda, o Diário e o aviso do bloco. Sem banco, sem imports com alias.

export type Bloco = { id: string; curso_id: string; data: string; hora: string | null; minutos: number }
export type AulaFeita = { curso: string; concluida_em: string }

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Aulas concluídas num dia, por curso, do curso com mais aulas ao com menos: "3 aulas de Cardiologia". Só números e o nome do curso. */
export function fatoDoDia(feitas: AulaFeita[]): { curso: string; n: number; texto: string }[] {
  const porCurso = new Map<string, number>()
  for (const a of feitas) porCurso.set(a.curso, (porCurso.get(a.curso) ?? 0) + 1)
  return [...porCurso].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([curso, n]) => ({ curso, n, texto: `Concluiu ${plural(n, 'aula', 'aulas')} de ${curso}` }))
}

/** O título do item da Agenda para as aulas concluídas no dia. */
export function tituloDoDia(feitas: AulaFeita[]) {
  const f = fatoDoDia(feitas)
  if (!f.length) return null
  if (f.length === 1) return `Estudos: ${plural(f[0].n, 'aula', 'aulas')} de ${f[0].curso}`
  return `Estudos: ${plural(feitas.length, 'aula', 'aulas')} em ${f.length} cursos`
}

/** Minutos desde 00:00 de "HH:MM[:SS]". */
export const minutosDe = (hora: string | null) => hora && /^\d{2}:\d{2}/.test(hora) ? Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5)) : null

/** Texto do bloco: "Estudar Cardiologia · 45 min". */
export const tituloBloco = (curso: string, minutos: number) => `Estudar ${curso} · ${minutos >= 60 && minutos % 60 === 0 ? `${minutos / 60} h` : `${minutos} min`}`

/** Hora válida "HH:MM" ou null. */
export function horaValida(h: unknown): string | null {
  if (typeof h !== 'string' || !/^\d{2}:\d{2}$/.test(h)) return null
  const [a, b] = h.split(':').map(Number)
  return a < 24 && b < 60 ? h : null
}

/** Link que dá para guardar: http(s), até 1000 caracteres. O Atalho às vezes manda texto com o link no meio. */
export function linkDoTexto(t: unknown): string | null {
  const m = typeof t === 'string' ? t.match(/https?:\/\/[^\s<>"]+/i) : null
  if (!m || m[0].length > 1000) return null
  try { return new URL(m[0]).href } catch { return null }
}
