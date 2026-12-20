import { hojeSP } from '@/lib/linguagem'
import { lerMesa, lerSoltas } from './dados'
import { TelaMesa } from './tela-mesa'

export default async function PaginaEstudio({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const [d, soltas, q] = await Promise.all([lerMesa(), lerSoltas(), searchParams])
  return <TelaMesa {...d} soltas={soltas} hoje={hojeSP().data} novo={q.novo === '1'} />
}
