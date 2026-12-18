import { lerFitas } from '../dados'
import { TelaGravar } from './tela-gravar'

export default async function PaginaGravar({ searchParams }: { searchParams: Promise<{ escrever?: string; musica?: string }> }) {
  const [q, d] = await Promise.all([searchParams, lerFitas()])
  return <TelaGravar pronto={d.pronto} musicas={d.musicas.map(m => ({ id: m.id, titulo: m.titulo }))} escrever={q.escrever === '1'} musicaId={q.musica ?? null} />
}
