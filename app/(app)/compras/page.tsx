import { carregarCasa } from '../casa/carregar'
import { TelaCasa } from '../casa/tela'

// Compras: lista de mercado (abre sem internet) e estoque da geladeira, do armário e da limpeza.
export default async function Compras({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  return <TelaCasa {...await carregarCasa(await searchParams, 'compras')} />
}
