'use client'
// Estudos · Progresso (aba de Cursos): os certificados, os números, as horas por semana e cada curso.
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { Award, Trash2, Upload } from 'lucide-react'
import { dm, dma, useRodar } from '../../mundo-comum'
import { horasTxt } from '@/lib/estudos'
import { concluidoEm, horasPorSemana, nomeCertificado, type Feita } from '@/lib/estudos-tempo'
import { Barra, Cabeca, Capa, TopoEstudos } from '../comum'
import { abasDeCursos } from '../cursos/tela'
import { apagarCertificado, fimCertificado, prepararCertificado } from '../acoes-tempo'

type Props = {
  hoje: string; cursos: { id: string; titulo: string; capa: string }[]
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

  const conta = (n: number, um: string, varios: string) => [n.toLocaleString('pt-BR'), n === 1 ? um : varios] as const
  const porCurso = p.cursos.map(c => {
    const as = p.aulas.filter(a => a.curso_id === c.id), ok = as.filter(a => a.concluida_em)
    return { ...c, total: as.length, feitas: ok.length, segundos: ok.reduce((t, a) => t + a.segundos, 0), em: concluidoEm(as) }
  }).filter(c => c.feitas > 0).sort((a, b) => b.segundos - a.segundos)
  const numeros = [conta(feitas.length, 'aula concluída', 'aulas concluídas'), [horasTxt(feitas.reduce((t, a) => t + a.segundos, 0)), 'de aula'] as const, conta(porCurso.filter(c => c.em).length, 'curso concluído', 'cursos concluídos')]

  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="cursos" />
      <Cabeca titulo="Cursos" abas={abasDeCursos('progresso')} />
      <section>
        <div className="es-cab"><h2>Certificados</h2>
          <label className={`btn-t cont${enviando ? ' ocupado' : ''}`}><Upload size={17} />{enviando ? 'Enviando…' : 'Guardar certificado'}
            <input type="file" accept="application/pdf,.pdf" hidden disabled={enviando} onChange={e => { void enviar(e.target.files?.[0]); e.target.value = '' }} /></label></div>
        {p.certificados.length === 0 ? <p className="es-vazio">Guarde aqui os certificados em PDF. Só você vê.</p>
          : <ul className="es-cert">{p.certificados.map(c => {
            const nome = nomeCertificado(c.caminho)
            return <li key={c.caminho}><div><Award size={34} strokeWidth={1.4} aria-hidden />{c.url ? <a href={c.url} target="_blank" rel="noreferrer">{nome}</a> : <b>{nome}</b>}<small>Abrir o PDF</small></div>
              <button className="es-icone" aria-label={`Apagar o certificado ${nome}`} onClick={() => confirm('Apagar este certificado?') && rodar(() => apagarCertificado(c.caminho), 'Apagado', () => router.refresh())}><Trash2 size={17} /></button></li>
          })}</ul>}
      </section>
      <section className="es-nums">{numeros.map(([n, t]) => <p key={t}><b>{n}</b><span>{t}</span></p>)}</section>
      <section>
        <h2 className="es-h2">Horas de aula por semana</h2>
        <div className="es-sem" role="img" aria-label={`Horas de aula concluídas por semana, nas últimas 12 semanas. Nesta: ${horasTxt(semanas.at(-1)?.segundos ?? 0)}.`}>
          {semanas.map(s => <div key={s.semana} title={`Semana de ${dm(s.semana)}: ${horasTxt(s.segundos)} em ${s.aulas} ${s.aulas === 1 ? 'aula' : 'aulas'}`}>
            <b>{s.segundos ? horasTxt(s.segundos) : ''}</b><i style={{ height: Math.max(3, Math.round(s.segundos / maxSem * 140)) }} /><span className="d">{dm(s.semana)}</span></div>)}
        </div>
      </section>
      <section>
        <h2 className="es-h2">Por curso</h2>
        {porCurso.length === 0 ? <p className="es-vazio">O curso entra aqui quando você conclui a primeira aula dele.</p>
          : <div className="es-pcs">{porCurso.map(c => <Link key={c.id} href={`/estudos/curso/${c.id}`}><Capa src={c.capa} /><span className="n"><b>{c.titulo}</b><small>{c.em ? `Concluído em ${dma(c.em.slice(0, 10))}` : `${c.feitas.toLocaleString('pt-BR')} de ${c.total.toLocaleString('pt-BR')} aulas`}</small></span><Barra pct={c.feitas / c.total * 100} /><span className="h">{horasTxt(c.segundos)}</span></Link>)}</div>}
      </section>
    </main>
  )
}
