import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { TelaLugares, type Lugar, type Visita } from './tela'

export default async function Lugares({ searchParams }: { searchParams: Promise<{ l?: string; novo?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const [lugares, visitas, pessoas] = await Promise.all([
    supabase.from('lugares').select('id, nome, tipo, endereco, bairro, lat, lng, preco, indicou, indicou_id, link, notas').order('nome'),
    supabase.from('visitas').select('id, lugar_id, data, pessoas, comida, nota, texto, foto').order('data', { ascending: false }),
    supabase.from('pessoas').select('id, nome, apelido').order('nome'),
  ])
  return <TelaLugares key={`${q.l ?? ''}${q.novo ?? ''}`} hoje={hojeSP().data} abrir={q.l ?? null} novo={Boolean(q.novo)}
    lugares={(lugares.data ?? []) as Lugar[]} visitas={(visitas.data ?? []) as Visita[]} pessoas={pessoas.data ?? []} />
}
