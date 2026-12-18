import { notFound } from 'next/navigation'
import { lerAula, lerCurso, lerGrifos, lerNotasDaAula, lerPonte } from '../../dados'
import { TelaAula } from './tela'

export const maxDuration = 60 // resumir o vídeo com o Gemini pode levar quase um minuto

// ?t= abre o vídeo num minuto (nota, palavra); ?pdf=&p= abre um PDF numa página (grifo).
export default async function PaginaAula({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string; pdf?: string; p?: string }> }) {
  const { id } = await params
  const { t, pdf, p } = await searchParams
  const [aula, n, g, pt] = await Promise.all([lerAula(id), lerNotasDaAula(id), lerGrifos(id), lerPonte()])
  const c = aula ? await lerCurso(aula.curso_id) : null
  if (!aula || !c || !c.aulas.some(a => a.id === id)) notFound()
  const pedido = Number(t), pag = Number(p)
  const abrirPdf = pdf && aula.fontes.some(f => f.id === pdf) ? { fonte: pdf, pagina: Number.isInteger(pag) && pag >= 1 ? pag : null } : null
  return <TelaAula key={id} {...c} {...n} {...g} aula={aula} ponte={pt.ponte} abrirPdf={abrirPdf} pedido={t != null && Number.isFinite(pedido) && pedido >= 0 ? pedido : null} />
}
