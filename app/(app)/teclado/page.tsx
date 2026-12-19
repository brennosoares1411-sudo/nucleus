import { hojeSP } from '@/lib/linguagem'
import { lerLista } from './dados'
import { TelaCaderno } from './tela-caderno'

// a IA (acordes na letra, melodia de vídeo) pode levar perto de um minuto
export const maxDuration = 60

export default async function PaginaTeclado({ searchParams }: { searchParams: Promise<{ nova?: string }> }) {
  const [d, q] = await Promise.all([lerLista(), searchParams])
  return <TelaCaderno {...d} hoje={hojeSP().data} nova={q.nova === '1'} />
}
