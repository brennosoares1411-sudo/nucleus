import { supabaseServidor } from '@/lib/supabase/server'
import { TelaImportar } from './tela'

export default async function PaginaImportar() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.from('estudio_musicas').select('id, titulo').order('titulo').limit(1000)
  return <TelaImportar musicas={(data ?? []) as { id: string; titulo: string }[]} />
}
