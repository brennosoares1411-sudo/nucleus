import { notFound } from 'next/navigation'
import { cursoDaAula, lerCurso } from '../../dados'
import { TelaAula } from './tela'

export default async function PaginaAula({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cursoId = await cursoDaAula(id)
  const c = cursoId ? await lerCurso(cursoId) : null
  if (!c || !c.aulas.some(a => a.id === id)) notFound()
  return <TelaAula key={id} {...c} aulaId={id} />
}
