import { hojeSP } from '@/lib/linguagem'
import { lerInicio, lerPlanos } from './dados'
import { TelaInicio } from './tela-inicio'

export default async function PaginaEstudos({ searchParams }: { searchParams: Promise<{ novo?: string; guardar?: string }> }) {
  const q = await searchParams
  const hoje = hojeSP().data
  const [d, p] = await Promise.all([lerInicio(hoje), lerPlanos(hoje)])
  return <TelaInicio {...d} {...p} hoje={hoje} novo={Boolean(q.novo)} guardar={q.guardar ?? null} temChave={Boolean(process.env.YOUTUBE_API_KEY)} />
}
