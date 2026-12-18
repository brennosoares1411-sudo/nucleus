'use client'
// Estudos · Anotações: as notas no minuto, as palavras e os grifos de todos os cursos. Cada um leva de volta ao lugar.
import { useState } from 'react'
import Link from 'next/link'
import { Play, Sparkles } from 'lucide-react'
import { relogio } from '@/lib/estudos'
import type { Anotacoes } from '../dados'
import { TopoEstudos, estiloH } from '../comum'

const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function TelaAnotacoes({ pronto, cursos, aulas, notas, palavras, grifos, sequencia, todos }: Anotacoes & { sequencia: number; todos: { id: string; titulo: string }[] }) {
  const [aba, setAba] = useState<'notas' | 'palavras' | 'grifos'>('notas')
  const [curso, setCurso] = useState('')
  const [q, setQ] = useState('')
  const aula = new Map(aulas.map(a => [a.id, a]))
  const busca = sem(q.trim())
  const passa = (cid: string, ...txt: (string | null)[]) => (!curso || cid === curso) && (!busca || txt.some(t => t && sem(t).includes(busca)))
  const ns = notas.filter(n => passa(n.curso_id, n.texto, aula.get(n.aula_id)?.titulo ?? null))
  const ps = palavras.filter(p => passa(p.curso_id, p.palavra, p.significado, p.frase))
  const gs = grifos.filter(g => passa(g.curso_id, g.texto, g.comentario, aula.get(g.aula_id)?.titulo ?? null))
  const lista = aba === 'notas' ? ns : aba === 'palavras' ? ps : gs
  const porCurso = cursos.map(c => ({ c, itens: lista.filter(x => x.curso_id === c.id) })).filter(g => g.itens.length)
  const link = (aulaId: string | null, s: number | null, antes = 0) => aulaId ? `/estudos/aula/${aulaId}${s != null ? `?t=${Math.max(0, s - antes)}` : ''}` : null

  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="anotacoes" sequencia={sequencia} cursos={todos} />
      <div className="es-heroi"><div className="w" style={{ paddingTop: 44 }}>
        <h1>Anotações</h1>
        <p className="es-desc" style={{ color: "#cfd5d9", margin: "10px 0 0" }}>Notas no minuto do vídeo, palavras guardadas e grifos nos PDFs, de todos os cursos. Toque para voltar ao lugar.</p>
        <div className="es-abas" role="group" aria-label="O que ver">
          <button aria-pressed={aba === 'notas'} onClick={() => setAba('notas')}>Notas ({ns.length})</button>
          <button aria-pressed={aba === 'palavras'} onClick={() => setAba('palavras')}>Palavras ({ps.length})</button>
          <button aria-pressed={aba === 'grifos'} onClick={() => setAba('grifos')}>Grifos ({gs.length})</button>
        </div>
      </div></div>
      <div className="w" style={{ paddingTop: 24 }}>
        {!pronto ? <p className="muted">Falta rodar a migração 0032_estudos_notas.sql no Supabase.</p> : <>
          <div className="es-filtros">
            <input type="search" placeholder="Buscar nas anotações" value={q} onChange={e => setQ(e.target.value)} />
            <select value={curso} onChange={e => setCurso(e.target.value)}><option value="">Todos os cursos</option>{cursos.map(c => <option key={c.id} value={c.id}>{c.titulo}</option>)}</select>
          </div>
          {porCurso.length === 0 && <p className="muted">{notas.length + palavras.length + grifos.length === 0 ? 'Nada anotado ainda. Na aula, aperte N (ou o lápis) para anotar no minuto do vídeo.' : 'Nada com esse filtro.'}</p>}
          {porCurso.map(({ c }) => (
            <section key={c.id} className="es-anot" style={estiloH(c.matiz)}>
              <h2><i />{c.titulo}</h2>
              {aba === 'notas'
                ? ns.filter(n => n.curso_id === c.id).map(n => (
                  <Link key={n.id} href={link(n.aula_id, n.segundo)!} className="es-nota es-nota-l">
                    {n.segundo != null ? <span className="es-chip"><Play size={11} fill="currentColor" />{relogio(n.segundo)}</span> : <span className="es-chip vazio">aula</span>}
                    <div className="es-nota-tx"><small>{aula.get(n.aula_id)?.titulo ?? 'Aula'}</small>{n.da_ia && <span className="es-selo-ia"><Sparkles size={11} />Gemini</span>}{n.texto}</div>
                  </Link>))
                : aba === 'grifos' ? gs.filter(g => g.curso_id === c.id).map(g => (
                  <Link key={g.id} href={`/estudos/aula/${g.aula_id}?pdf=${g.fonte_id}&p=${g.pagina}`} className={`es-grifo es-nota-l g-${g.cor}`}>
                    <span className="es-chip">p. {g.pagina}</span>
                    <div className="es-nota-tx"><small style={{ marginTop: 0, marginBottom: 2 }}>{aula.get(g.aula_id)?.titulo ?? 'Aula'}</small>{g.texto ? `“${g.texto}”` : <i className="muted">Área da página</i>}{g.comentario && <small>{g.comentario}</small>}</div>
                    <span />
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
