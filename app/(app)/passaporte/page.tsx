import { supabaseServidor } from '@/lib/supabase/server'
import { TelaPassaporte } from './tela'
import type { Carimbo } from '@/lib/passaporte'

export default async function PaginaPassaporte({ searchParams }: { searchParams: Promise<{ p?: string; aba?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const [carimbos, livros] = await Promise.all([
    supabase.from('passaporte_carimbos').select('id, pais, origem, ref_id, titulo, auto, ignorado, criado_em').order('criado_em'),
    supabase.from('livros').select('id, titulo, autor').in('estado', ['lido', 'lendo']).order('titulo'),
  ])
  const aba = q.aba === 'mapa' || q.aba === 'desafios' ? q.aba : 'passaporte'
  return <TelaPassaporte pronto={!carimbos.error} carimbos={(carimbos.data ?? []) as Carimbo[]} livros={livros.data ?? []} abrir={q.p ?? null} abaInicial={aba} />
}
