import type { Metadata } from 'next'
import { lerTudo, usuario } from '@/lib/mundo-banco'
import type { Resposta, Sessao } from '@/lib/detran'
import { TelaDetran } from './tela'

export const metadata: Metadata = { title: 'Simulado do Detran' }

// ?modo=prova já começa a prova (o botão do Início).
export default async function PaginaDetran({ searchParams }: { searchParams: Promise<{ modo?: string }> }) {
  const { supabase, userId } = await usuario()
  const ler = async () => {
    try {
      const [sessoes, respostas] = await Promise.all([
        lerTudo<Sessao>((de, ate) => supabase.from('detran_sessoes').select('id, modo, tema, iniciado_em, terminado_em, segundos, certas, total').order('terminado_em', { ascending: false }).order('id').range(de, ate)),
        lerTudo<Resposta>((de, ate) => supabase.from('detran_respostas').select('sessao_id, ordem, questao, marcada, certa, em').order('em').order('id').range(de, ate)),
      ])
      return { sessoes, respostas, aviso: null }
    } catch (e) {
      const m = (e as Error).message
      return { sessoes: [], respostas: [], aviso: /detran_|does not exist|schema cache/.test(m) ? 'migracao' : `O histórico não abriu: ${m}` }
    }
  }
  const [h, q] = await Promise.all([ler(), searchParams])
  return <TelaDetran {...h} usuarioId={userId} direto={q.modo === 'prova'} />
}
