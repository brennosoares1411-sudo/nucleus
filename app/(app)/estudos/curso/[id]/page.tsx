import { notFound } from 'next/navigation'
import { lerCurso, lerLadoDoCurso } from '../../dados'
import { TelaCurso } from './tela'

export default async function PaginaCurso({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ editar?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams])
  const [c, lado] = await Promise.all([lerCurso(id), lerLadoDoCurso(id)])
  if (!c) notFound()
  return <TelaCurso key={q.editar ?? ''} {...c} lado={lado} editando={q.editar != null} />
}
