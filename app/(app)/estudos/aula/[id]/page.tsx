import { notFound } from 'next/navigation'
import { cursoDaAula, lerCurso, lerNotasDaAula } from '../../dados'
import { TelaAula } from './tela'

export const maxDuration = 60 // resumir o vídeo com o Gemini pode levar quase um minuto

export default async function PaginaAula({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params
  const { t } = await searchParams
  const cursoId = await cursoDaAula(id)
  const [c, n] = cursoId ? await Promise.all([lerCurso(cursoId), lerNotasDaAula(id)]) : [null, null]
  if (!c || !n || !c.aulas.some(a => a.id === id)) notFound()
  const pedido = Number(t)
  return <TelaAula key={id} {...c} {...n} aulaId={id} pedido={Number.isFinite(pedido) && pedido >= 0 ? pedido : null} />
}
