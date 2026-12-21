import { redirect } from 'next/navigation'

// Endereço antigo (menu "+", atalhos): gravar agora abre por cima do início ou da música.
export default async function PaginaGravar({ searchParams }: { searchParams: Promise<{ escrever?: string; musica?: string }> }) {
  const q = await searchParams
  redirect(q.musica ? `/estudio/musica/${q.musica}${q.escrever === '1' ? '' : '?gravar=1'}` : q.escrever === '1' ? '/estudio?escrever=1' : '/estudio?gravar=1')
}
