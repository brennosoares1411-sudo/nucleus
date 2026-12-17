import { hojeSP } from '@/lib/linguagem'
import { lerInicio } from '../dados'
import { TelaImportar } from './tela'

export const maxDuration = 60

export default async function PaginaImportar() {
  const d = await lerInicio(hojeSP().data)
  return <TelaImportar sequencia={d.sequencia} cursos={d.cursos.map(c => ({ id: c.id, titulo: c.titulo }))} />
}
