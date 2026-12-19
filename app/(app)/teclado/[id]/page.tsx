import { notFound } from 'next/navigation'
import { lerMusicaTeclado } from '../dados'
import { TelaTocar } from './tela'

export default async function PaginaTocar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ trecho?: string; gravar?: string; semletra?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams])
  const m = await lerMusicaTeclado(id)
  if (!m) notFound()
  return <TelaTocar m={m} trecho={q.trecho} gravar={q.gravar === '1'} semLetra={q.semletra === '1'} />
}
