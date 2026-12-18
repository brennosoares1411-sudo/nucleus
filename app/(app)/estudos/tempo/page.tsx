import { hojeSP } from '@/lib/linguagem'
import { lerLinhaDoTempo, lerSequencia } from '../dados'
import { TelaTempo } from './tela'

export default async function PaginaTempo() {
  const hoje = hojeSP().data
  const [d, seq] = await Promise.all([lerLinhaDoTempo(), lerSequencia(hoje)])
  return <TelaTempo {...d} hoje={hoje} sequencia={seq} />
}
