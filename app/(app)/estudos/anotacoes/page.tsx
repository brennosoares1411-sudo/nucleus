import { lerAnotacoes } from '../dados'
import { TelaAnotacoes } from './tela'

export default async function PaginaAnotacoes() {
  return <TelaAnotacoes {...await lerAnotacoes()} />
}
