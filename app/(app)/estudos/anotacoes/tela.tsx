'use client'
// Estudos · Anotações: as notas no minuto e as palavras de todos os cursos. Cada uma leva de volta à aula, no minuto.
import { useState } from 'react'
import Link from 'next/link'
import { Play, Sparkles } from 'lucide-react'
import { relogio } from '@/lib/estudos'
import type { Anotacoes } from '../dados'
import { TopoEstudos, estiloH } from '../comum'

const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function TelaAnotacoes({ pronto, cursos, aulas, notas, palavras, sequencia, todos }: Anotacoes & { sequencia: number; todos: { id: string; titulo: string }[] }) {
  const [aba, setAba] = useState<'notas' | 'palavras'>('notas')
  const [curso, setCurso] = useState('')
  const [q, setQ] = useState('')
  const aula = new Map(aulas.map(a => [a.id, a]))
  const busca = sem(q.trim())
  const passa = (cid: string, ...txt: (string | null)[]) => (!curso || cid === curso) && (!busca || txt.some(t => t && sem(t).includes(busca)))
  const ns = notas.filter(n => passa(n.curso_id, n.texto, aula.get(n.aula_id)?.titulo ?? null))
  const ps = palavras.filter(p => passa(p.curso_id, p.palavra, p.significado, p.frase))
  const lista = aba === 'notas' ? ns : ps
  const porCurso = cursos.map(c => ({ c, itens: lista.filter(x => x.curso_id === c.id) })).filter(g => g.itens.length)
  const link = (aulaId: string | null, s: number | null, antes = 0) => aulaId ? `/estudos/aula/${aulaId}${s != null ? `?t=${Math.max(0, s - antes)}` : ''}` : null

  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="anotacoes" sequencia={sequencia} cursos={todos} />
      <div className="es-heroi"><div className="w" style={{ paddingTop: 44 }}>
        <h1>Anotações</h1>
        <p className="es-desc" style={{ color: "#cfd5d9", margin: "10px 0 0" }}>Notas no minuto do vídeo e palavras guardadas, de todos os cursos. Toque para voltar ao lugar.</p>
        <div className="es-abas" role="group" aria-label="O que ver">
          <button aria-pressed={aba === 'notas'} onClick={() => setAba('notas')}>Notas ({ns.length})</button>
          <button aria-pressed={aba === 'palavras'} onClick={() => setAba('palavras')}>Palavras ({ps.length})</button>
        </div>
      </div></div>
      <div className="w" style={{ paddingTop: 24 }}>
        {!pronto ? <p className="muted">Falta rodar a migração 0032_estudos_notas.sql no Supabase.</p> : <>
          <div className="es-filtros">
            <input type="search" placeholder="Buscar nas anotações" value={q} onChange={e => setQ(e.target.value)} />
            <select value={curso} onChange={e => setCurso(e.target.value)}><option value="">Todos os cursos</option>{cursos.map(c => <option key={c.id} value={c.id}>{c.titulo}</option>)}</select>
          </div>
          {porCurso.length === 0 && <p className="muted">{notas.length + palavras.length === 0 ? 'Nada anotado ainda. Na aula, aperte N (ou o lápis) para anotar no minuto do vídeo.' : 'Nada com esse filtro.'}</p>}
          {porCurso.map(({ c }) => (
            <section key={c.id} className="es-anot" style={estiloH(c.matiz)}>
              <h2><i />{c.titulo}</h2>
              {aba === 'notas'
                ? ns.filter(n => n.curso_id === c.id).map(n => (
                  <Link key={n.id} href={link(n.aula_id, n.segundo)!} className="es-nota es-nota-l">
                    {n.segundo != null ? <span className="es-chip"><Play size={11} fill="currentColor" />{relogio(n.segundo)}</span> : <span className="es-chip vazio">aula</span>}
                    <div className="es-nota-tx"><small>{aula.get(n.aula_id)?.titulo ?? 'Aula'}</small>{n.da_ia && <span className="es-selo-ia"><Sparkles size={11} />Gemini</span>}{n.texto}</div>
                  </Link>))
                : ps.filter(p => p.curso_id === c.id).map(p => {
                  const h = link(p.aula_id, p.segundo, 4)
                  const corpo = <><div><b>{p.palavra}</b>{p.frase && <small>“{p.frase}”</small>}</div><span className="muted">{p.significado ?? ''}</span>
                    <span className="acoes">{p.segundo != null && <span className="es-chip"><Play size={11} fill="currentColor" />{relogio(p.segundo)}</span>}</span></>
                  return h ? <Link key={p.id} href={h} className="es-palavra es-nota-l">{corpo}</Link> : <div key={p.id} className="es-palavra">{corpo}</div>
                })}
            </section>
          ))}
        </>}
      </div>
    </main>
  )
}
