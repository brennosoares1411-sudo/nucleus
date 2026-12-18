import { hojeSP } from '@/lib/linguagem'
import { lerIdiomas, lerSequencia } from '../dados'
import { TelaIdiomas } from './tela'

export default async function PaginaIdiomas() {
  const [d, seq] = await Promise.all([lerIdiomas(), lerSequencia(hojeSP().data)])
  return <TelaIdiomas {...d} sequencia={seq} />
}
