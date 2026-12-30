import { hojeSP } from '@/lib/linguagem'
import { lerLinhaDoTempo } from '../dados'
import { TelaTempo } from './tela'

export default async function PaginaTempo() {
  return <TelaTempo {...await lerLinhaDoTempo()} hoje={hojeSP().data} />
}
