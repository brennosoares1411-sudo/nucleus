import { notFound } from 'next/navigation'
import { lerCurso, lerLadoDoCurso, lerSimulados } from '../../../dados'
import { TelaSimulados } from './tela'

export const maxDuration = 60 // o Gemini escrevendo questões pode levar quase um minuto

export default async function PaginaSimulados({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ s?: string }> }) {
  const { id } = await params
  const { s } = await searchParams
  const [d, c, lado] = await Promise.all([lerSimulados(id), lerCurso(id), lerLadoDoCurso(id)])
  if (!d || !c) notFound()
  return <TelaSimulados key={s ?? 'lista'} {...d} completo={c} caderno={lado.caderno} aberto={s ?? null} />
}
