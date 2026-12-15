'use server'
// Saúde e treino, ideias escolhidas: água do dia (F34), explicar execução (IA19) e plano de corrida (IA23).
import { geminiJSON } from '@/lib/gemini'
import { hojeSP } from '@/lib/linguagem'
import { ok, texto, tentar, usuario } from '@/lib/mundo-banco'

export const META_AGUA_ML = 2500

export async function lerAgua(): Promise<{ erro?: string; ml?: number; semana?: { dia: string; ml: number }[] }> {
  try {
    const { supabase } = await usuario()
    const hoje = hojeSP().data
    const d = new Date(`${hoje}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 6)
    const linhas = ok<{ dia: string; ml: number }[]>(await supabase.from('agua').select('dia, ml').gte('dia', d.toISOString().slice(0, 10)).order('dia'))
    return { ml: linhas.find(l => l.dia === hoje)?.ml ?? 0, semana: linhas }
  } catch (e) { return { erro: (e as Error).message } }
}

/** Soma (ou tira, com negativo) água de hoje. O banco guarda o total do dia. */
export async function somarAgua(delta: number) {
  return tentar<{ ml: number }>(async () => {
    const { supabase, userId } = await usuario()
    const d = Math.round(Number(delta))
    if (!Number.isFinite(d) || Math.abs(d) > 2000) throw new Error('Quantidade inválida.')
    const dia = hojeSP().data
    const atual = ok<{ ml: number } | null>(await supabase.from('agua').select('ml').eq('dia', dia).maybeSingle())?.ml ?? 0
    const ml = Math.max(0, Math.min(10000, atual + d))
    ok(await supabase.from('agua').upsert({ user_id: userId, dia, ml }, { onConflict: 'user_id,dia' }))
    return { ml }
  })
}

/** IA19: como executar um exercício, em passos curtos. Só o nome do exercício vai ao Gemini. */
export async function explicarExecucao(exercicio: string): Promise<{ erro?: string; passos?: string[]; erros?: string[]; dica?: string }> {
  try {
    await usuario()
    const n = texto(exercicio, 100)
    if (!n) throw new Error('Qual exercício?')
    const r = await geminiJSON<{ passos?: string[]; erros?: string[]; dica?: string }>([{ text: `Explique em português do Brasil como executar o exercício "${n}" com segurança.
Responda só JSON {"passos":["até 6 passos curtos"],"erros":["até 3 erros comuns"],"dica":"uma frase"}.` }])
    if (!r.passos?.length) throw new Error('Sem explicação agora.')
    return { passos: r.passos.slice(0, 6).map(x => String(x).slice(0, 200)), erros: (r.erros ?? []).slice(0, 3).map(x => String(x).slice(0, 200)), dica: r.dica ? String(r.dica).slice(0, 200) : undefined }
  } catch (e) { return { erro: (e as Error).message } }
}

export type PlanoCorrida = { semanas: { semana: number; treinos: string[] }[]; aviso?: string }

/** IA23: plano de corrida até uma meta. Sem dados de saúde, só nível, meta, semanas e dias por semana. */
export async function planoDeCorrida(f: { meta: string; nivel: string; semanas: number; dias: number }): Promise<{ erro?: string; plano?: PlanoCorrida }> {
  try {
    await usuario()
    const semanas = Math.min(16, Math.max(4, Math.round(Number(f.semanas) || 8))), dias = Math.min(5, Math.max(2, Math.round(Number(f.dias) || 3)))
    const meta = texto(f.meta, 40) ?? '5 km', nivel = ['Nunca corri', 'Corro um pouco', 'Corro regularmente'].includes(f.nivel) ? f.nivel : 'Nunca corri'
    const r = await geminiJSON<PlanoCorrida>([{ text: `Monte um plano de corrida para chegar a "${meta}" em ${semanas} semanas, ${dias} treinos por semana, para quem "${nivel}".
Progressão gradual, com caminhada intercalada no começo e uma semana mais leve a cada 4. Cada treino é uma frase curta (ex.: "5 × (2 min corrida + 2 min caminhada)").
Responda só JSON {"semanas":[{"semana":1,"treinos":["..."]}],"aviso":"uma frase de cuidado"}.` }], 45000)
    const lista = (r.semanas ?? []).filter(s => Array.isArray(s?.treinos)).slice(0, 16).map((s, i) => ({ semana: i + 1, treinos: s.treinos.slice(0, 6).map(x => String(x).slice(0, 160)) }))
    if (!lista.length) throw new Error('A IA não montou o plano. Tente de novo.')
    return { plano: { semanas: lista, aviso: r.aviso ? String(r.aviso).slice(0, 200) : undefined } }
  } catch (e) { return { erro: (e as Error).message } }
}
