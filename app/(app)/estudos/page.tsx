import { lerHoje, lerInicio, lerTreinos } from './dados'
import { TelaInicio } from './tela-inicio'

// ?novo abre "Novo curso"; ?guardar=<link> oferece guardar o link como aula.
export default async function PaginaEstudos({ searchParams }: { searchParams: Promise<{ novo?: string; guardar?: string }> }) {
  const q = await searchParams
  const [d, treinos, hoje] = await Promise.all([lerInicio(), lerTreinos(), lerHoje()])
  return <TelaInicio {...d} treinos={treinos} hoje={hoje} novo={Boolean(q.novo)} guardar={q.guardar ?? null} />
}
