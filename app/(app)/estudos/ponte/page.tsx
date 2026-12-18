import { hojeSP } from '@/lib/linguagem'
import { supabaseServidor } from '@/lib/supabase/server'
import { lerCanais, lerPonte, lerSequencia } from '../dados'
import { TelaPonte } from './tela'

export default async function PaginaPonte() {
  const supabase = await supabaseServidor()
  const [p, canais, seq, cursos] = await Promise.all([lerPonte(), lerCanais(), lerSequencia(hojeSP().data), supabase.from('estudos_cursos').select('id, titulo, origem').order('criado_em')])
  const todos = (cursos.data ?? []) as { id: string; titulo: string; origem: string | null }[]
  return <TelaPonte {...p} canais={canais} sequencia={seq} cursos={todos} />
}
