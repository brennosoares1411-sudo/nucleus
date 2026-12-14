import { redirect } from 'next/navigation'

// A Agenda virou a tela inicial; o endereço antigo continua valendo (avisos e links guardados).
export default async function AgendaAntiga({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const p = new URLSearchParams(await searchParams)
  if (p.get('v') === 'lista') p.set('v', 'prog')
  redirect(p.size ? `/?${p}` : '/')
}
