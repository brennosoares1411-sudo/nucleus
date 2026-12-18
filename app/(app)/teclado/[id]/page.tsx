import { notFound } from 'next/navigation'
import { lerMusicaTeclado } from '../dados'
import { TelaTocar } from './tela'

export default async function PaginaTocar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const m = await lerMusicaTeclado(id)
  if (!m) notFound()
  return <TelaTocar m={m} />
}
