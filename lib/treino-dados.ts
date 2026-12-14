// Leitura do Treino para a tela (servidor). Tudo vem do espelho do Hevy no banco; nada é escrito no Hevy.
import type { SupabaseClient } from '@supabase/supabase-js'
import { evolucao, recordes, segunda, seriesPorZona, somar, volume, type Recorde, type Serie, type Zona } from '@/lib/treino'
import { hojeSP } from '@/lib/linguagem'

export type TreinoResumo = { id: string; titulo: string; dia: string; hora: number; min: number | null; series: number; volume: number; exercicios: string[] }
export type Semana = { inicio: string; zonas: Record<Zona, number>; series: number; volume: number; treinos: number }
export type ExInfo = { nome: string; musculo: string | null; recorde: Recorde; evolucao: { semana: string; peso_kg: number }[]; ultimas: { data: string; peso_kg: number; reps: number }[]; vezes: number; sessao: { data: string; series: { peso_kg: number | null; reps: number | null }[] } | null }
export type DadosTreino = { semanas: Semana[]; treinos: TreinoResumo[]; exercicios: ExInfo[]; ultimaSync: string | null; tem: boolean }

type LinhaSerie = { treino_id: string; template_id: string | null; exercicio: string; ordem: number; tipo: string; peso_kg: number | null; reps: number | null }

async function todas<T>(f: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const saida: T[] = []
  for (let de = 0; de < 30000; de += 1000) {
    const { data, error } = await f(de, de + 999)
    if (error) throw new Error(error.message)
    saida.push(...(data ?? []))
    if ((data?.length ?? 0) < 1000) break
  }
  return saida
}

export async function carregarTreino(supabase: SupabaseClient, hoje: string, semanasN = 12): Promise<DadosTreino> {
  const [tr, pref] = await Promise.all([
    todas<{ id: string; titulo: string; inicio: string; fim: string | null }>((de, ate) => supabase.from('treinos').select('id, titulo, inicio, fim').order('inicio', { ascending: false }).range(de, ate)),
    supabase.from('preferencias').select('hevy_sync').maybeSingle(),
  ])
  if (!tr.length) return { semanas: [], treinos: [], exercicios: [], ultimaSync: (pref.data?.hevy_sync as string | null) ?? null, tem: false }
  const [ss, modelos] = await Promise.all([
    todas<LinhaSerie>((de, ate) => supabase.from('series_treino').select('treino_id, template_id, exercicio, ordem, tipo, peso_kg, reps').order('id').range(de, ate)),
    supabase.from('hevy_exercicios').select('template_id, musculo, secundarios'),
  ])
  const mod = new Map((modelos.data ?? []).map(m => [m.template_id as string, m as { musculo: string | null; secundarios: string[] }]))
  const dia = new Map(tr.map(t => [t.id, hojeSP(new Date(t.inicio)).data]))
  const comoSerie = (s: LinhaSerie): Serie & { data: string } => ({ exercicio: s.exercicio, musculo: mod.get(s.template_id ?? '')?.musculo, secundarios: mod.get(s.template_id ?? '')?.secundarios, tipo: s.tipo, peso_kg: s.peso_kg == null ? null : Number(s.peso_kg), reps: s.reps, data: dia.get(s.treino_id)! })
  const lista = ss.filter(s => dia.has(s.treino_id)).map(comoSerie)
  const porTreino = new Map<string, LinhaSerie[]>()
  for (const s of ss) (porTreino.get(s.treino_id) ?? porTreino.set(s.treino_id, []).get(s.treino_id)!).push(s)

  const treinos: TreinoResumo[] = tr.map(t => {
    const linhas = (porTreino.get(t.id) ?? []).map(comoSerie), sp = hojeSP(new Date(t.inicio))
    return { id: t.id, titulo: t.titulo, dia: sp.data, hora: sp.minuto, min: t.fim ? Math.max(1, Math.round((Date.parse(t.fim) - Date.parse(t.inicio)) / 60000)) : null,
      series: linhas.filter(s => s.tipo !== 'warmup').length, volume: volume(linhas), exercicios: [...new Set((porTreino.get(t.id) ?? []).sort((a, b) => a.ordem - b.ordem).map(s => s.exercicio))] }
  })
  const fim = segunda(hoje)
  const semanas: Semana[] = Array.from({ length: semanasN }, (_, i) => {
    const inicio = somar(fim, -7 * (semanasN - 1 - i)), fimS = somar(inicio, 6)
    const daSemana = lista.filter(s => s.data >= inicio && s.data <= fimS)
    return { inicio, zonas: seriesPorZona(daSemana), series: daSemana.filter(s => s.tipo !== 'warmup').length, volume: volume(daSemana), treinos: treinos.filter(t => t.dia >= inicio && t.dia <= fimS).length }
  })
  const recs = recordes(lista)
  const exercicios: ExInfo[] = recs.map(r => {
    const dele = lista.filter(s => s.exercicio === r.exercicio && s.tipo !== 'warmup' && s.peso_kg && s.reps)
    const melhorDoDia = new Map<string, { peso_kg: number; reps: number }>()
    for (const s of dele) { const a = melhorDoDia.get(s.data); if (!a || s.peso_kg! > a.peso_kg) melhorDoDia.set(s.data, { peso_kg: s.peso_kg!, reps: s.reps! }) }
    const tid = ss.find(s => s.exercicio === r.exercicio)?.template_id
    const ultDia = dele.reduce((m, s) => s.data > m ? s.data : m, '')
    const sessao = ultDia ? { data: ultDia, series: dele.filter(s => s.data === ultDia).map(s => ({ peso_kg: s.peso_kg, reps: s.reps })) } : null
    return { nome: r.exercicio, musculo: tid ? mod.get(tid)?.musculo ?? null : null, recorde: r, evolucao: evolucao(lista, r.exercicio).slice(-24),
      ultimas: [...melhorDoDia].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 5).map(([data, v]) => ({ data, ...v })), vezes: new Set(dele.map(s => s.data)).size, sessao }
  }).sort((a, b) => b.vezes - a.vezes)
  return { semanas, treinos, exercicios, ultimaSync: (pref.data?.hevy_sync as string | null) ?? null, tem: true }
}
