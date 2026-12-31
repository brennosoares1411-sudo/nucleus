'use server'
// Estudos: a capa que você escolhe para um curso. O arquivo fica no bucket privado "mundo"; o caminho, em preferencias.estudos.capas.
import { caminhoDeCapa } from '@/lib/estudos-capa'
import { ok, subirFoto, tentar, usuario, uuidOuNull } from '@/lib/mundo-banco'

/** Troca a capa do curso, ou volta à automática com null. O arquivo antigo é apagado. */
export async function salvarCapa(cursoId: string, dataUrl: string | null) {
  return tentar(async () => {
    const id = uuidOuNull(cursoId)
    if (!id) throw new Error('Curso inválido.')
    const { supabase, userId } = await usuario()
    const r = await supabase.from('preferencias').select('estudos').maybeSingle()
    if (r.error) throw new Error(/estudos|does not exist|schema cache/.test(r.error.message) ? 'Falta rodar a migração 0035_estudos_canais.sql no Supabase.' : r.error.message)
    const estudos = (r.data?.estudos ?? {}) as Record<string, unknown> & { capas?: Record<string, string> }
    const { [id]: antiga, ...capas } = estudos.capas ?? {}
    if (!dataUrl && !antiga) return
    const nova = dataUrl ? await subirFoto(supabase, userId, dataUrl) : null
    if (nova) capas[id] = nova
    const g = await supabase.from('preferencias').upsert({ user_id: userId, estudos: { ...estudos, capas } }, { onConflict: 'user_id' })
    if (g.error && nova) await supabase.storage.from('mundo').remove([nova])
    ok(g)
    const velha = caminhoDeCapa(antiga)
    if (velha) await supabase.storage.from('mundo').remove([velha])
  })
}
