import { Suspense } from 'react'
import { TelaNotas } from './tela'

// Os dados vêm do aparelho (lib/loja.ts): a página não consulta o banco no servidor, para abrir sem internet.
export default function Anotacoes() {
  return <Suspense><TelaNotas /></Suspense>
}
