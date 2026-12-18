import { notFound } from 'next/navigation'
import { hojeSP } from '@/lib/linguagem'
import { lerSequencia, lerSimulados } from '../../../dados'
import { TelaSimulados } from './tela'

export const maxDuration = 60 // o Gemini escrevendo questões pode levar quase um minuto

export default async function PaginaSimulados({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ s?: string }> }) {
  const { id } = await params
  const { s } = await searchParams
  const [d, seq] = await Promise.all([lerSimulados(id), lerSequencia(hojeSP().data)])
  if (!d) notFound()
  return <TelaSimulados key={s ?? 'lista'} {...d} sequencia={seq} aberto={s ?? null} />
}
