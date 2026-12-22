import { redirect } from 'next/navigation'

// Endereço antigo (busca, agenda, atalho "g y"): o Mural agora mora dentro do Estúdio, e o de cada música, dentro dela.
export default async function PaginaMural({ searchParams }: { searchParams: Promise<{ p?: string; musica?: string }> }) {
  const q = await searchParams
  redirect(q.musica ? `/estudio/musica/${q.musica}?aba=mural` : q.p ? `/estudio?aba=mural&m=p:${q.p}` : '/estudio?aba=mural')
}
