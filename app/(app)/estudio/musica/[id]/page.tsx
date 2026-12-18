import { notFound } from 'next/navigation'
import { lerMusica } from '../../dados'
import { TelaMusica } from './tela'

export default async function PaginaMusica({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const d = await lerMusica(id)
  if (!d) notFound()
  return <TelaMusica {...d} />
}
