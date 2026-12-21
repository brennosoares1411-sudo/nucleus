import { hojeSP } from '@/lib/linguagem'
import { lerInicio } from './dados'
import { TelaInicio } from './tela-inicio'

export default async function PaginaEstudio({ searchParams }: { searchParams: Promise<{ novo?: string; escrever?: string; gravar?: string; fita?: string }> }) {
  const [d, q] = await Promise.all([lerInicio(), searchParams])
  return <TelaInicio {...d} hoje={hojeSP().data} gravar={q.gravar === '1'} escrever={q.novo === '1' || q.escrever === '1'} fita={q.fita ?? null} />
}
