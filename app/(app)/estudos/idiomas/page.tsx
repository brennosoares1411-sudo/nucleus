import { lerIdiomas } from '../dados'
import { TelaIdiomas } from './tela'

// ?i= escolhe o idioma da rodada.
export default async function PaginaIdiomas({ searchParams }: { searchParams: Promise<{ i?: string }> }) {
  const [d, q] = await Promise.all([lerIdiomas(), searchParams])
  return <TelaIdiomas {...d} pedido={q.i ?? null} />
}
