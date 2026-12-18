'use client'
// Estudos · Linha do tempo (E8): horas por semana, marcos, cursos concluídos, conquistas e os certificados.
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { Award, FileText, Flag, Trophy, Trash2, Upload } from 'lucide-react'
import { useRodar } from '../../mundo-comum'
import { horasTxt } from '@/lib/estudos'
import { concluidoEm, conquistas, horasPorSemana, marcos, nomeCertificado, sequenciaMaxima, type Feita } from '@/lib/estudos-tempo'
import { TopoEstudos, estiloH } from '../comum'
import { apagarCertificado, fimCertificado, prepararCertificado } from '../acoes-tempo'

type Props = {
  hoje: string; sequencia: number; cursos: { id: string; titulo: string; matiz: number }[]
  aulas: { curso_id: string; concluida_em: string | null; segundos: number }[]
  numeros: { notas: number; palavras: number; grifos: number; simulados: number }
  certificados: { caminho: string; url: string | null }[]
}
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const dm = (d: string) => `${Number(d.slice(8, 10))} ${MESES[Number(d.slice(5, 7)) - 1]}`
const dma = (d: string) => `${dm(d)} ${d.slice(0, 4)}`

export function TelaTempo(p: Props) {
  const { rodar, avisar } = useRodar()
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const feitas: Feita[] = useMemo(() => p.aulas.filter(a => a.concluida_em).map(a => ({ concluida_em: a.concluida_em!, segundos: a.segundos, curso_id: a.curso_id })), [p.aulas])
  const semanas = horasPorSemana(feitas, p.hoje, 12)
  const maxSem = Math.max(1, ...semanas.map(s => s.segundos))
  const concluidos = p.cursos.map(c => ({ ...c, em: concluidoEm(p.aulas.filter(a => a.curso_id === c.id)) })).filter((c): c is typeof c & { em: string } => Boolean(c.em))
  const lista = marcos(feitas, concluidos)
  const total = feitas.reduce((t, f) => t + f.segundos, 0)
  const cq = conquistas({ aulas: feitas.length, segundos: total, sequenciaMax: sequenciaMaxima(feitas.map(f => f.concluida_em)), cursos: concluidos.length, ...p.numeros })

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
      <TopoEstudos atual="tempo" sequencia={p.sequencia} />
      <div className="es-heroi"><div className="w" style={{ paddingTop: 44, paddingBottom: 32 }}>
        <h1>Linha do tempo</h1>
        <p className="es-desc" style={{ color: '#cfd5d9', margin: '10px 0 0' }}>{horasTxt(total)} em {feitas.length.toLocaleString('pt-BR')} aulas · {concluidos.length} {concluidos.length === 1 ? 'curso concluído' : 'cursos concluídos'}</p>
      </div></div>
      <div className="w es-tempo">
        <section>
          <h2 className="es-h2">Horas por semana</h2>
          <div className="es-semanas" role="img" aria-label="Horas de aula concluídas por semana, nas últimas 12 semanas">
            {semanas.map(s => (
              <div key={s.semana} title={`Semana de ${dm(s.semana)}: ${horasTxt(s.segundos)} em ${s.aulas} aulas`}>
                <span className="v">{s.segundos ? horasTxt(s.segundos) : ''}</span>
                <span className="b"><i style={{ height: `${Math.round(s.segundos / maxSem * 100)}%` }} /></span>
                <span className="d">{dm(s.semana)}</span>
              </div>))}
          </div>
          <p className="muted">Conta a duração das aulas concluídas na semana (de segunda a domingo).</p>
        </section>

        <section>
          <h2 className="es-h2">Conquistas</h2>
          <div className="es-conq">{cq.map(c => (
            <div key={c.id} className={c.feita ? 'feita' : ''}><Trophy size={20} /><b>{c.nome}</b><span>{c.texto}</span>{c.falta && <small>faltam {c.falta}</small>}</div>))}</div>
        </section>

        <section>
          <h2 className="es-h2">Cursos concluídos</h2>
          {concluidos.length === 0 ? <p className="muted">Nenhum ainda. O curso entra aqui quando todas as aulas estão concluídas.</p>
            : <div className="es-grade">{concluidos.sort((a, b) => b.em.localeCompare(a.em)).map(c => (
              <Link key={c.id} href={`/estudos/curso/${c.id}`} className="es-curso" style={estiloH(c.matiz)}>
                <span className="img"><Award size={30} /></span><b>{c.titulo}</b><span className="meta">Concluído em {dma(c.em.slice(0, 10))}</span></Link>))}</div>}
        </section>

        <section>
          <h2 className="es-h2">Certificados
            <label className={`btn-t cont peq${enviando ? ' ocupado' : ''}`}><Upload size={15} />{enviando ? 'Enviando…' : 'Guardar certificado (PDF)'}
              <input type="file" accept="application/pdf,.pdf" hidden disabled={enviando} onChange={e => { enviar(e.target.files?.[0]); e.target.value = '' }} /></label></h2>
          {p.certificados.length === 0 ? <p className="muted">Guarde aqui os PDFs dos certificados. Ficam no seu espaço privado do Nucleus.</p>
            : <ul className="es-planos-lista">{p.certificados.map(c => (
              <li key={c.caminho}><FileText size={16} />{c.url ? <a href={c.url} target="_blank" rel="noreferrer" style={{ flex: 1 }}>{nomeCertificado(c.caminho)}</a> : <span>{nomeCertificado(c.caminho)}</span>}
                <button className="es-icone" aria-label="Apagar certificado" onClick={() => confirm('Apagar este certificado?') && rodar(() => apagarCertificado(c.caminho), 'Apagado', () => router.refresh())}><Trash2 size={15} /></button></li>))}</ul>}
        </section>

        <section>
          <h2 className="es-h2">Marcos</h2>
          {lista.length === 0 ? <p className="muted">Os marcos aparecem quando você conclui aulas.</p>
            : <ol className="es-marcos">{lista.map((m, i) => <li key={i}><Flag size={15} /><span className="d">{dma(m.data)}</span><span>{m.texto}</span></li>)}</ol>}
        </section>
      </div>
    </main>
  )
}
