import { lerFitas } from '../dados'
import { TelaFitas } from './tela-fitas'

export default async function PaginaFitas({ searchParams }: { searchParams: Promise<{ musica?: string; fita?: string }> }) {
  const [q, d] = await Promise.all([searchParams, lerFitas()])
  return <TelaFitas {...d} musicaFiltro={q.musica ?? null} selecionada={q.fita ?? null} />
}
