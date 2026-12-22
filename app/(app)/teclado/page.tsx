import { lerLista } from './dados'
import { TelaInicio } from './tela-inicio'

// a IA (acordes na letra) pode levar perto de um minuto
export const maxDuration = 60

export default async function PaginaTeclado({ searchParams }: { searchParams: Promise<{ nova?: string; link?: string }> }) {
  const [d, q] = await Promise.all([lerLista(), searchParams])
  return <TelaInicio {...d} nova={q.nova === '1'} link={q.link ?? null} />
}
