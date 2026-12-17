import { notFound } from 'next/navigation'
import { hojeSP } from '@/lib/linguagem'
import { lerCurso, lerSequencia } from '../../dados'
import { TelaCurso } from './tela'

export default async function PaginaCurso({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [c, sequencia] = await Promise.all([lerCurso(id), lerSequencia(hojeSP().data)])
  if (!c) notFound()
  return <TelaCurso {...c} sequencia={sequencia} />
}
