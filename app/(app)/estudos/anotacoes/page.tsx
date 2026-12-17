import { hojeSP } from '@/lib/linguagem'
import { lerAnotacoes, lerInicio } from '../dados'
import { TelaAnotacoes } from './tela'

export default async function PaginaAnotacoes() {
  const [a, inicio] = await Promise.all([lerAnotacoes(), lerInicio(hojeSP().data)])
  return <TelaAnotacoes {...a} sequencia={inicio.sequencia} todos={inicio.cursos.map(c => ({ id: c.id, titulo: c.titulo }))} />
}
