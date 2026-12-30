import { notFound } from 'next/navigation'
import { lerCurso } from '../../dados'
import { TelaCurso } from './tela'

export default async function PaginaCurso({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ editar?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams])
  const c = await lerCurso(id)
  if (!c) notFound()
  return <TelaCurso key={q.editar ?? ''} {...c} editando={q.editar != null} />
}
