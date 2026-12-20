'use client'
// Estudos · o resto do bloco Hoje (E6): "Para estudar" (links guardados pelo Atalho ou pelo +).
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ExternalLink, Plus, Trash2 } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { apagarParaEstudar, encaixar, guardarLink } from './acoes-hoje'
import type { ParaEstudar } from './dados'

const site = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }

type Props = { planos: boolean; cursos: { id: string; titulo: string }[]; paraEstudar: ParaEstudar[]; guardar: string | null }

export function HojeEstudos({ planos, cursos, paraEstudar, guardar }: Props) {
  const { rodar, ocupado } = useRodar()
  const router = useRouter()
  const [link, setLink] = useState(guardar ?? '')
  const [nome, setNome] = useState('')
  const [destino, setDestino] = useState<Record<string, string>>({})

  if (!planos) return <p className="muted" style={{ marginTop: 14 }}>Para guardar links, rode a migração <code>0036_estudos_hoje.sql</code> no Supabase.</p>

  return (
    <div className="es-planos">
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
