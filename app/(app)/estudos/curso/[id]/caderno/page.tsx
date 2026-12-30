import { notFound } from 'next/navigation'
import { lerAnotacoes, lerCurso } from '../../../dados'
import { TelaCadernoDoCurso } from './tela'

export default async function PaginaCadernoDoCurso({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [c, a] = await Promise.all([lerCurso(id), lerAnotacoes(id)])
  if (!c) notFound()
  return <TelaCadernoDoCurso c={c} a={a} />
}
