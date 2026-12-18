import { hojeSP } from '@/lib/linguagem'
import { lerMesa } from './dados'
import { TelaMesa } from './tela-mesa'

export default async function PaginaEstudio() {
  const d = await lerMesa()
  return <TelaMesa {...d} hoje={hojeSP().data} />
}
