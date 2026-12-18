// Estudos (M1), fase E8: horas por semana, marcos, conquistas e a rodada de treino de palavras. Puro, para testar com node.

const SP = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
const diaSP = (iso: string) => SP.format(new Date(iso))
const somar = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

/** Segunda-feira da semana do dia ("2026-12-17" → "2026-12-14"). */
export function semanaDe(dia: string) {
  const dow = new Date(`${dia}T12:00:00Z`).getUTCDay() // 0 = domingo
  return somar(dia, -((dow + 6) % 7))
}

export type Feita = { concluida_em: string; segundos: number; curso_id: string }

/** Horas por semana nas últimas n semanas (da mais antiga à atual), contando a duração das aulas concluídas. */
export function horasPorSemana(feitas: Feita[], hoje: string, n = 12): { semana: string; segundos: number; aulas: number }[] {
  const atual = semanaDe(hoje)
  const semanas = Array.from({ length: n }, (_, i) => somar(atual, -7 * (n - 1 - i)))
  const m = new Map(semanas.map(s => [s, { segundos: 0, aulas: 0 }]))
  for (const f of feitas) {
    const g = m.get(semanaDe(diaSP(f.concluida_em)))
    if (g) { g.segundos += f.segundos; g.aulas++ }
  }
  return semanas.map(s => ({ semana: s, ...m.get(s)! }))
}

/** Maior sequência de dias seguidos com aula concluída. */
export function sequenciaMaxima(datas: string[]) {
  const dias = [...new Set(datas.map(diaSP))].sort()
  let melhor = 0, atual = 0, antes = ''
  for (const d of dias) { atual = antes && somar(antes, 1) === d ? atual + 1 : 1; melhor = Math.max(melhor, atual); antes = d }
  return melhor
}

export type Marco = { data: string; texto: string }
const DEGRAUS_AULAS = [1, 10, 50, 100, 250, 500, 1000, 1500, 2000]
const DEGRAUS_HORAS = [1, 10, 25, 50, 100, 250, 500, 1000]
/** Marcos na ordem em que aconteceram: a 1ª aula, a 100ª, 10 h, 100 h, e cada curso concluído. */
export function marcos(feitas: Feita[], cursosConcluidos: { titulo: string; em: string }[]): Marco[] {
  const ord = [...feitas].sort((a, b) => a.concluida_em.localeCompare(b.concluida_em))
  const out: Marco[] = []
  let seg = 0, h = 0
  ord.forEach((f, i) => {
    const n = i + 1
    if (DEGRAUS_AULAS.includes(n)) out.push({ data: diaSP(f.concluida_em), texto: n === 1 ? 'Primeira aula concluída' : `${n.toLocaleString('pt-BR')} aulas concluídas` })
    seg += f.segundos
    while (h < DEGRAUS_HORAS.length && seg >= DEGRAUS_HORAS[h] * 3600) { out.push({ data: diaSP(f.concluida_em), texto: `${DEGRAUS_HORAS[h].toLocaleString('pt-BR')} ${DEGRAUS_HORAS[h] === 1 ? 'hora' : 'horas'} de estudo` }); h++ }
  })
  for (const c of cursosConcluidos) out.push({ data: diaSP(c.em), texto: `Curso concluído: ${c.titulo}` })
  return out.sort((a, b) => b.data.localeCompare(a.data)) // mais recente primeiro
}

/** Quando o curso foi concluído: a data da última aula, se todas estão feitas. */
export function concluidoEm(aulas: { concluida_em: string | null }[]): string | null {
  if (!aulas.length || aulas.some(a => !a.concluida_em)) return null
  return aulas.reduce((m, a) => a.concluida_em! > m ? a.concluida_em! : m, '')
}

export type Numeros = { aulas: number; segundos: number; sequenciaMax: number; cursos: number; notas: number; palavras: number; grifos: number; simulados: number }
export type Conquista = { id: string; nome: string; texto: string; feita: boolean; falta?: string }
/** Conquistas simples, só com números (nada de ranking, nada de punição). */
export function conquistas(n: Numeros): Conquista[] {
  const c = (id: string, nome: string, texto: string, atual: number, meta: number, un: string): Conquista =>
    ({ id, nome, texto, feita: atual >= meta, falta: atual >= meta ? undefined : `${(meta - atual).toLocaleString('pt-BR')} ${un}` })
  const h = Math.floor(n.segundos / 3600)
  return [
    c('primeira', 'Primeiro passo', 'Concluir a primeira aula', n.aulas, 1, 'aula'),
    c('cem', 'Centena', 'Concluir 100 aulas', n.aulas, 100, 'aulas'),
    c('mil', 'Mil aulas', 'Concluir 1.000 aulas', n.aulas, 1000, 'aulas'),
    c('h10', '10 horas', 'Somar 10 horas de aulas', h, 10, 'h'),
    c('h100', '100 horas', 'Somar 100 horas de aulas', h, 100, 'h'),
    c('seq7', 'Uma semana', '7 dias seguidos estudando', n.sequenciaMax, 7, 'dias'),
    c('seq30', 'Um mês', '30 dias seguidos estudando', n.sequenciaMax, 30, 'dias'),
    c('curso', 'Curso completo', 'Concluir um curso inteiro', n.cursos, 1, 'curso'),
    c('notas', 'Caderno cheio', 'Escrever 100 notas', n.notas, 100, 'notas'),
    c('grifos', 'Marca-texto', 'Fazer 50 grifos', n.grifos, 50, 'grifos'),
    c('palavras', 'Vocabulário', 'Guardar 100 palavras', n.palavras, 100, 'palavras'),
    c('simulado', 'Prova', 'Entregar o primeiro simulado', n.simulados, 1, 'simulado'),
  ]
}

/** Rodada de treino: até n palavras embaralhadas, as que você mais errou primeiro (erros guardados no aparelho). */
export function rodada<T extends { id: string }>(palavras: T[], n: number, erros: Record<string, number>, semente: number): T[] {
  let s = (semente >>> 0) || 1
  const sorte = new Map(palavras.map(p => { s = (s * 1664525 + 1013904223) >>> 0; return [p.id, s / 2 ** 32] }))
  return [...palavras].sort((a, b) => (erros[b.id] ?? 0) - (erros[a.id] ?? 0) || sorte.get(a.id)! - sorte.get(b.id)!).slice(0, Math.max(1, n))
}

/** Nome do certificado a partir do caminho no bucket ("<uid>/certificados/1734-python-basico.pdf" → "python basico"). */
export const nomeCertificado = (caminho: string) => (caminho.split('/').pop() ?? '').replace(/^\d+-/, '').replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ').trim() || 'Certificado'
/** Nome de arquivo seguro para o bucket. */
export const arquivoCertificado = (nome: string, agora: number) => `${agora}-${nome.normalize('NFD').replace(/\p{M}/gu, '').replace(/\.pdf$/i, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'certificado'}.pdf`
