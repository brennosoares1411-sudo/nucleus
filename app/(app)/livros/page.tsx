import { supabaseServidor } from '@/lib/supabase/server'
import { TelaLivros, type Citacao, type Livro } from './tela'

export default async function Livros({ searchParams }: { searchParams: Promise<{ l?: string; novo?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const [livros, citacoes, pessoas] = await Promise.all([
    supabase.from('livros').select('*').order('criado_em', { ascending: false }),
    supabase.from('citacoes').select('*').order('criado_em', { ascending: false }),
    supabase.from('pessoas').select('id, nome').order('nome'),
  ])
  return <TelaLivros key={`${q.l ?? ''}${q.novo ?? ''}`} abrir={q.l ?? null} novo={Boolean(q.novo)} livros={(livros.data ?? []) as Livro[]} citacoes={(citacoes.data ?? []) as Citacao[]} pessoas={pessoas.data ?? []} />
}
