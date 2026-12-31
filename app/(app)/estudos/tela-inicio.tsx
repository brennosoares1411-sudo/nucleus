'use client'
// Estudos · Início: continuar de onde parou, os outros cursos e os treinos.
import { useState } from 'react'
import Link from 'next/link'
import { CalendarClock, Play, Plus } from 'lucide-react'
import { durTxt } from '@/lib/estudos'
import type { Continuar, CursoResumo, Hoje, Treinos } from './dados'
import { Barra, Capa, GuardarLink, NovoCurso, TopoEstudos } from './comum'
import { CartaoCurso } from './cursos/tela'
import { CartoesDeTreino } from './treinar/tela'

type Props = { pronto: boolean; erro: string | null; cursos: CursoResumo[]; continuar: Continuar | null; treinos: Treinos; hoje: Hoje; novo: boolean; guardar: string | null }

export function TelaInicio(p: Props) {
  const [novo, setNovo] = useState(p.novo)
  const [guardar, setGuardar] = useState(p.guardar)
  const c = p.continuar
  // Em andamento primeiro; faltando para fechar a fileira, entram os que ainda não começaram.
  const outros = p.cursos.filter(k => k.id !== c?.curso.id && k.proxima).sort((a, b) => Number(b.feitas > 0) - Number(a.feitas > 0))
  const grade = outros.slice(0, Math.max(3, Math.min(6, outros.filter(k => k.feitas > 0).length)))
  const hoje = p.hoje && <Link className="es-hoje" href={`/estudos/curso/${p.hoje.id}`}><CalendarClock size={19} />Hoje{p.hoje.hora ? ` às ${p.hoje.hora.replace(':00', 'h').replace(':', 'h')}` : ''}: {p.hoje.titulo}</Link>
  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="inicio" />
      {!p.pronto ? <div className="es-vazio es-solto"><b>Falta um passo</b>Rode a migração <code>0031_estudos.sql</code> no Supabase para o Estudos funcionar.</div> : <>
        {p.erro && <p className="es-solto">{p.erro}</p>}
        {c ? <Continue c={c} hoje={hoje} /> : <div className="es-vazio es-solto"><b>{p.cursos.length ? 'Nenhuma aula em andamento' : 'Nenhum curso ainda'}</b>
          {p.cursos.length ? 'Escolha um curso e abra a primeira aula. Ela passa a aparecer aqui.' : 'Cole o link de uma playlist do YouTube e cada vídeo vira uma aula, ou escolha outro caminho.'}
          <span className="es-lin">{p.cursos.length > 0 && <Link className="btn-t" href="/estudos/cursos">Ver os cursos</Link>}<button className={p.cursos.length ? 'btn-t cont' : 'btn-t'} onClick={() => setNovo(true)}><Plus size={18} />Novo curso</button></span>{hoje}</div>}
        {grade.length > 0 && <section className={c ? 'es-sobe' : undefined} aria-label="Outros cursos"><div className="es-grade tres">{grade.map(k => <CartaoCurso key={k.id} c={k} />)}</div></section>}
        <section><h2 className="es-h2">Treinar</h2><CartoesDeTreino t={p.treinos} /></section>
      </>}
      {novo && <NovoCurso fechar={() => setNovo(false)} />}
      {guardar && <GuardarLink link={guardar} fechar={() => setGuardar(null)} />}
    </main>
  )
}

function Continue({ c, hoje }: { c: Continuar; hoje: React.ReactNode }) {
  const ir = `/estudos/aula/${c.aula.id}`, leitura = c.fonte === 'pdf' || c.fonte === 'livro' || c.fonte === 'link', falta = Math.max(60, c.dur - c.aula.posicao)
  return (
    <div className="es-heroi">
      <Link className="es-fundo" href={ir} aria-hidden tabIndex={-1}><Capa src={c.capa} grande /></Link>
      <div className="es-ht">
        <span className="es-sob">{c.curso.titulo}{c.modulo ? `, ${c.modulo}` : ''}</span>
        <h1>{c.aula.titulo}</h1>
        {c.dur > 0 && !leitura && (c.aula.posicao > 0 ? <><span>Faltam {durTxt(falta)}</span><Barra pct={c.aula.posicao / c.dur * 100} /></> : <span>{durTxt(c.dur)}</span>)}
        <div className="es-lin"><Link className="btn-t claro" href={ir}><Play size={18} fill="currentColor" />{c.fonte === 'pdf' ? 'Abrir o PDF' : c.aula.posicao > 0 ? 'Continuar' : 'Começar a aula'}</Link>
          <Link className="btn-t cont" href={`/estudos/curso/${c.curso.id}`}>Ver o curso</Link></div>
        {hoje}
      </div>
    </div>
  )
}
