'use client'
// Estudos · o caderno: notas, palavras e grifos numa lista só, com filtro. Cada item leva de volta ao lugar da aula.
import { useState } from 'react'
import Link from 'next/link'
import { Highlighter, Languages, NotebookText, Play, Search } from 'lucide-react'
import { relogio } from '@/lib/estudos'
import type { Anotacoes } from '../dados'
import { Cabeca } from '../comum'

const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
type Tipo = 'tudo' | 'nota' | 'grifo' | 'palavra'
type Item = { id: string; tipo: Exclude<Tipo, 'tudo'>; curso: string; ir: string | null; onde: string; aula: string | null; quando: string; procura: string; corpo: React.ReactNode }
const POR_VEZ = 60
const ICONE = { nota: NotebookText, grifo: Highlighter, palavra: Languages }

export function Caderno({ pronto, cursos, aulas, notas, palavras, grifos, unico }: Anotacoes & { unico?: boolean }) {
  const [tipo, setTipo] = useState<Tipo>('tudo')
  const [curso, setCurso] = useState('')
  const [q, setQ] = useState('')
  const [abertos, setAbertos] = useState<Record<string, number>>({})
  if (!pronto) return <p className="es-vazio es-solto">Falta rodar a migração 0032_estudos_notas.sql no Supabase.</p>
  const nome = new Map(aulas.map(a => [a.id, a.titulo]))
  const itens: Item[] = [
    ...notas.map(n => ({ id: n.id, tipo: 'nota' as const, curso: n.curso_id, quando: n.criado_em, onde: n.segundo != null ? relogio(n.segundo) : 'aula', aula: nome.get(n.aula_id) ?? null,
      ir: `/estudos/aula/${n.aula_id}${n.segundo != null ? `?t=${n.segundo}` : ''}`, procura: n.texto, corpo: <>{n.texto}{n.da_ia && <small>Feita com o Gemini</small>}</> })),
    ...grifos.map(g => ({ id: g.id, tipo: 'grifo' as const, curso: g.curso_id, quando: g.criado_em, onde: `p. ${g.pagina}`, aula: nome.get(g.aula_id) ?? null,
      ir: `/estudos/aula/${g.aula_id}?pdf=${g.fonte_id}&p=${g.pagina}`, procura: `${g.texto} ${g.comentario}`, corpo: <><mark className={`g-${g.cor}`}>{g.texto || 'Área da página'}</mark>{g.comentario && <small>{g.comentario}</small>}</> })),
    ...palavras.map(p => ({ id: p.id, tipo: 'palavra' as const, curso: p.curso_id, quando: p.criado_em, onde: p.segundo != null ? relogio(p.segundo) : 'palavra', aula: p.aula_id ? nome.get(p.aula_id) ?? null : null,
      ir: p.aula_id ? `/estudos/aula/${p.aula_id}${p.segundo != null ? `?t=${Math.max(0, p.segundo - 4)}` : ''}` : null, procura: `${p.palavra} ${p.significado ?? ''} ${p.frase ?? ''}`, corpo: <><b>{p.palavra}</b>{p.significado && `, ${p.significado}`}{p.frase && <small>{p.frase}</small>}</> })),
  ]
  const busca = sem(q.trim())
  const vistos = itens.filter(i => (tipo === 'tudo' || i.tipo === tipo) && (!curso || i.curso === curso) && (!busca || sem(`${i.procura} ${i.aula ?? ''}`).includes(busca))).sort((a, b) => b.quando.localeCompare(a.quando))
  const treina = cursos.some(c => c.idioma) && palavras.some(p => cursos.find(c => c.id === p.curso_id)?.idioma)
  const linha = (i: Item) => {
    const I = ICONE[i.tipo]
    const dentro = <><I size={20} /><div className="es-tx">{i.corpo}{i.aula && <small>{i.aula}</small>}</div><span className="q">{i.onde}</span></>
    return i.ir ? <Link key={i.id} href={i.ir} className="es-it">{dentro}</Link> : <div key={i.id} className="es-it">{dentro}</div>
  }
  const lista = (id: string, l: Item[]) => { const n = abertos[id] ?? POR_VEZ; return <>{l.slice(0, n).map(linha)}{l.length > n && <button className="btn-t cont peq" onClick={() => setAbertos({ ...abertos, [id]: n + 200 })}>Mostrar mais ({l.length - n})</button>}</> }
  const campo = <label className="es-lup"><Search size={19} aria-hidden /><input type="search" placeholder={unico ? 'Buscar neste caderno' : 'Buscar no caderno'} aria-label="Buscar no caderno" value={q} onChange={e => setQ(e.target.value)} /></label>
  const comItens = cursos.filter(c => itens.some(i => i.curso === c.id))
  const conteudo = <div>
    <div className="es-filtros">
      <div className="es-chips" role="group" aria-label="O que ver">{([['tudo', 'Tudo'], ['nota', 'Notas'], ['grifo', 'Grifos'], ['palavra', 'Palavras']] as const).map(([k, n]) => <button key={k} aria-pressed={tipo === k} onClick={() => setTipo(k)}>{n}</button>)}</div>
      {tipo === 'palavra' && treina && <Link className="btn-t" href="/estudos/idiomas"><Play size={17} fill="currentColor" />Treinar palavras</Link>}
      {unico && campo}
    </div>
    {vistos.length === 0 ? <p className="es-vazio">{itens.length ? 'Nada encontrado no caderno.' : 'Nada guardado ainda. O que você anotar nas aulas aparece aqui.'}</p>
      : unico ? lista('', vistos)
        : comItens.map(c => ({ c, l: vistos.filter(i => i.curso === c.id) })).filter(x => x.l.length).map(({ c, l }) => <section key={c.id}><h2 className="es-gc"><Link href={`/estudos/curso/${c.id}`}>{c.titulo}</Link></h2>{lista(c.id, l)}</section>)}
  </div>
  if (unico) return <section className="es-1a es-estreito">{conteudo}</section>

  return <>
    <Cabeca titulo="Caderno">{campo}</Cabeca>
    <section className="es-cdn">
      <div className="es-flt" role="group" aria-label="Curso">{[{ id: '', titulo: 'Todos os cursos' }, ...comItens].map(c => <button key={c.id} aria-pressed={curso === c.id} onClick={() => setCurso(c.id)}><span>{c.titulo}</span><small>{(c.id ? itens.filter(i => i.curso === c.id) : itens).length}</small></button>)}</div>
      {conteudo}
    </section>
  </>
}
