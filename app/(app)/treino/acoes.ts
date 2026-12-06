'use server'
// Treino: só lê do Hevy (a chave fica no servidor). Nada é escrito no Hevy.
import { sincronizarHevy, temHevy } from '@/lib/hevy'
import { tentar, ok, usuario } from '@/lib/mundo-banco'

export async function sincronizar() {
  return tentar<{ treinos: number; apagados: number }>(async () => {
    const { supabase, userId } = await usuario()
    if (!temHevy()) throw new Error('Falta a chave do Hevy no servidor (HEVY_API_KEY). Veja TESTES.md, "Antes de testar".')
    return sincronizarHevy(supabase, userId)
  })
}

export type SerieDoTreino = { exercicio: string; ordem: number; serie: number; tipo: string; peso_kg: number | null; reps: number | null; dist_m: number | null; seg: number | null }
export async function detalheDoTreino(id: string) {
  return tentar<{ series: SerieDoTreino[] }>(async () => {
    const { supabase } = await usuario()
    const s = ok<SerieDoTreino[]>(await supabase.from('series_treino').select('exercicio, ordem, serie, tipo, peso_kg, reps, dist_m, seg').eq('treino_id', id).order('ordem').order('serie'))
    return { series: s.map(x => ({ ...x, peso_kg: x.peso_kg == null ? null : Number(x.peso_kg), dist_m: x.dist_m == null ? null : Number(x.dist_m) })) }
  })
}
