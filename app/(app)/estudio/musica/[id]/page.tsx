import { notFound } from 'next/navigation'
import { lerMusica } from '../../dados'
import { TelaMusica } from './tela'

export default async function PaginaMusica({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ gravar?: string; audio?: string; parte?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams])
  const d = await lerMusica(id)
  if (!d) notFound()
  return <TelaMusica key={id} d={d} gravarJa={q.gravar === '1'} audioInicial={q.audio ?? null} primeira={q.parte === '1'} />
}
