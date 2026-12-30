'use client'
// Estudos · o caderno: notas, palavras e grifos numa lista só, com filtro. Cada item leva de volta ao lugar da aula.
import { useState } from 'react'
import Link from 'next/link'
import { Play } from 'lucide-react'
import { relogio } from '@/lib/estudos'
import type { Anotacoes } from '../dados'
import { estiloH, tamanhoNome } from '../comum'

const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
type Tipo = 'tudo' | 'nota' | 'grifo' | 'palavra'
type Item = { id: string; tipo: Tipo; curso: string; ir: string | null; onde: string; aula: string | null; quando: string; procura: string; corpo: React.ReactNode }
const POR_VEZ = 60

export function Caderno({ pronto, cursos, aulas, notas, palavras, grifos, unico }: Anotacoes & { unico?: boolean }) {
  const [tipo, setTipo] = useState<Tipo>('tudo')
  const [curso, setCurso] = useState('')
  const [q, setQ] = useState('')
  const [abertos, setAbertos] = useState<Record<string, number>>({})
  if (!pronto) return <p className="es-vazio">Falta rodar a migração 0032_estudos_notas.sql no Supabase.</p>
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
    const dentro = <><span className="m">{i.onde}</span><div className="es-tx">{i.corpo}{i.aula && <small>{i.aula}</small>}</div></>
    return i.ir ? <Link key={i.id} href={i.ir} className="es-nt">{dentro}</Link> : <div key={i.id} className="es-nt">{dentro}</div>
  }
  const lista = (id: string, l: Item[]) => { const n = abertos[id] ?? POR_VEZ; return <>{l.slice(0, n).map(linha)}{l.length > n && <button className="btn-t cont peq" style={{ margin: '8px 0' }} onClick={() => setAbertos({ ...abertos, [id]: n + 200 })}>Mostrar mais ({l.length - n})</button>}</> }

  return <>
    <div className="es-filtros">
      <input type="search" placeholder={unico ? 'Buscar neste caderno' : 'Buscar no caderno'} aria-label="Buscar no caderno" value={q} onChange={e => setQ(e.target.value)} />
      {!unico && <select aria-label="Curso" value={curso} onChange={e => setCurso(e.target.value)}><option value="">Todos os cursos</option>{cursos.filter(c => itens.some(i => i.curso === c.id)).map(c => <option key={c.id} value={c.id}>{c.titulo}</option>)}</select>}
      <div className="es-seg" role="group" aria-label="O que ver">{([['tudo', 'Tudo'], ['nota', 'Notas'], ['grifo', 'Grifos'], ['palavra', 'Palavras']] as const).map(([k, n]) => <button key={k} aria-pressed={tipo === k} onClick={() => setTipo(k)}>{n}</button>)}</div>
      {tipo === 'palavra' && treina && <Link className="btn-t" href="/estudos/idiomas"><Play size={17} fill="currentColor" />Treinar palavras</Link>}
    </div>
    {vistos.length === 0 ? <p className="es-vazio">{itens.length ? 'Nada encontrado no caderno.' : 'Nada guardado ainda. O que você anotar nas aulas aparece aqui.'}</p>
      : unico ? <div className="es-cad so">{lista('', vistos)}</div>
      : <div className="es-cad">{cursos.map(c => ({ c, l: vistos.filter(i => i.curso === c.id) })).filter(x => x.l.length).map(({ c, l }) => (
        <article key={c.id} className="es-bloco" style={estiloH(c.matiz)}><Link href={`/estudos/curso/${c.id}`} className="es-capa"><span className={`titulo${tamanhoNome(c.titulo)}`}>{c.titulo}</span></Link><div>{lista(c.id, l)}</div></article>))}</div>}
  </>
}
