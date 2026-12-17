import { supabaseServidor } from '@/lib/supabase/server'
import { lerTudo } from '@/lib/mundo-banco'
import { TelaRadio, type Episodio, type Programa, type Recorte } from './tela'

export default async function PaginaRadio({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const programas = await supabase.from('radio_programas').select('id, tipo, titulo, autor, capa, fonte, ouvido_s, atualizado_em').order('criado_em')
  if (programas.error) return <TelaRadio pronto={false} programas={[]} episodios={[]} recortes={[]} abaInicial="dial" />
  const [episodios, recortes] = await Promise.all([
    lerTudo((de, ate) => supabase.from('radio_episodios').select('id, programa_id, titulo, audio, publicado_em, capitulo, duracao, pos, terminado, fila, ouvido_em')
      .order('publicado_em', { ascending: false, nullsFirst: false }).order('capitulo').order('id').range(de, ate)),
    supabase.from('radio_recortes').select('id, episodio_id, inicio, fim, nota, criado_em').order('criado_em', { ascending: false }),
  ])
  const aba = q.aba === 'fila' || q.aba === 'estante' || q.aba === 'recortes' || q.aba === 'ouvido' ? q.aba : 'dial'
  return <TelaRadio pronto programas={(programas.data ?? []) as Programa[]} episodios={episodios as Episodio[]} recortes={(recortes.data ?? []) as Recorte[]} abaInicial={aba} />
}
