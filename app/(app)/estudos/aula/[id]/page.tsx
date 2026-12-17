import { notFound } from 'next/navigation'
import { lerAula, lerCurso, lerNotasDaAula } from '../../dados'
import { TelaAula } from './tela'

export const maxDuration = 60 // resumir o vídeo com o Gemini pode levar quase um minuto

export default async function PaginaAula({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params
  const { t } = await searchParams
  const [aula, n] = await Promise.all([lerAula(id), lerNotasDaAula(id)])
  const c = aula ? await lerCurso(aula.curso_id) : null
  if (!aula || !c || !c.aulas.some(a => a.id === id)) notFound()
  const pedido = Number(t)
  return <TelaAula key={id} {...c} {...n} aula={aula} pedido={t != null && Number.isFinite(pedido) && pedido >= 0 ? pedido : null} />
}
