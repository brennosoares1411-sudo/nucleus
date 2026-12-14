// Liga os cômodos da planta à tabela comodos (rotinas e pendências apontam para ela). Usado pela página (planta inicial) e por salvarPlanta.
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Planta } from '@/lib/planta'

const ICONE: [RegExp, string][] = [[/sala/, 'sofa'], [/cozinha|lavand/, 'cooking-pot'], [/quarto/, 'bed-double'], [/banh/, 'bath'], [/varanda|quintal/, 'sun'], [/corred/, 'footprints'], [/escrit/, 'monitor']]
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Cria o cômodo que falta, renomeia o que mudou e apaga o que saiu da planta (rotinas e pendências dele ficam na "Casa toda"). */
export async function ligarComodos(supabase: SupabaseClient, p: Planta, antes?: Planta): Promise<Planta> {
  const { data, error } = await supabase.from('comodos').select('id, nome')
  if (error) throw new Error(error.message)
  const existe = new Map((data ?? []).map(c => [c.id as string, c.nome as string]))
  const salas = []
  for (const s of p.salas) {
    const caixa = { x: Math.max(0, Math.round(s.x)), y: Math.max(0, Math.round(s.y)), w: Math.max(1, Math.round(s.w)), h: Math.max(1, Math.round(s.h)) }
    if (uuid.test(s.id) && existe.has(s.id)) {
      if (existe.get(s.id) !== s.nome) { const r = await supabase.from('comodos').update({ nome: s.nome }).eq('id', s.id); if (r.error) throw new Error(r.error.message) }
      salas.push(s); continue
    }
    const nome = s.nome.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    const r = await supabase.from('comodos').insert({ nome: s.nome, ...caixa, icone: ICONE.find(([re]) => re.test(nome))?.[1] ?? 'door-open' }).select('id').single()
    if (r.error) throw new Error(r.error.message)
    salas.push({ ...s, id: r.data.id as string })
  }
  if (antes) {
    const fica = new Set(salas.map(s => s.id))
    const saiu = antes.salas.map(s => s.id).filter(id => uuid.test(id) && !fica.has(id) && existe.has(id))
    if (saiu.length) { const r = await supabase.from('comodos').delete().in('id', saiu); if (r.error) throw new Error(r.error.message) }
  }
  return { ...p, salas }
}
