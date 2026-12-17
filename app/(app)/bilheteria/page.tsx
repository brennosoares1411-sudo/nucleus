import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { artistasDaMusica } from '@/lib/bilheteria'
import { TelaBilheteria, type Artista, type Evento } from './tela'

export default async function PaginaBilheteria({ searchParams }: { searchParams: Promise<{ e?: string; ingresso?: string; aba?: string; novo?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const hoje = hojeSP().data
  const [eventos, artistas, lugares, pessoas, albuns] = await Promise.all([
    supabase.from('bilheteria').select('*').order('data', { ascending: true, nullsFirst: false }),
    supabase.from('bilheteria_artistas').select('id, nome, shows, lido_em').order('nome'),
    supabase.from('lugares').select('id, nome, lat, lng, endereco').order('nome'),
    supabase.from('pessoas').select('id, nome').order('nome'),
    supabase.from('albuns').select('artista'),
  ])
  const props = { hoje, lugares: lugares.data ?? [], pessoas: pessoas.data ?? [], abrir: q.e ?? null, ingresso: Boolean(q.ingresso), novo: Boolean(q.novo),
    abaInicial: (q.aba === 'mural' || q.aba === 'turnes' ? q.aba : 'bilheteria') as 'bilheteria' | 'mural' | 'turnes',
    setlistFm: Boolean(process.env.SETLISTFM_API_KEY), bandsintown: Boolean(process.env.BANDSINTOWN_APP_ID),
    daMusica: artistasDaMusica(((albuns.data ?? []) as { artista: string }[]).map(a => a.artista)) }
  if (eventos.error) return <TelaBilheteria pronto={false} eventos={[]} artistas={[]} {...props} />
  return <TelaBilheteria pronto eventos={((eventos.data ?? []) as Evento[]).map(e => ({ ...e, preco: e.preco == null ? null : Number(e.preco), hora: e.hora?.slice(0, 5) ?? null }))} artistas={(artistas.data ?? []) as Artista[]} {...props} />
}
