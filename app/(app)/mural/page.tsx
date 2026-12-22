import { supabaseServidor } from '@/lib/supabase/server'
import { TelaMural, type ItemMural, type Parede } from './tela'

export default async function Mural({ searchParams }: { searchParams: Promise<{ p?: string; musica?: string }> }) {
  const supabase = await supabaseServidor()
  const [q, pa, it, mu, pr] = await Promise.all([
    searchParams,
    supabase.from('mural_paredes').select('id, nome, musica_id, projeto_id').order('ordem'),
    supabase.from('mural_itens').select('id, parede_id, tipo, texto, autor, cor, url, titulo, imagem, paleta, origem').order('criado_em', { ascending: false }).limit(2000),
    supabase.from('estudio_musicas').select('id, titulo').order('mexida_em', { ascending: false }),
    supabase.from('estudio_projetos').select('id, nome').order('nome'),
  ])
  return <TelaMural key={q.musica ?? q.p} pronto={!pa.error && !it.error} paredes={(pa.data ?? []) as Parede[]} itens={((it.data ?? []) as ItemMural[]).map(i => ({ ...i, paleta: i.paleta ?? [] }))}
    musicas={(mu.data ?? []).map(m => ({ id: m.id as string, nome: m.titulo as string }))} projetos={(pr.data ?? []) as { id: string; nome: string }[]} inicial={q.musica ? `m:${q.musica}` : q.p ?? null} />
}
