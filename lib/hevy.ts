// Hevy: só leitura. A chave (HEVY_API_KEY) fica só no servidor; este arquivo só faz GET.
import type { SupabaseClient } from '@supabase/supabase-js'
import { lerEventosHevy, lerTreinoHevy, type HevyTreino } from '@/lib/treino'

const BASE = 'https://api.hevyapp.com/v1'
export const temHevy = () => Boolean(process.env.HEVY_API_KEY)

async function pegar<T>(caminho: string, params: Record<string, string> = {}): Promise<T> {
  if (!process.env.HEVY_API_KEY) throw new Error('Falta a chave do Hevy no servidor (HEVY_API_KEY). Veja TESTES.md, "Antes de testar".')
  const r = await fetch(`${BASE}${caminho}?${new URLSearchParams(params)}`, { headers: { 'api-key': process.env.HEVY_API_KEY, Accept: 'application/json' }, cache: 'no-store' })
  if (r.status === 401 || r.status === 403) throw new Error('O Hevy recusou a chave (confira se está certa e se a conta é Pro).')
  if (r.status === 429) throw new Error('O Hevy pediu para esperar; tente de novo em instantes.')
  if (!r.ok) throw new Error(`Hevy respondeu ${r.status}.`)
  return r.json() as Promise<T>
}
const ok = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => { if (r.error) throw new Error(r.error.message); return r.data as T }

type Modelo = { id: string; title: string; type?: string; primary_muscle_group?: string; secondary_muscle_groups?: string[] }
const PAGINAS_MAX = 100 // 1000 treinos por rodada; o resto vem na seguinte

/** Espelha o Hevy no banco (exercícios, treinos e séries). Primeira vez: tudo; depois: só o que mudou (eventos). Idempotente. */
export async function sincronizarHevy(supabase: SupabaseClient, userId: string) {
  const inicio = new Date().toISOString()
  const { data: pref } = await supabase.from('preferencias').select('hevy_sync').eq('user_id', userId).maybeSingle()
  const desde = (pref?.hevy_sync as string | null) ?? null

  // 1) exercícios (nome e músculos): pouca coisa, vale reler sempre
  const modelos: Modelo[] = []
  for (let p = 1; p <= 20; p++) {
    const j = await pegar<{ exercise_templates?: Modelo[]; page_count?: number }>('/exercise_templates', { page: String(p), pageSize: '100' })
    modelos.push(...(j.exercise_templates ?? []))
    if (p >= (j.page_count ?? 1)) break
  }
  for (let i = 0; i < modelos.length; i += 200) {
    ok(await supabase.from('hevy_exercicios').upsert(modelos.slice(i, i + 200).map(m => ({ user_id: userId, template_id: m.id, nome: m.title, tipo: m.type ?? null, musculo: m.primary_muscle_group ?? null, secundarios: m.secondary_muscle_groups ?? [] })), { onConflict: 'user_id,template_id' }))
  }

  // 2) treinos novos ou alterados, e os apagados
  let atualizar: HevyTreino[] = [], apagar: string[] = []
  if (!desde) {
    for (let p = 1; p <= PAGINAS_MAX; p++) {
      const j = await pegar<{ workouts?: HevyTreino[]; page_count?: number }>('/workouts', { page: String(p), pageSize: '10' })
      atualizar.push(...(j.workouts ?? []))
      if (p >= (j.page_count ?? 1)) break
    }
  } else {
    const eventos: { type: string; workout?: HevyTreino; id?: string }[] = []
    for (let p = 1; p <= PAGINAS_MAX; p++) {
      const j = await pegar<{ events?: typeof eventos; page_count?: number }>('/workouts/events', { since: desde, page: String(p), pageSize: '10' })
      eventos.push(...(j.events ?? []))
      if (p >= (j.page_count ?? 1)) break
    }
    ;({ atualizar, apagar } = lerEventosHevy(eventos))
  }
  for (const w of atualizar) {
    const { treino, series } = lerTreinoHevy(w)
    const id = ok<{ id: string }>(await supabase.from('treinos').upsert({ ...treino, user_id: userId }, { onConflict: 'user_id,hevy_id' }).select('id').single()).id
    ok(await supabase.from('series_treino').delete().eq('treino_id', id))
    for (let i = 0; i < series.length; i += 500) ok(await supabase.from('series_treino').insert(series.slice(i, i + 500).map(s => ({ ...s, user_id: userId, treino_id: id }))))
  }
  if (apagar.length) ok(await supabase.from('treinos').delete().eq('user_id', userId).in('hevy_id', apagar))
  await supabase.from('preferencias').update({ hevy_sync: inicio }).eq('user_id', userId)
  return { treinos: atualizar.length, apagados: apagar.length }
}
