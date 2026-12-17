import { notFound } from 'next/navigation'
import { hojeSP } from '@/lib/linguagem'
import { lerCurso, lerInicio } from '../../dados'
import { TelaCurso } from './tela'

export default async function PaginaCurso({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [c, inicio] = await Promise.all([lerCurso(id), lerInicio(hojeSP().data)])
  if (!c) notFound()
  return <TelaCurso {...c} sequencia={inicio.sequencia} />
}
