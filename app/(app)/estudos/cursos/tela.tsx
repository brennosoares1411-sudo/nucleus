'use client'
// Estudos · Cursos: a grade com filtros. Progresso é a outra aba.
import { useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import type { CursoResumo } from '../dados'
import { Barra, Cabeca, Capa, NovoCurso, TopoEstudos } from '../comum'

export const abasDeCursos = (atual: 'cursos' | 'progresso') => [{ nome: 'Meus cursos', ir: '/estudos/cursos', atual: atual === 'cursos' }, { nome: 'Progresso', ir: '/estudos/tempo', atual: atual === 'progresso' }]
const pronto = (c: CursoResumo) => c.total > 0 && c.feitas === c.total

export function CartaoCurso({ c }: { c: CursoResumo }) {
  return <Link href={`/estudos/curso/${c.id}`} className="es-cc"><Capa src={c.capa} /><span className="es-ct">
    <b>{c.titulo}</b><span className="es-m">{c.proxima ? c.proxima.titulo : pronto(c) ? 'Concluído' : 'Nenhuma aula ainda'}</span>
    {c.total > 0 && <><Barra pct={c.pct} /><small>{c.feitas ? `${c.feitas.toLocaleString('pt-BR')} de ${c.total.toLocaleString('pt-BR')} aulas` : `${c.total.toLocaleString('pt-BR')} ${c.total === 1 ? 'aula' : 'aulas'}`}</small></>}</span></Link>
}

const FILTROS: [string, string, (c: CursoResumo) => boolean][] = [
  ['andando', 'Em andamento', c => c.feitas > 0 && !pronto(c)], ['todos', 'Todos', () => true], ['videoaulas', 'Videoaulas', c => c.tipo === 'videoaulas'],
  ['idioma', 'Idiomas', c => c.tipo === 'idioma'], ['livro', 'Livros', c => c.tipo === 'livro'], ['prontos', 'Concluídos', pronto],
]

export function TelaCursos({ pronto: ligado, erro, cursos }: { pronto: boolean; erro: string | null; cursos: CursoResumo[] }) {
  const [novo, setNovo] = useState(false)
  const filtros = FILTROS.filter(([k, , f]) => k === 'todos' || cursos.some(f))
  const [filtro, setFiltro] = useState(filtros[0][0])
  const ativo = filtros.find(([k]) => k === filtro) ?? filtros.find(([k]) => k === 'todos')!
  const botao = <button className="btn-t" onClick={() => setNovo(true)}><Plus size={18} />Novo curso</button>
  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="cursos" />
      <Cabeca titulo="Cursos" abas={abasDeCursos('cursos')}>{botao}</Cabeca>
      {!ligado || erro ? <p className="es-solto">{ligado ? erro : 'Rode a migração 0031_estudos.sql no Supabase para o Estudos funcionar.'}</p>
        : cursos.length === 0 ? <div className="es-vazio es-solto"><b>Nenhum curso ainda</b>Monte o primeiro com uma playlist do YouTube, um canal do Telegram, o app Trilhas ou à mão.</div>
          : <section className="es-1a">
            {filtros.length > 1 && <div className="es-chips" role="group" aria-label="Mostrar">{filtros.map(([k, n]) => <button key={k} aria-pressed={ativo[0] === k} onClick={() => setFiltro(k)}>{n}</button>)}</div>}
            <div className="es-grade">{cursos.filter(ativo[2]).map(c => <CartaoCurso key={c.id} c={c} />)}</div></section>}
      {novo && <NovoCurso fechar={() => setNovo(false)} />}
    </main>
  )
}
