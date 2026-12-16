// Hevy: lê o histórico e as rotinas; grava rotinas editadas no Nucleus e, no Treino com IA, cria uma pasta. A chave (HEVY_API_KEY) fica só no servidor.
import type { SupabaseClient } from '@supabase/supabase-js'
import { lerEventosHevy, lerTreinoHevy, type HevyTreino } from '@/lib/treino'
import { lerRotinaHevy, rotinaParaHevy, type ExRot, type HevyRotina } from '@/lib/treino-plano'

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

type Modelo = { id: string; title: string; type?: string; primary_muscle_group?: string; secondary_muscle_groups?: string[]; equipment?: string | null }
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
    ok(await supabase.from('hevy_exercicios').upsert(modelos.slice(i, i + 200).map(m => ({ user_id: userId, template_id: m.id, nome: m.title, tipo: m.type ?? null, musculo: m.primary_muscle_group ?? null, secundarios: m.secondary_muscle_groups ?? [], equipamento: m.equipment ?? null })), { onConflict: 'user_id,template_id' }))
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

  // 3) rotinas (poucas: relê todas e apaga as que sumiram do Hevy)
  const rotinas = await sincronizarRotinas(supabase, userId)
  await supabase.from('preferencias').update({ hevy_sync: inicio }).eq('user_id', userId)
  return { treinos: atualizar.length, apagados: apagar.length, rotinas }
}

/** Cria a pasta e as rotinas no Hevy. Devolve o id e o título de cada rotina criada (na ordem). */
export async function criarRotinasHevy(pasta: string, rotinas: object[]) {
  if (!process.env.HEVY_API_KEY) throw new Error('Falta a chave do Hevy no servidor (HEVY_API_KEY).')
  const enviar = async (caminho: string, corpo: object) => {
    const r = await fetch(`${BASE}${caminho}`, { method: 'POST', headers: { 'api-key': process.env.HEVY_API_KEY!, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(corpo), cache: 'no-store' })
    if (r.status === 401 || r.status === 403) throw new Error('O Hevy recusou a chave para criar rotinas (confira se a conta é Pro).')
    if (r.status === 429) throw new Error('O Hevy pediu para esperar (limite de rotinas); tente em 5 minutos.')
    if (!r.ok) throw new Error(`Hevy respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`)
    return r.json() as Promise<Record<string, unknown>>
  }
  const j = await enviar('/routine_folders', { routine_folder: { title: pasta } })
  const pastaId = Number((j.routine_folder as { id?: number } | undefined)?.id ?? j.id) || null
  const criadas: { id: string | null; titulo: string }[] = []
  for (const r of rotinas) {
    const corpo = (r as { routine: { title: string } }).routine
    const v = (await enviar('/routines', { routine: { ...corpo, folder_id: pastaId } })).routine as { id?: string } | { id?: string }[] | undefined
    const id = (Array.isArray(v) ? v[0]?.id : v?.id) ?? null
    criadas.push({ id: id ? String(id) : null, titulo: corpo.title })
  }
  return criadas
}

/** Espelha as rotinas do Hevy (o Hevy é a fonte da verdade). */
export async function sincronizarRotinas(supabase: SupabaseClient, userId: string) {
  const pastas = new Map<number, string>()
  for (let p = 1; p <= 10; p++) {
    const j = await pegar<{ routine_folders?: { id: number; title: string }[]; page_count?: number }>('/routine_folders', { page: String(p), pageSize: '10' })
    for (const f of j.routine_folders ?? []) pastas.set(f.id, f.title)
    if (p >= (j.page_count ?? 1)) break
  }
  const todas: HevyRotina[] = []
  for (let p = 1; p <= 30; p++) {
    const j = await pegar<{ routines?: HevyRotina[]; page_count?: number }>('/routines', { page: String(p), pageSize: '10' })
    todas.push(...(j.routines ?? []))
    if (p >= (j.page_count ?? 1)) break
  }
  const linhas = todas.map(r => ({ ...lerRotinaHevy(r, pastas), user_id: userId }))
  if (linhas.length) ok(await supabase.from('hevy_rotinas').upsert(linhas, { onConflict: 'user_id,hevy_id' }))
  const ids = new Set(linhas.map(l => l.hevy_id))
  const { data } = await supabase.from('hevy_rotinas').select('hevy_id').eq('user_id', userId)
  const sumiram = (data ?? []).map(r => r.hevy_id as string).filter(id => !ids.has(id))
  if (sumiram.length) ok(await supabase.from('hevy_rotinas').delete().eq('user_id', userId).in('hevy_id', sumiram))
  return linhas.length
}

/** Grava a rotina editada no Hevy (PUT) e atualiza o espelho com o que o Hevy devolveu. */
export async function gravarRotinaHevy(supabase: SupabaseClient, userId: string, hevyId: string, rotina: { titulo: string; exercicios: ExRot[] }) {
  if (!process.env.HEVY_API_KEY) throw new Error('Falta a chave do Hevy no servidor (HEVY_API_KEY).')
  const r = await fetch(`${BASE}/routines/${encodeURIComponent(hevyId)}`, { method: 'PUT', headers: { 'api-key': process.env.HEVY_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(rotinaParaHevy(rotina)), cache: 'no-store' })
  if (r.status === 404) throw new Error('Essa rotina não existe mais no Hevy. Sincronize de novo.')
  if (r.status === 401 || r.status === 403) throw new Error('O Hevy recusou a chave para editar rotinas (confira se a conta é Pro).')
  if (r.status === 429) throw new Error('O Hevy pediu para esperar; tente de novo em instantes.')
  if (!r.ok) throw new Error(`Hevy respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`)
  const j = await r.json() as { routine?: HevyRotina | HevyRotina[] }
  const volta = Array.isArray(j.routine) ? j.routine[0] : j.routine
  const { data: atual } = await supabase.from('hevy_rotinas').select('pasta').eq('user_id', userId).eq('hevy_id', hevyId).maybeSingle()
  const linha = volta?.id ? { ...lerRotinaHevy(volta), pasta: (atual?.pasta as string | null) ?? null } : { hevy_id: hevyId, titulo: rotina.titulo, exercicios: rotina.exercicios, atualizado_em: new Date().toISOString(), pasta: (atual?.pasta as string | null) ?? null }
  ok(await supabase.from('hevy_rotinas').upsert({ ...linha, user_id: userId }, { onConflict: 'user_id,hevy_id' }))
}

export type TreinoParaHevy = { titulo: string; inicio: string; fim: string; exercicios: { template_id: string; series: { peso_kg: number | null; reps: number | null }[] }[] }
/** Grava no Hevy o treino marcado no Nucleus (só as séries feitas). Devolve o id criado. */
export async function criarTreinoHevy(t: TreinoParaHevy) {
  if (!process.env.HEVY_API_KEY) throw new Error('Falta a chave do Hevy no servidor (HEVY_API_KEY).')
  const corpo = { workout: {
    title: t.titulo.slice(0, 100) || 'Treino', description: 'Registrado no Nucleus', start_time: t.inicio, end_time: t.fim, is_private: false,
    exercises: t.exercicios.filter(e => e.template_id && e.series.length).map(e => ({ exercise_template_id: e.template_id, superset_id: null, notes: null,
      sets: e.series.map(s => ({ type: 'normal', weight_kg: s.peso_kg, reps: s.reps, distance_meters: null, duration_seconds: null })) })),
  } }
  const r = await fetch(`${BASE}/workouts`, { method: 'POST', headers: { 'api-key': process.env.HEVY_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(corpo), cache: 'no-store' })
  if (r.status === 401 || r.status === 403) throw new Error('O Hevy recusou a chave para gravar o treino (confira se a conta é Pro).')
  if (r.status === 429) throw new Error('O Hevy pediu para esperar; tente de novo em instantes.')
  if (!r.ok) throw new Error(`Hevy respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`)
  const j = await r.json() as { workout?: { id?: string } | { id?: string }[] }
  const w = Array.isArray(j.workout) ? j.workout[0] : j.workout
  return w?.id ?? null
}
