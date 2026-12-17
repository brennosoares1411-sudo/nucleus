import { supabaseServidor } from '@/lib/supabase/server'
import { lerTudo } from '@/lib/mundo-banco'
import { TelaBanca, type Assunto, type Fonte, type Item } from './tela'

export default async function PaginaBanca({ searchParams }: { searchParams: Promise<{ a?: string; aba?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const assuntos = await supabase.from('banca_assuntos').select('id, nome, cor, ordem').order('ordem').order('criado_em')
  if (assuntos.error) return <TelaBanca pronto={false} assuntos={[]} fontes={[]} itens={[]} abrir={null} abaInicial="banca" />
  const [fontes, itens] = await Promise.all([
    supabase.from('banca_fontes').select('id, assunto_id, nome, site, feed, atualizado_em, erro').order('criado_em'),
    lerTudo((de, ate) => supabase.from('banca_itens').select('id, fonte_id, titulo, link, resumo, imagem, publicado_em, lido, guardado').order('publicado_em', { ascending: false }).order('id').range(de, ate)),
  ])
  const aba = q.aba === 'tudo' || q.aba === 'guardadas' || q.aba === 'fontes' ? q.aba : 'banca'
  return <TelaBanca pronto assuntos={(assuntos.data ?? []) as Assunto[]} fontes={(fontes.data ?? []) as Fonte[]} itens={itens as Item[]} abrir={q.a ?? null} abaInicial={aba} />
}
