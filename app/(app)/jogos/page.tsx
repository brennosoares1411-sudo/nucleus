import { supabaseServidor } from '@/lib/supabase/server'
import { temIgdb } from '@/lib/igdb'
import { TelaJogos, type Jogo } from './tela'

export default async function Jogos({ searchParams }: { searchParams: Promise<{ j?: string; novo?: string; aba?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const [jogos, pessoas] = await Promise.all([
    supabase.from('jogos').select('*').order('criado_em', { ascending: false }),
    supabase.from('pessoas').select('id, nome').order('nome'),
  ])
  const lista = (jogos.data ?? []) as Jogo[]
  const aba = ['jogando', 'quero', 'zerei', 'aband'].includes(q.aba ?? '') ? q.aba as Jogo['estado'] : lista.some(j => j.estado === 'jogando') ? 'jogando' : 'quero'
  return <TelaJogos key={`${q.j ?? ''}${q.novo ?? ''}`} abrir={q.j ?? null} novo={Boolean(q.novo)} abaInicial={aba} jogos={lista} pessoas={pessoas.data ?? []} igdb={temIgdb()} />
}
