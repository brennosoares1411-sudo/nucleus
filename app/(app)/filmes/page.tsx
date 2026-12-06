import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { temTmdb } from '@/lib/tmdb'
import { TelaFilmes, type Titulo } from './tela'

export default async function Filmes({ searchParams }: { searchParams: Promise<{ t?: string; novo?: string; aba?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const [titulos, pessoas] = await Promise.all([
    supabase.from('titulos').select('*').order('criado_em', { ascending: false }),
    supabase.from('pessoas').select('id, nome').order('nome'),
  ])
  const aba = ['cartaz', 'quero', 'parede', 'aband'].includes(q.aba ?? '') ? q.aba as 'cartaz' : 'cartaz'
  return <TelaFilmes key={`${q.t ?? ''}${q.novo ?? ''}`} hoje={hojeSP().data} abrir={q.t ?? null} novo={Boolean(q.novo)} abaInicial={aba} titulos={(titulos.data ?? []) as Titulo[]} pessoas={pessoas.data ?? []} tmdb={temTmdb()} />
}
