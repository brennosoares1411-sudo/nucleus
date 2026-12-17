import { hojeSP } from '@/lib/linguagem'
import { lerInicio } from './dados'
import { TelaInicio } from './tela-inicio'

export default async function PaginaEstudos({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const q = await searchParams
  const d = await lerInicio(hojeSP().data)
  return <TelaInicio {...d} novo={Boolean(q.novo)} temChave={Boolean(process.env.YOUTUBE_API_KEY)} />
}
