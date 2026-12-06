import { Suspense } from 'react'
import { TelaDiario } from './tela'

// Os dados vêm do aparelho (lib/loja.ts): a página não consulta o banco no servidor, para abrir sem internet.
export default function Diario() {
  return <Suspense><TelaDiario /></Suspense>
}
