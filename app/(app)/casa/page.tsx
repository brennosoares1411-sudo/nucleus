import { redirect } from 'next/navigation'
import { carregarCasa } from './carregar'
import { TelaCasa } from './tela'

// Casa: planta, rotinas e pendências. Mercado e estoque moram em /compras (endereços antigos são levados para lá).
export default async function Casa({ searchParams }: { searchParams: Promise<{ aba?: string; p?: string; tipo?: string }> }) {
  const q = await searchParams
  if (q.aba === 'mercado' || q.aba === 'estoque') redirect(`/compras?aba=${q.aba}${q.tipo ? `&tipo=${q.tipo}` : ''}`)
  return <TelaCasa key={q.p ?? ''} {...await carregarCasa(q, 'casa')} />
}
