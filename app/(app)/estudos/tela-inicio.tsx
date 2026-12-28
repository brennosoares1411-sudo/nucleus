'use client'
// Estudos · Meu aprendizado: o bloco Hoje (continuar de onde parou) e todos os cursos.
import { useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Flame, Play, Plus, Signpost, Trash2 } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { apagarCurso } from './acoes'
import { durTxt, horasTxt, relogio, TIPOS_CURSO } from '@/lib/estudos'
import type { Continuar, CursoResumo, ParaEstudar } from './dados'
import { HojeEstudos } from './hoje-estudos'
import { IconeCurso, NovoCurso, TopoEstudos, estiloH } from './comum'

type Props = { pronto: boolean; erro: string | null; cursos: CursoResumo[]; continuar: Continuar | null; sequencia: number; segundos: number; aulasFeitas: number; novo: boolean; temChave: boolean
  hoje: string; planos: boolean; paraEstudar: ParaEstudar[]; guardar: string | null }
type Filtro = 'todos' | 'andamento' | 'concluidos'

export function TelaInicio(p: Props) {
  const [novo, setNovo] = useState(p.novo)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const cursos = p.cursos.filter(c => filtro === 'todos' || (filtro === 'concluidos' ? c.total > 0 && c.feitas === c.total : c.feitas > 0 && c.feitas < c.total))
  const c = p.continuar
  const { rodar } = useRodar()
  const excluir = (k: CursoResumo) => confirm(`Excluir o curso "${k.titulo}" com todas as aulas, notas e o progresso? Não dá para desfazer.`) && rodar(() => apagarCurso(k.id), 'Curso excluído.')

  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="inicio" sequencia={p.sequencia} cursos={p.cursos.filter(k => k.feitas > 0).slice(0, 3)} />
      <div className="es-heroi"><div className="w" style={{ paddingTop: 44 }}>
        <h1>Meu aprendizado</h1>
        <div className="es-abas" role="group" aria-label="Filtro">
          {([['todos', 'Todos os cursos'], ['andamento', 'Em andamento'], ['concluidos', 'Concluídos']] as const).map(([k, n]) =>
            <button key={k} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{n}</button>)}
        </div>
      </div></div>

      <div className="w">
        {!p.pronto ? <div className="es-vazio" style={{ marginTop: 34 }}><b>Falta um passo</b>Rode a migração <code>0031_estudos.sql</code> no Supabase para o Estudos funcionar.</div> : <>
          <div className="es-ola">
            <span className="bola"><Flame size={26} /></span>
            <div><h2>{p.sequencia ? `${p.sequencia} ${p.sequencia === 1 ? 'dia seguido' : 'dias seguidos'}` : 'Vamos começar'}</h2>
              <span className="muted">{p.sequencia ? 'Conclua uma aula hoje para manter a sequência.' : 'Conclua uma aula para começar uma sequência.'}
                {p.aulasFeitas > 0 && ` ${horasTxt(p.segundos)} em ${p.aulasFeitas} ${p.aulasFeitas === 1 ? 'aula' : 'aulas'}.`}</span></div>
          </div>

          <h2 className="es-h2">Hoje</h2>
          {c && <>
            <div className="es-hoje">
              <Link href={`/estudos/aula/${c.aula.id}`} className="es-card es-cont" style={estiloH(c.curso.matiz)}>
                <span className="tb"><span><Play size={20} fill="currentColor" /></span></span>
                <span className="tx">
                  <span className="sup">Continue de onde parou · {c.curso.titulo}{c.modulo ? ` · ${c.modulo}` : ''}</span>
                  <b>{c.n}. {c.aula.titulo}</b>
                  <span className="muted" style={{ fontSize: 14 }}>{c.aula.posicao > 0 && c.dur ? `Parou em ${relogio(c.aula.posicao)} de ${relogio(c.dur)}` : c.dur ? durTxt(c.dur) : `Aula ${c.n} de ${c.de}`}</span>
                  {c.dur > 0 && <span className="barra-t" style={{ marginTop: 'auto' }}><i style={{ width: `${Math.min(100, c.aula.posicao / c.dur * 100)}%` }} /></span>}
                </span>
              </Link>
            </div>
          </>}
          <Link href="/estudos/detran" className="es-card es-detran"><Signpost size={26} /><span><b>Simulado do Detran</b><span className="muted">Prova teórica, treino por tema e placas</span></span><ChevronRight size={20} /></Link>
          <HojeEstudos planos={p.planos} cursos={p.cursos} paraEstudar={p.paraEstudar} guardar={p.guardar} />

          <h2 className="es-h2">Todos os cursos<span style={{ display: 'flex', gap: 8 }}><Link className="btn-t cont peq" href="/estudos/importar">Importar do Trilhas</Link><button className="btn-t peq" onClick={() => setNovo(true)}><Plus size={16} />Novo curso</button></span></h2>
          {p.erro && <p className="muted">{p.erro}</p>}
          {p.cursos.length === 0
            ? <div className="es-vazio"><b>Nenhum curso ainda</b>Cole o link de uma playlist do YouTube e cada vídeo vira uma aula, ou monte um curso à mão.
              {!p.temChave && <p className="muted" style={{ marginBottom: 0 }}>Para a playlist, falta a chave do YouTube no servidor (<code>YOUTUBE_API_KEY</code>).</p>}</div>
            : <div className="es-grade">
              {cursos.map(k => (
                <div key={k.id} className="es-curso-cx">
                <Link href={`/estudos/curso/${k.id}`} className="es-curso" style={estiloH(k.matiz)}>
                  <span className="img"><small>{TIPOS_CURSO[k.tipo]}</small><IconeCurso tipo={k.tipo} /></span>
                  <b>{k.titulo}</b>
                  <span className="meta">{k.fases ? `${k.fases} fases · ` : ''}{k.total.toLocaleString('pt-BR')} {k.total === 1 ? 'aula' : 'aulas'}{k.segundos ? ` · ${horasTxt(k.segundos)}` : ''}</span>
                  <span className="barra-t"><i style={{ width: `${k.pct}%` }} /></span>
                  <span className="rod"><span>{k.feitas === 0 ? 'Começar o curso' : k.feitas === k.total ? 'Concluído' : 'Continuar'}</span><span>{k.pct}%{k.feitosSeg ? ` · ${horasTxt(k.feitosSeg)}` : ''}</span></span>
                </Link>
                <button className="tirar" aria-label={`Excluir o curso ${k.titulo}`} title="Excluir curso" onClick={() => excluir(k)}><Trash2 size={16} /></button>
                </div>
              ))}
              {cursos.length === 0 && <p className="muted">Nenhum curso aqui.</p>}
            </div>}
        </>}
      </div>
      {novo && <NovoCurso fechar={() => setNovo(false)} />}
    </main>
  )
}
