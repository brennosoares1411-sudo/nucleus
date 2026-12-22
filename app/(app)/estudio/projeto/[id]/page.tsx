import { notFound } from 'next/navigation'
import { lerInicio } from '../../dados'
import { TelaProjeto } from './tela'

export default async function PaginaProjeto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const [{ id }, q, d] = await Promise.all([params, searchParams, lerInicio()])
  const p = d.projetos.find(x => x.id === id)
  if (!p) notFound()
  return <TelaProjeto key={id} p={p} linhas={d.linhas.filter(l => !l.solta)} projetos={d.projetos} abaInicial={q.aba === 'mural' || q.aba === 'conceito' ? q.aba : 'faixas'} />
}
