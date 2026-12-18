'use client'
// Estudos · o resto do bloco Hoje (E6): blocos planejados e "Para estudar" (links guardados pelo Atalho ou pelo +).
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarClock, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { tituloBloco } from '@/lib/estudos-hoje'
import { apagarBloco, apagarParaEstudar, encaixar, guardarLink, planejarBloco } from './acoes-hoje'
import type { BlocoPlanejado, ParaEstudar } from './dados'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const diaTxt = (d: string, hoje: string) => d === hoje ? 'Hoje' : `${Number(d.slice(8, 10))} ${MESES[Number(d.slice(5, 7)) - 1]}`
const site = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }

type Props = { hoje: string; planos: boolean; cursos: { id: string; titulo: string }[]; blocos: BlocoPlanejado[]; paraEstudar: ParaEstudar[]; guardar: string | null }

export function HojeEstudos({ hoje, planos, cursos, blocos, paraEstudar, guardar }: Props) {
  const { rodar, ocupado } = useRodar()
  const router = useRouter()
  const [planejando, setPlanejando] = useState(false)
  const [b, setB] = useState({ curso_id: cursos[0]?.id ?? '', data: hoje, hora: '', minutos: 30 })
  const [link, setLink] = useState(guardar ?? '')
  const [nome, setNome] = useState('')
  const [destino, setDestino] = useState<Record<string, string>>({})
  const nomeCurso = (id: string) => cursos.find(c => c.id === id)?.titulo ?? 'Curso'

  if (!planos) return <p className="muted" style={{ marginTop: 14 }}>Para planejar blocos de estudo e guardar links, rode a migração <code>0036_estudos_hoje.sql</code> no Supabase.</p>

  return (
    <div className="es-planos">
      <section>
        <h3><CalendarClock size={17} />Planejado
          <button className="btn-t cont peq" onClick={() => setPlanejando(x => !x)} disabled={!cursos.length}><Plus size={15} />Planejar</button></h3>
        {planejando && (
          <form className="es-planos-form" onSubmit={e => { e.preventDefault(); rodar(() => planejarBloco(b), 'Bloco planejado', () => setPlanejando(false)) }}>
            <select value={b.curso_id} onChange={e => setB({ ...b, curso_id: e.target.value })} aria-label="Curso">{cursos.map(c => <option key={c.id} value={c.id}>{c.titulo}</option>)}</select>
            <input type="date" value={b.data} min={hoje} onChange={e => setB({ ...b, data: e.target.value })} aria-label="Dia" />
            <input type="time" value={b.hora} onChange={e => setB({ ...b, hora: e.target.value })} aria-label="Hora (com hora, chega um aviso)" />
            <select value={b.minutos} onChange={e => setB({ ...b, minutos: Number(e.target.value) })} aria-label="Duração">
              {[15, 30, 45, 60, 90, 120, 180].map(m => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}</select>
            <button className="btn-t peq" disabled={ocupado}>Guardar</button>
          </form>
        )}
        {blocos.length === 0 ? <p className="muted">Nada planejado. Com hora, o bloco vira aviso no celular e aparece na Agenda.</p>
          : <ul className="es-planos-lista">{blocos.map(x => (
            <li key={x.id}><b>{diaTxt(x.data, hoje)}{x.hora ? ` · ${x.hora}` : ''}</b><span>{tituloBloco(nomeCurso(x.curso_id), x.minutos)}</span>
              <button className="es-icone" aria-label="Apagar bloco" onClick={() => rodar(() => apagarBloco(x.id))}><Trash2 size={15} /></button></li>
          ))}</ul>}
      </section>

      <section>
        <h3><Plus size={17} />Para estudar</h3>
        <form className="es-planos-form" onSubmit={e => { e.preventDefault(); rodar(() => guardarLink(link, nome), 'Guardado', () => { setLink(''); setNome(''); if (guardar) router.replace('/estudos') }) }}>
          <input value={link} onChange={e => setLink(e.target.value)} placeholder="Cole um link (vídeo, artigo, PDF)" inputMode="url" style={{ flex: '2 1 220px' }} />
          <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome (opcional)" style={{ flex: '1 1 140px' }} />
          <button className="btn-t peq" disabled={!link.trim() || ocupado}>Guardar</button>
        </form>
        {paraEstudar.length === 0 ? <p className="muted">Guarde links aqui ou pelo Atalho do iPhone e depois encaixe num curso.</p>
          : <ul className="es-planos-lista">{paraEstudar.map(x => (
            <li key={x.id}>
              <a href={x.url} target="_blank" rel="noreferrer" className="lk"><ExternalLink size={14} />{x.titulo || site(x.url)}</a>
              <span className="enc">
                <select value={destino[x.id] ?? ''} onChange={e => setDestino({ ...destino, [x.id]: e.target.value })} aria-label="Encaixar no curso">
                  <option value="">Encaixar em…</option>{cursos.map(c => <option key={c.id} value={c.id}>{c.titulo}</option>)}</select>
                <button className="btn-t cont peq" disabled={!destino[x.id] || ocupado}
                  onClick={() => rodar(async () => { const r = await encaixar(x.id, destino[x.id]); if (r.aula) router.push(`/estudos/aula/${r.aula}`); return r }, 'Virou aula')}>OK</button>
                <button className="es-icone" aria-label="Apagar" onClick={() => rodar(() => apagarParaEstudar(x.id))}><Trash2 size={15} /></button>
              </span>
            </li>
          ))}</ul>}
      </section>
    </div>
  )
}
