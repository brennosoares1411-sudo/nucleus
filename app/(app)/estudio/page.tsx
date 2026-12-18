import { hojeSP } from '@/lib/linguagem'
import { lerMesa } from './dados'
import { TelaMesa } from './tela-mesa'

export default async function PaginaEstudio({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const [d, q] = await Promise.all([lerMesa(), searchParams])
  return <TelaMesa {...d} hoje={hojeSP().data} novo={q.novo === '1'} />
}
