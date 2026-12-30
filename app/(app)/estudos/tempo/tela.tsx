'use client'
// Estudos · Progresso: os certificados, as horas por semana e os cursos concluídos.
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { Trash2, Upload } from 'lucide-react'
import { dm, dma, useRodar } from '../../mundo-comum'
import { horasTxt } from '@/lib/estudos'
import { concluidoEm, horasPorSemana, nomeCertificado, type Feita } from '@/lib/estudos-tempo'
import { TopoEstudos } from '../comum'
import { CartaoCurso } from '../cursos/tela'
import { apagarCertificado, fimCertificado, prepararCertificado } from '../acoes-tempo'

type Props = {
  hoje: string; cursos: { id: string; titulo: string; matiz: number }[]
  aulas: { curso_id: string; concluida_em: string | null; segundos: number }[]
  certificados: { caminho: string; url: string | null }[]
}
export function TelaTempo(p: Props) {
  const { rodar, avisar } = useRodar()
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const feitas: Feita[] = useMemo(() => p.aulas.filter(a => a.concluida_em).map(a => ({ concluida_em: a.concluida_em!, segundos: a.segundos, curso_id: a.curso_id })), [p.aulas])
  const semanas = horasPorSemana(feitas, p.hoje, 12)
  const maxSem = Math.max(1, ...semanas.map(s => s.segundos))
  const concluidos = p.cursos.map(c => ({ ...c, em: concluidoEm(p.aulas.filter(a => a.curso_id === c.id)) })).filter((c): c is typeof c & { em: string } => Boolean(c.em))

  const enviar = async (arq: File | undefined) => {
    if (!arq) return
    if (!/\.pdf$/i.test(arq.name) && arq.type !== 'application/pdf') return avisar('Mande o certificado em PDF.')
    if (arq.size > 50 * 1024 * 1024) return avisar('Arquivo grande demais (até 50 MB).')
    setEnviando(true)
    try {
      const c = await prepararCertificado(arq.name)
      if (c.erro || !c.caminho || !c.token) throw new Error(c.erro ?? 'Não deu para enviar agora.')
      const banco = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!)
      const { error } = await banco.storage.from('estudos').uploadToSignedUrl(c.caminho, c.token, arq, { contentType: 'application/pdf' })
      if (error) throw new Error(`O envio falhou: ${error.message}`)
      await fimCertificado()
      avisar('Certificado guardado')
      router.refresh()
    } catch (e) { avisar((e as Error).message) } finally { setEnviando(false) }
  }

  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos />
      <section className="es-1a">
        <div className="es-cab"><h1 className="titulo es-h2">Certificados</h1>
          <label className={`btn-t${enviando ? ' ocupado' : ''}`}><Upload size={17} />{enviando ? 'Enviando…' : 'Guardar certificado'}
            <input type="file" accept="application/pdf,.pdf" hidden disabled={enviando} onChange={e => { void enviar(e.target.files?.[0]); e.target.value = '' }} /></label></div>
        {p.certificados.length === 0 ? <p className="es-vazio">Guarde aqui os certificados em PDF. Só você vê.</p>
          : <ul className="es-cert">{p.certificados.map(c => {
            const nome = nomeCertificado(c.caminho)
            return <li key={c.caminho}>{c.url ? <a className="titulo" href={c.url} target="_blank" rel="noreferrer">{nome}</a> : <span className="titulo">{nome}</span>}<small>Abrir o PDF</small>
              <button className="es-icone" aria-label={`Apagar o certificado ${nome}`} onClick={() => confirm('Apagar este certificado?') && rodar(() => apagarCertificado(c.caminho), 'Apagado', () => router.refresh())}><Trash2 size={17} /></button></li>
          })}</ul>}
      </section>
      <section>
        <h2 className="titulo es-h2">Horas de aula por semana</h2>
        <div className="es-sem" role="img" aria-label={`Horas de aula concluídas por semana, nas últimas 12 semanas. Nesta: ${horasTxt(semanas.at(-1)?.segundos ?? 0)}.`}>
          {semanas.map(s => <div key={s.semana} title={`Semana de ${dm(s.semana)}: ${horasTxt(s.segundos)} em ${s.aulas} ${s.aulas === 1 ? 'aula' : 'aulas'}`}>
            <b>{s.segundos ? horasTxt(s.segundos) : ''}</b><i style={{ height: Math.round(s.segundos / maxSem * 140) }} /><span className="d">{dm(s.semana)}</span></div>)}
        </div>
      </section>
      <section>
        <h2 className="titulo es-h2">Cursos concluídos</h2>
        {concluidos.length === 0 ? <p className="es-vazio">O curso entra aqui quando todas as aulas dele estão concluídas.</p>
          : <div className="es-grade">{concluidos.sort((a, b) => b.em.localeCompare(a.em)).map(c => <CartaoCurso key={c.id} c={c} rodape={<span>Concluído em {dma(c.em.slice(0, 10))}</span>} />)}</div>}
      </section>
    </main>
  )
}
