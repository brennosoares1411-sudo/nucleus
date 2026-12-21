import { redirect } from 'next/navigation'
import { musicaDaFita } from '../dados'

// Endereço antigo das Fitas (busca, agenda, links salvos): cada gravação agora mora na música dela.
export default async function PaginaFitas({ searchParams }: { searchParams: Promise<{ musica?: string; fita?: string }> }) {
  const q = await searchParams
  if (q.fita) { const m = await musicaDaFita(q.fita); redirect(m ? `/estudio/musica/${m}?audio=${q.fita}` : `/estudio?fita=${q.fita}`) }
  redirect(q.musica ? `/estudio/musica/${q.musica}?audio=1` : '/estudio')
}
