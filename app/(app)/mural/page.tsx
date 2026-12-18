import { supabaseServidor } from '@/lib/supabase/server'
import { TelaMural, type ItemMural, type Parede } from './tela'

export default async function Mural({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const supabase = await supabaseServidor()
  const [q, pa, it, mu, pr] = await Promise.all([
    searchParams,
    supabase.from('mural_paredes').select('id, nome, ordem, musica_id, projeto_id').order('ordem'),
    supabase.from('mural_itens').select('id, parede_id, tipo, texto, autor, cor, url, titulo, imagem, paleta, x, y, giro, largura, z, origem').order('z').limit(2000),
    supabase.from('estudio_musicas').select('id, titulo').order('titulo'),
    supabase.from('estudio_projetos').select('id, nome').order('nome'),
  ])
  const num = (v: unknown) => Number(v) || 0
  return <TelaMural pronto={!pa.error && !it.error} paredes={(pa.data ?? []) as Parede[]}
    itens={((it.data ?? []) as ItemMural[]).map(i => ({ ...i, x: num(i.x), y: num(i.y), giro: num(i.giro), largura: num(i.largura) || 240 }))}
    musicas={(mu.data ?? []) as { id: string; titulo: string }[]} projetos={(pr.data ?? []) as { id: string; nome: string }[]} inicial={q.p ?? null} />
}
