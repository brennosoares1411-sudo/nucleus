import { lerInicio } from '../dados'
import { TelaCursos } from './tela'

export default async function PaginaCursos() {
  const { pronto, erro, cursos } = await lerInicio()
  return <TelaCursos pronto={pronto} erro={erro} cursos={cursos} />
}
