'use server'
// Roteiro de testes (temporário): guarda passou/falhou/pulei e a nota de cada passo.
import { ok, tentar, usuario } from '@/lib/mundo-banco'

export async function marcar(fase: number, item: number, estado: 'passou' | 'falhou' | 'pulei' | null, nota: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    if (!Number.isInteger(fase) || !Number.isInteger(item) || fase < 0 || item < 1) throw new Error('Passo inválido.')
    if (estado === null) { ok(await supabase.from('testes_progresso').delete().eq('fase', fase).eq('item', item)); return }
    ok(await supabase.from('testes_progresso').upsert({ user_id: userId, fase, item, estado, nota: nota.trim().slice(0, 2000) || null, atualizado_em: new Date().toISOString() }, { onConflict: 'user_id,fase,item' }))
  })
}
