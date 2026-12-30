'use client'
// Estudos · página do curso: a faixa na cor dele e as aulas por módulo, aberto onde você parou. As fases viram títulos.
import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { Campo, Dialogo, useRodar } from '../../../mundo-comum'
import { progresso, proximaAula, type Fase, type Modulo } from '@/lib/estudos'
import type { AulaLista, CursoCompleto } from '../../dados'
import { CabecaCurso, FormAula, LinhaAula, Seta, TopoEstudos, estiloH, type AulaEditavel } from '../../comum'
import { apagarParte, mover, salvarFase, salvarModulo, textoDaAula } from '../../acoes'

type Dlg = null | { fase: Fase | 'nova' } | { modulo: Modulo | 'novo' } | { aula: AulaEditavel | 'nova'; noModulo?: string }
type Tabela = 'estudos_fases' | 'estudos_modulos' | 'estudos_aulas'

export function TelaCurso({ editando, ...c }: CursoCompleto & { editando: boolean }) {
  const { curso, fases, modulos, aulas } = c
  const { rodar, avisar } = useRodar()
  const [dlg, setDlg] = useState<Dlg>(null)
  const [editar, setEditar] = useState(editando)
  const prox = proximaAula(aulas)
  // O texto da aula não vem na lista (pode ser grande): busca na hora de editar.
  const editarAula = async (a: AulaLista) => {
    const r = await textoDaAula(a.id)
    if (r.erro) return avisar(r.erro)
    setDlg({ aula: { id: a.id, titulo: a.titulo, texto: r.texto ?? null, modulo_id: a.modulo_id, requisitos: a.requisitos } })
  }
  const numero = new Map(aulas.map((a, i) => [a.id, i + 1]))
  const soltas = aulas.filter(a => !a.modulo_id || !modulos.some(m => m.id === a.modulo_id))
  const modsDaFase = (fid: string | null) => modulos.filter(m => (m.fase_id ?? null) === fid || (fid === null && m.fase_id && !fases.some(f => f.id === m.fase_id)))
  const op = (xs: { id: string; titulo: string }[]) => xs.map(x => ({ id: x.id, titulo: x.titulo }))

  const ordem = (tabela: Tabela, lista: { id: string }[], id: string, d: -1 | 1) => {
    const ids = lista.map(x => x.id), i = ids.indexOf(id), j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    rodar(() => mover(tabela, id, ids))
  }
  const ferramentas = (tabela: Tabela, lista: { id: string }[], id: string, mudar: () => void, apagar?: () => void) => editar && (
    <span className="es-ordem" onClick={e => e.preventDefault()}>
      <button className="es-icone" aria-label="Subir" onClick={() => ordem(tabela, lista, id, -1)}><ArrowUp size={17} /></button>
      <button className="es-icone" aria-label="Descer" onClick={() => ordem(tabela, lista, id, 1)}><ArrowDown size={17} /></button>
      <button className="es-icone" aria-label="Editar" onClick={mudar}><Pencil size={16} /></button>
      {apagar && <button className="es-icone" aria-label="Apagar" onClick={apagar}><Trash2 size={16} /></button>}
    </span>)

  const linha = (a: AulaLista, lista: AulaLista[]) => {
    const l = <LinhaAula key={a.id} a={a} n={numero.get(a.id)!} agora={prox?.id === a.id} />
    return editar ? <div key={a.id} className="es-edl">{l}{ferramentas('estudos_aulas', lista, a.id, () => editarAula(a))}</div> : l
  }
  const contagem = (as: AulaLista[]) => { const p = progresso(as); return p.feitas ? `${p.feitas} de ${p.total}` : `${p.total} ${p.total === 1 ? 'aula' : 'aulas'}` }
  const completo = (as: AulaLista[]) => as.length > 0 && as.every(a => a.concluida_em) && <span className="es-bola ok"><Check size={14} strokeWidth={3.4} /></span>
  const modulo = (m: Modulo, lista: Modulo[]) => {
    const as = aulas.filter(a => a.modulo_id === m.id)
    return (
      <details key={`${m.id}${editar}`} className="es-mod" open={editar || prox?.modulo_id === m.id || modulos.length === 1}>
        <summary>{completo(as)}{m.titulo}<small>{contagem(as)}</small>
          {ferramentas('estudos_modulos', lista, m.id, () => setDlg({ modulo: m }), () => confirm(`Apagar o módulo "${m.titulo}"? As aulas ficam, sem módulo.`) && rodar(() => apagarParte('estudos_modulos', m.id), 'Módulo apagado.'))}<Seta /></summary>
        <div className="aus">{as.map(a => linha(a, as))}{as.length === 0 && <p className="muted" style={{ padding: '4px 10px' }}>Nenhuma aula neste módulo.</p>}
          {editar && <button className="btn-t cont peq" onClick={() => setDlg({ aula: 'nova', noModulo: m.id })}><Plus size={16} />Aula aqui</button>}</div>
      </details>
    )
  }

  return (
    <main className="es" data-faixa="estudos" style={estiloH(curso.matiz)}>
      <TopoEstudos atual="cursos" />
      <CabecaCurso c={c} aba="aulas" editar={{ ligado: editar, trocar: () => setEditar(!editar) }} />
      <section className="es-parte"><div className="es-colu">
        {editar && <div className="es-lin">
          <button className="btn-t cont" onClick={() => setDlg({ aula: 'nova' })}><Plus size={17} />Aula</button>
          <button className="btn-t cont" onClick={() => setDlg({ modulo: 'novo' })}><Plus size={17} />Módulo</button>
          <button className="btn-t cont" onClick={() => setDlg({ fase: 'nova' })}><Plus size={17} />Fase</button>
          <button className="btn-t" onClick={() => setEditar(false)}><Check size={17} />Pronto</button></div>}
        {!aulas.length && !modulos.length && !editar && <div className="es-vazio"><b>Curso vazio</b>Uma aula pode ter vídeo do YouTube, link do Telegram, PDF, página ou capítulo de livro.
          <span className="es-lin"><button className="btn-t" onClick={() => setDlg({ aula: 'nova' })}><Plus size={17} />Pôr a primeira aula</button><button className="btn-t cont" onClick={() => setEditar(true)}>Montar módulos</button></span></div>}
        {soltas.length > 0 && <details className="es-mod" open><summary>{completo(soltas)}{modulos.length ? 'Aulas sem módulo' : 'Aulas'}<small>{contagem(soltas)}</small><Seta /></summary><div className="aus">{soltas.map(a => linha(a, soltas))}</div></details>}
        {[...fases, null].map(f => {
          const ms = modsDaFase(f?.id ?? null)
          if (!ms.length && !(f && editar)) return null
          const as = f ? aulas.filter(a => ms.some(m => m.id === a.modulo_id)) : []
          return <div key={f?.id ?? 'sem'}>
            {f ? <div className="es-fase"><div className="es-lin"><h2 className="titulo">{f.titulo}</h2>{as.length > 0 && <small>{contagem(as)}</small>}
              {ferramentas('estudos_fases', fases, f.id, () => setDlg({ fase: f }), () => confirm(`Apagar a fase "${f.titulo}"? Os módulos ficam, sem fase.`) && rodar(() => apagarParte('estudos_fases', f.id), 'Fase apagada.'))}</div>
              {f.porque && <p>{f.porque}</p>}</div> : fases.length > 0 && <div className="es-fase"><h2 className="titulo">Sem fase</h2></div>}
            {ms.map(m => modulo(m, ms))}</div>
        })}
      </div></section>

      {dlg && 'aula' in dlg && <FormAula cursoId={curso.id} modulos={op(modulos)} aulas={op(aulas)} aula={dlg.aula === 'nova' ? undefined : dlg.aula} moduloInicial={dlg.noModulo} fechar={() => setDlg(null)} />}
      {dlg && 'fase' in dlg && <FormFase cursoId={curso.id} fase={dlg.fase === 'nova' ? undefined : dlg.fase} fechar={() => setDlg(null)} />}
      {dlg && 'modulo' in dlg && <FormModulo cursoId={curso.id} fases={fases} modulo={dlg.modulo === 'novo' ? undefined : dlg.modulo} fechar={() => setDlg(null)} />}
    </main>
  )
}

function FormFase({ cursoId, fase, fechar }: { cursoId: string; fase?: Fase; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [d, setD] = useState({ titulo: fase?.titulo ?? '', porque: fase?.porque ?? '' })
  return <Dialogo titulo={fase ? 'Editar fase' : 'Nova fase'} fechar={fechar}>
    <form className="es-form" onSubmit={e => { e.preventDefault(); rodar(() => salvarFase({ ...d, id: fase?.id, curso_id: cursoId }), 'Fase salva.', fechar) }}>
      <Campo nome="Nome"><input value={d.titulo} onChange={e => setD({ ...d, titulo: e.target.value })} required maxLength={200} autoFocus /></Campo>
      <Campo nome="Por que esta fase vem aqui"><textarea value={d.porque} onChange={e => setD({ ...d, porque: e.target.value })} maxLength={2000} /></Campo>
      <button className="btn-t" disabled={ocupado}>Salvar</button>
    </form></Dialogo>
}

function FormModulo({ cursoId, fases, modulo, fechar }: { cursoId: string; fases: Fase[]; modulo?: Modulo; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [d, setD] = useState({ titulo: modulo?.titulo ?? '', fase_id: modulo?.fase_id ?? '' })
  return <Dialogo titulo={modulo ? 'Editar módulo' : 'Novo módulo'} fechar={fechar}>
    <form className="es-form" onSubmit={e => { e.preventDefault(); rodar(() => salvarModulo({ ...d, id: modulo?.id, curso_id: cursoId }), 'Módulo salvo.', fechar) }}>
      <Campo nome="Nome"><input value={d.titulo} onChange={e => setD({ ...d, titulo: e.target.value })} required maxLength={200} autoFocus /></Campo>
      {fases.length > 0 && <Campo nome="Fase"><select value={d.fase_id} onChange={e => setD({ ...d, fase_id: e.target.value })}><option value="">Sem fase</option>{fases.map(f => <option key={f.id} value={f.id}>{f.titulo}</option>)}</select></Campo>}
      <button className="btn-t" disabled={ocupado}>Salvar</button>
    </form></Dialogo>
}
