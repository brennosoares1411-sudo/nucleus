// Regras do Treino (espelho do Hevy). Sem imports: roda no aparelho, no servidor e no teste (node lib/treino.check.ts).

export const ZONAS = ['peito', 'ombros', 'biceps', 'triceps', 'abdomen', 'quadriceps', 'panturrilha', 'costas', 'gluteos', 'posteriores'] as const
export type Zona = typeof ZONAS[number]
export const NOME_ZONA: Record<Zona, string> = { peito: 'Peito', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps', abdomen: 'Abdômen', quadriceps: 'Quadríceps', panturrilha: 'Panturrilha', costas: 'Costas', gluteos: 'Glúteos', posteriores: 'Posteriores' }

// Grupos musculares do Hevy → as 10 zonas do mapa. Grupo que não está aqui (cardio, corpo todo) não acende nada.
const GRUPO: Record<string, Zona> = {
  chest: 'peito', shoulders: 'ombros', biceps: 'biceps', triceps: 'triceps', forearms: 'biceps', abdominals: 'abdomen',
  quadriceps: 'quadriceps', abductors: 'gluteos', adductors: 'quadriceps', calves: 'panturrilha',
  lats: 'costas', upper_back: 'costas', traps: 'costas', lower_back: 'costas', glutes: 'gluteos', hamstrings: 'posteriores',
}
export const zonaDe = (grupo: string | null | undefined): Zona | null => (grupo && GRUPO[grupo.toLowerCase()]) || null

export type Serie = { exercicio: string; musculo?: string | null; secundarios?: string[] | null; tipo: string; peso_kg: number | null; reps: number | null; data?: string }
const vale = (s: Serie) => s.tipo !== 'warmup' // aquecimento não conta como série de trabalho

/** Séries de trabalho por zona: o músculo principal vale 1; cada secundário, 0,5. Arredonda no fim. */
export function seriesPorZona(series: Serie[]): Record<Zona, number> {
  const t = Object.fromEntries(ZONAS.map(z => [z, 0])) as Record<Zona, number>
  for (const s of series.filter(vale)) {
    const p = zonaDe(s.musculo)
    if (p) t[p] += 1
    for (const sec of new Set((s.secundarios ?? []).map(zonaDe))) if (sec && sec !== p) t[sec] += 0.5
  }
  for (const z of ZONAS) t[z] = Math.round(t[z])
  return t
}

/** Volume (kg × repetições) das séries de trabalho. */
export const volume = (series: Serie[]) => Math.round(series.filter(vale).reduce((t, s) => t + (s.peso_kg ?? 0) * (s.reps ?? 0), 0))

/** 1RM estimado (Epley). Com 1 repetição, é o próprio peso. */
export const umRm = (peso: number, reps: number) => reps <= 1 ? peso : Math.round(peso * (1 + reps / 30) * 10) / 10

export type Recorde = { exercicio: string; peso_kg: number; reps: number; data: string; rm: number }
/** Melhor série de cada exercício: o maior peso; no empate, mais repetições; no empate, a mais antiga. */
export function recordes(series: (Serie & { data: string })[]): Recorde[] {
  const melhor = new Map<string, Serie & { data: string }>()
  for (const s of series.filter(x => vale(x) && x.peso_kg && x.reps)) {
    const a = melhor.get(s.exercicio)
    if (!a || s.peso_kg! > a.peso_kg! || (s.peso_kg === a.peso_kg && (s.reps! > a.reps! || (s.reps === a.reps && s.data < a.data)))) melhor.set(s.exercicio, s)
  }
  return [...melhor.values()].map(s => ({ exercicio: s.exercicio, peso_kg: s.peso_kg!, reps: s.reps!, data: s.data, rm: umRm(s.peso_kg!, s.reps!) })).sort((a, b) => a.exercicio.localeCompare(b.exercicio))
}

const dia = (d: string) => new Date(`${d}T12:00:00Z`)
const txt = (x: Date) => x.toISOString().slice(0, 10)
/** Segunda-feira da semana de uma data (YYYY-MM-DD). */
export function segunda(d: string) { const x = dia(d); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return txt(x) }
export const somar = (d: string, n: number) => { const x = dia(d); x.setUTCDate(x.getUTCDate() + n); return txt(x) }

/** Evolução da carga de um exercício: o maior peso de cada semana, em ordem. */
export function evolucao(series: (Serie & { data: string })[], exercicio: string) {
  const por = new Map<string, number>()
  for (const s of series) if (s.exercicio === exercicio && vale(s) && s.peso_kg && s.reps) { const w = segunda(s.data); por.set(w, Math.max(por.get(w) ?? 0, s.peso_kg)) }
  return [...por.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([semana, peso_kg]) => ({ semana, peso_kg }))
}

/** Volume por semana, das últimas `n` semanas até a de `hoje` (as sem treino valem 0). */
export function volumePorSemana(treinos: { data: string; volume: number }[], hoje: string, n = 8) {
  const fim = segunda(hoje)
  return Array.from({ length: n }, (_, i) => { const s = somar(fim, -7 * (n - 1 - i)); return { semana: s, volume: treinos.filter(t => segunda(t.data) === s).reduce((a, t) => a + t.volume, 0) } })
}

// ---------- Hevy (só leitura) ----------
type HevyConjunto = { index?: number; type?: string; weight_kg?: number | null; reps?: number | null; distance_meters?: number | null; duration_seconds?: number | null }
export type HevyTreino = { id: string; title?: string; start_time: string; end_time?: string; updated_at?: string; exercises?: { index?: number; title?: string; exercise_template_id?: string; sets?: HevyConjunto[] }[] }

/** Treino do Hevy → linha de `treinos` e linhas de `series_treino`. */
export function lerTreinoHevy(w: HevyTreino) {
  const treino = { hevy_id: w.id, titulo: w.title?.trim() || 'Treino', inicio: w.start_time, fim: w.end_time ?? null, atualizado_em: w.updated_at ?? null }
  const series = (w.exercises ?? []).flatMap((e, i) => (e.sets ?? []).map((s, j) => ({
    template_id: e.exercise_template_id ?? null, exercicio: e.title?.trim() || 'Exercício', ordem: e.index ?? i, serie: s.index ?? j, tipo: s.type ?? 'normal',
    peso_kg: s.weight_kg ?? null, reps: s.reps ?? null, dist_m: s.distance_meters ?? null, seg: s.duration_seconds ?? null,
  })))
  return { treino, series }
}

/** Eventos do Hevy desde a última conferência: quais treinos buscar de novo e quais apagar (eventos vêm do mais novo para o mais antigo). */
export function lerEventosHevy(eventos: { type: string; workout?: HevyTreino; id?: string }[]) {
  const estado = new Map<string, 'atualizar' | 'apagar'>(), treinos = new Map<string, HevyTreino>()
  for (const e of [...eventos].reverse()) { // do mais antigo ao mais novo: o último evento de cada treino vence
    const id = e.type === 'deleted' ? e.id : e.workout?.id
    if (!id) continue
    estado.set(id, e.type === 'deleted' ? 'apagar' : 'atualizar')
    if (e.type !== 'deleted' && e.workout) treinos.set(id, e.workout)
  }
  return { apagar: [...estado].filter(([, v]) => v === 'apagar').map(([k]) => k), atualizar: [...treinos.values()].filter(w => estado.get(w.id) === 'atualizar') }
}
