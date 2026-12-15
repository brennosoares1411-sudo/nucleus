// Treino com IA: o pedido (o mesmo texto vai ao Gemini e ao "Copiar prompt") e a leitura do plano que volta.
// Sem imports: roda no aparelho, no servidor e no teste (node lib/treino-ia.check.ts).

export type PrefTreino = {
  objetivo: string; dias: string; minutos: string; gosta: string; nao_gosta: string
  cardio: string; prioridade: string; lesoes: string; local: string; divisao: string
  /** Estado da tela "Montar treino" (semana, músculos, exercícios), para voltar como estava. */
  montar?: unknown
}
/** Divisão padrão do Nucleus: 3 rotinas que giram nos dias de treino (A, B, C, A...). */
export const DIVISAO_ABC = 'A: peito, ombro e tríceps · B: costas, bíceps e ombro posterior · C: perna completa e abdômen'
export const PREF_VAZIA: PrefTreino = { objetivo: 'Hipertrofia', dias: '4', minutos: '60', gosta: '', nao_gosta: '', cardio: '', prioridade: '', lesoes: '', local: 'Academia completa', divisao: DIVISAO_ABC }

export type Modelo = { template_id: string; nome: string; tipo: string | null; musculo: string | null }
export type Historico = { exercicio: string; vezes: number; peso_kg: number; reps: number }[]

export type ExPlano = { template_id: string; nome: string; series: number; reps: number | null; peso_kg: number | null; minutos: number | null; descanso_s: number; nota: string }
export type Plano = { resumo: string; rotinas: { titulo: string; exercicios: ExPlano[] }[] }

export function montarPrompt(p: PrefTreino, hist: Historico, series4sem: Record<string, number>, catalogo: Modelo[], aparelhos: string[] = []) {
  const divisao = (p.divisao ?? '').trim()
  const linha = (rotulo: string, v: string) => v.trim() ? `- ${rotulo}: ${v.trim()}\n` : ''
  return `Você é um treinador de musculação. Monte um treino novo para mim, para usar no app Hevy.

O que eu quero:
${linha('Objetivo', p.objetivo)}${linha('Dias por semana', p.dias)}${linha('Minutos por treino', p.minutos)}${linha('Exercícios que eu gosto (use sempre que fizer sentido)', p.gosta)}${linha('Exercícios que eu NÃO gosto (nunca use)', p.nao_gosta)}${linha('Cardio', p.cardio)}${linha('Músculo para priorizar ou poupar', p.prioridade)}${linha('Lesões ou dores', p.lesoes)}${linha('Onde treino', p.local)}${linha('Divisão', divisao)}${aparelhos.length ? `- Aparelhos que a academia tem: ${aparelhos.join(', ')}\n` : ''}
Meu histórico (exercício · vezes que fiz · melhor série):
${hist.slice(0, 40).map(h => `- ${h.exercicio} · ${h.vezes}x · ${h.peso_kg} kg × ${h.reps}`).join('\n') || '- (sem histórico)'}

Séries de trabalho por músculo nas últimas 4 semanas: ${Object.entries(series4sem).map(([z, n]) => `${z} ${n}`).join(', ') || 'sem dados'}

Regras:
${divisao
    ? `- Uma rotina por letra da divisão (A, B, C...), e não uma por dia: elas giram nos dias de treino (A, B, C, A, B...). Título exatamente "Treino A · <músculos>", "Treino B · <músculos>"... Cada rotina cabe nos minutos pedidos.`
    : '- Uma rotina por dia de treino (ex.: "Treino A · Peito e tríceps"), cabendo nos minutos pedidos.'}
- Use SOMENTE exercícios da lista abaixo (já filtrada pelos aparelhos da academia), copiando o template_id exato.
- Carga sugerida (peso_kg) a partir do meu histórico: um pouco abaixo da melhor série para as repetições pedidas. Sem histórico do exercício, use null.
- Cardio: "minutos" preenchido e reps/peso_kg null.
- Responda SÓ com JSON, neste formato:
{"resumo": "2 frases sobre a lógica do treino", "rotinas": [{"titulo": "Treino A · ...", "exercicios": [{"template_id": "...", "nome": "...", "series": 3, "reps": 10, "peso_kg": 40, "minutos": null, "descanso_s": 90, "nota": "dica curta ou vazio"}]}]}

Exercícios disponíveis (template_id | nome | músculo | tipo):
${catalogo.map(m => `${m.template_id} | ${m.nome} | ${m.musculo ?? '-'} | ${m.tipo ?? '-'}`).join('\n')}`
}

const num = (v: unknown, min: number, max: number) => { const n = Number(v); return v == null || v === '' || !Number.isFinite(n) ? null : Math.min(max, Math.max(min, n)) }

/** Lê a resposta da IA (objeto ou texto com JSON no meio). Descarta exercício fora do catálogo; rotina vazia some. */
export function lerPlano(entrada: unknown, catalogo: Modelo[]): Plano {
  let j = entrada
  if (typeof j === 'string') {
    const a = j.indexOf('{'), b = j.lastIndexOf('}')
    if (a < 0 || b < a) throw new Error('Não achei o JSON na resposta.')
    j = JSON.parse(j.slice(a, b + 1))
  }
  const o = j as { resumo?: unknown; rotinas?: { titulo?: unknown; exercicios?: Record<string, unknown>[] }[] }
  const porId = new Map(catalogo.map(m => [m.template_id, m]))
  const rotinas = (Array.isArray(o?.rotinas) ? o.rotinas : []).slice(0, 7).map((r, i) => ({
    titulo: String(r?.titulo ?? `Treino ${String.fromCharCode(65 + i)}`).slice(0, 80),
    exercicios: (Array.isArray(r?.exercicios) ? r.exercicios : []).filter(e => porId.has(String(e?.template_id))).slice(0, 15).map(e => ({
      template_id: String(e.template_id), nome: porId.get(String(e.template_id))!.nome,
      series: num(e.series, 1, 10) ?? 3, reps: num(e.reps, 1, 100), peso_kg: num(e.peso_kg, 0, 500), minutos: num(e.minutos, 1, 180),
      descanso_s: num(e.descanso_s, 0, 600) ?? 90, nota: String(e.nota ?? '').slice(0, 200),
    })),
  })).filter(r => r.exercicios.length)
  if (!rotinas.length) throw new Error('A resposta não trouxe nenhum exercício do catálogo do Hevy.')
  return { resumo: String(o.resumo ?? '').slice(0, 600), rotinas }
}

/** Uma rotina do plano no formato do POST /v1/routines do Hevy. O tipo do exercício decide quais campos vão. */
export function rotinaHevy(r: Plano['rotinas'][number], tipos: Map<string, string | null>, folder_id: number | null) {
  return {
    routine: {
      title: r.titulo, folder_id, notes: 'Montado no Nucleus',
      exercises: r.exercicios.map(e => {
        const tipo = tipos.get(e.template_id) ?? 'weight_reps'
        const tempo = tipo === 'duration' || tipo === 'distance_duration'
        const peso = tipo === 'weight_reps' || tipo === 'weighted_bodyweight' || tipo === 'assisted_bodyweight'
        return {
          exercise_template_id: e.template_id, superset_id: null, rest_seconds: e.descanso_s, notes: e.nota,
          sets: Array.from({ length: e.series }, () => ({
            type: 'normal', weight_kg: peso ? e.peso_kg : null, reps: tempo ? null : e.reps,
            distance_meters: null, duration_seconds: tempo ? Math.round((e.minutos ?? 10) * 60) : null, custom_metric: null,
          })),
        }
      }),
    },
  }
}
