import { supabaseServidor } from '@/lib/supabase/server'
import { lerCanais, lerPonte } from '../dados'
import { TelaPonte } from './tela'

export default async function PaginaPonte() {
  const supabase = await supabaseServidor()
  const [p, canais, cursos] = await Promise.all([lerPonte(), lerCanais(), supabase.from('estudos_cursos').select('id, titulo, origem').order('criado_em')])
  const todos = (cursos.data ?? []) as { id: string; titulo: string; origem: string | null }[]
  return <TelaPonte {...p} canais={canais} cursos={todos} />
}
