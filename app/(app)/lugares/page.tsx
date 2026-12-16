import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { TelaLugares, type Lugar, type Visita } from './tela'
import { juntarCategorias, type Categoria } from './categorias'

export default async function Lugares({ searchParams }: { searchParams: Promise<{ l?: string; novo?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const [lugares, visitas, pessoas, categorias] = await Promise.all([
    // '*' para funcionar antes e depois da migração 0023 (pessoa_id).
    supabase.from('lugares').select('*').order('nome'),
    supabase.from('visitas').select('id, lugar_id, data, pessoas, comida, nota, texto, foto').order('data', { ascending: false }),
    supabase.from('pessoas').select('id, nome, apelido').order('nome'),
    supabase.from('lugar_categorias').select('id, nome, icone, cor').order('nome'),
  ])
  const ls = (lugares.data ?? []) as Lugar[]
  const doBanco = (categorias.error ? [] : categorias.data ?? []) as Categoria[]
  return <TelaLugares key={`${q.l ?? ''}${q.novo ?? ''}`} hoje={hojeSP().data} abrir={q.l ?? null} novo={Boolean(q.novo)}
    lugares={ls} visitas={(visitas.data ?? []) as Visita[]} pessoas={pessoas.data ?? []} categorias={doBanco} cats={juntarCategorias(doBanco, ls.map(l => l.tipo))} />
}
