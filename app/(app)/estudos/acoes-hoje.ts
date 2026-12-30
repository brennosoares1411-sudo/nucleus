'use server'
// Estudos: a tarefa ligada a uma aula (das que viraram tarefa) acompanha a aula.
import { usuario } from '@/lib/mundo-banco'
import { concluirTarefa } from '../acoes'

/** Depois de concluir (ou reabrir) a aula: a tarefa ligada acompanha. Sem a migração 0036, não faz nada. */
export async function acompanharTarefa(aulaId: string, feita: boolean) {
  try {
    const { supabase } = await usuario()
    const r = await supabase.from('estudos_aulas').select('tarefa_id').eq('id', aulaId).maybeSingle()
    const id = r.data?.tarefa_id as string | null | undefined
    if (!id) return
    const t = await supabase.from('tarefas').select('concluida_em').eq('id', id).maybeSingle()
    if (t.data && Boolean(t.data.concluida_em) !== feita) await concluirTarefa(id, feita)
  } catch { /* a aula já foi concluída; a tarefa fica como está */ }
}
