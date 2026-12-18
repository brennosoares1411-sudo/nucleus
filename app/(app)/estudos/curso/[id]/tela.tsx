'use client'
// Estudos · página do curso: faixa grafite com os números, cartão do progresso, "O caminho, fase por fase" e "Conteúdo do curso".
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Check, ChevronDown, FileText, Pencil, Play, Plus, Timer, Trash2 } from 'lucide-react'
import { Campo, Dialogo, useRodar } from '../../../mundo-comum'
import { durTxt, horasTxt, progresso, proximaAula, TIPOS_CURSO, type Fase, type Modulo } from '@/lib/estudos'
import type { AulaLista, CursoCompleto } from '../../dados'
import { EditarCurso, FormAula, IconeCurso, TopoEstudos, estiloH, type AulaEditavel } from '../../comum'
import { apagarCurso, apagarParte, mover, salvarFase, salvarModulo, textoDaAula } from '../../acoes'

type Sec = 'caminho' | 'conteudo'
type Dlg = null | 'curso' | { fase: Fase | 'nova' } | { modulo: Modulo | 'novo' } | { aula: AulaEditavel | 'nova'; noModulo?: string }

export function TelaCurso({ curso, fases, modulos, aulas, sequencia }: CursoCompleto & { sequencia: number }) {
  const { rodar, avisar } = useRodar()
  const router = useRouter()
  const [sec, setSec] = useState<Sec>(fases.length ? 'caminho' : 'conteudo')
  const [dlg, setDlg] = useState<Dlg>(null)
  const [editar, setEditar] = useState(false)
  const prog = progresso(aulas), prox = proximaAula(aulas)
  // O texto da aula não vem na lista (pode ser grande): busca na hora de editar.
  const editarAula = async (a: AulaLista) => {
    const r = await textoDaAula(a.id)
    if (r.erro) return avisar(r.erro)
    setDlg({ aula: { id: a.id, titulo: a.titulo, texto: r.texto ?? null, modulo_id: a.modulo_id, requisitos: a.requisitos } })
  }
  const excluir = () => confirm(`Excluir o curso "${curso.titulo}" com todas as aulas, notas e o progresso? Não dá para desfazer.`)
    && rodar(() => apagarCurso(curso.id), 'Curso excluído.', () => router.push('/estudos'))
  const total = aulas.reduce((t, a) => t + a.dur, 0)
  const atualMod = prox?.modulo_id ? modulos.find(m => m.id === prox.modulo_id) : null
  const aulasDe = (mid: string | null) => aulas.filter(a => a.modulo_id === mid)
  const soltas = aulas.filter(a => !a.modulo_id || !modulos.some(m => m.id === a.modulo_id))
  const modsDaFase = (fid: string | null) => modulos.filter(m => (m.fase_id ?? null) === fid || (fid === null && m.fase_id && !fases.some(f => f.id === m.fase_id)))
  const op = (xs: { id: string; titulo: string }[]) => xs.map(x => ({ id: x.id, titulo: x.titulo }))

  const ordem = (tabela: 'estudos_fases' | 'estudos_modulos' | 'estudos_aulas', lista: { id: string }[], id: string, d: -1 | 1) => {
    const ids = lista.map(x => x.id), i = ids.indexOf(id), j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    rodar(() => mover(tabela, id, ids))
  }
  const Ordem = ({ tabela, lista, id }: { tabela: 'estudos_fases' | 'estudos_modulos' | 'estudos_aulas'; lista: { id: string }[]; id: string }) => editar
    ? <span className="es-ordem" onClick={e => e.preventDefault()}><button aria-label="Subir" onClick={() => ordem(tabela, lista, id, -1)}><ArrowUp size={15} /></button><button aria-label="Descer" onClick={() => ordem(tabela, lista, id, 1)}><ArrowDown size={15} /></button></span> : null

  const itemAula = (a: AulaLista, lista: AulaLista[]) => {
    const d = a.dur
    return (
      <Link key={a.id} href={`/estudos/aula/${a.id}`} className={`es-it${a.concluida_em ? ' feita' : ''}${prox?.id === a.id ? ' atual' : ''}`}>
        {a.concluida_em ? <Check size={18} /> : a.midia === 'video' ? <Play size={18} /> : <FileText size={18} />}
        <span>{aulas.indexOf(a) + 1}. {a.titulo}</span>
        <em>{d ? durTxt(d) : a.midia === 'leitura' ? 'leitura' : ''}</em>
        <Ordem tabela="estudos_aulas" lista={lista} id={a.id} />
        {editar && <button className="es-ordem" style={{ border: 0, background: 'none', color: 'var(--t-t2)' }} aria-label="Editar aula" onClick={e => { e.preventDefault(); editarAula(a) }}><Pencil size={15} /></button>}
      </Link>
    )
  }
  const blocoModulo = (m: Modulo, lista: Modulo[]) => {
    const as = aulasDe(m.id), p = progresso(as), dur = as.reduce((t, a) => t + a.dur, 0)
    return (
      <details key={m.id} open={atualMod?.id === m.id || editar}>
        <summary><ChevronDown size={18} />{m.titulo}<span>{as.length} {as.length === 1 ? 'aula' : 'aulas'}{dur ? ` · ${durTxt(dur)}` : ''}{p.feitas ? ` · ${p.feitas} feitas` : ''}</span>
          <Ordem tabela="estudos_modulos" lista={lista} id={m.id} /></summary>
        <div className="itens">
          {as.map(a => itemAula(a, as))}
          {as.length === 0 && <p className="muted">Nenhuma aula neste módulo.</p>}
          {editar && <div className="es-edit">
            <button className="es-mini" onClick={() => setDlg({ aula: 'nova', noModulo: m.id })}><Plus size={14} />Aula aqui</button>
            <button className="es-mini" onClick={() => setDlg({ modulo: m })}><Pencil size={14} />Renomear</button>
            <button className="es-mini" onClick={() => confirm(`Apagar o módulo "${m.titulo}"? As aulas ficam, sem módulo.`) && rodar(() => apagarParte('estudos_modulos', m.id), 'Módulo apagado.')}><Trash2 size={14} />Apagar</button>
          </div>}
        </div>
      </details>
    )
  }

  return (
    <main className="es" data-faixa="estudos" style={estiloH(curso.matiz)}>
      <TopoEstudos atual={curso.id} sequencia={sequencia} />
      <div className="es-heroi es-curso-heroi"><div className="w">
        <div>
          <div className="es-migalha"><Link href="/estudos">Meu aprendizado</Link> › {TIPOS_CURSO[curso.tipo]}</div>
          <h1 style={{ marginTop: 12 }}>{curso.titulo}</h1>
          {curso.descricao && <p className="es-desc">{curso.descricao}</p>}
          {curso.origem && <span style={{ fontSize: 14 }}><span className="es-selo">{/youtube/.test(curso.origem) ? 'Playlist do YouTube' : 'Importado'}</span><a href={curso.origem} target="_blank" rel="noreferrer" style={{ color: 'var(--t-claro)' }}>abrir a origem</a></span>}
          <div className="es-nums">
            <div><b>{fases.length || modulos.length}</b><span>{fases.length ? 'fases' : 'módulos'}</span></div>
            <div><b>{aulas.length.toLocaleString('pt-BR')}</b><span>aulas</span></div>
            <div><b>{horasTxt(total)}</b><span>de vídeo</span></div>
            <div><b>{prog.feitas.toLocaleString('pt-BR')}</b><span>concluídas</span></div>
          </div>
        </div>
        <aside className="es-lado">
          <div className="img"><span><Play size={24} fill="currentColor" /></span><IconeCurso tipo={curso.tipo} className="f" /></div>
          <div className="cx">
            <div className="pc"><span>Seu progresso</span><b>{prog.pct}%</b></div>
            <div className="barra-t"><i style={{ width: `${prog.pct}%` }} /></div>
            {prox ? <Link className="btn-t" href={`/estudos/aula/${prox.id}`}>{prog.feitas ? 'Continuar o curso' : 'Começar o curso'}</Link>
              : <button className="btn-t" onClick={() => setDlg({ aula: 'nova' })}>{aulas.length ? 'Curso concluído' : 'Pôr a primeira aula'}</button>}
            {prox && <div className="prox"><span className="muted">Próxima aula</span><br /><b>{atualMod ? `${atualMod.titulo}: ` : ''}{prox.titulo}</b></div>}
            <div className="acoes"><button onClick={() => setDlg('curso')}><Pencil size={14} />Editar curso</button><button onClick={excluir}><Trash2 size={14} />Excluir curso</button></div>
          </div>
        </aside>
      </div></div>

      <div className="es-sec"><div className="w" role="group" aria-label="Seções">
        {fases.length > 0 && <button aria-pressed={sec === 'caminho'} onClick={() => setSec('caminho')}>O caminho</button>}
        <button aria-pressed={sec === 'conteudo'} onClick={() => setSec('conteudo')}>Conteúdo do curso</button>
      </div></div>

      <div className="w es-corpo"><div>
        {sec === 'caminho' && fases.length > 0 && <div className="es-caixa"><h2>O caminho, fase por fase</h2>
          <div className="es-fases">{fases.map((f, i) => {
            const as = modsDaFase(f.id).flatMap(m => aulasDe(m.id)), p = progresso(as)
            const aqui = atualMod?.fase_id === f.id
            return <div key={f.id} className={`es-fase${p.total && p.feitas === p.total ? ' feita' : ''}`}><Check size={18} />
              <div><b>{i + 1}. {f.titulo}</b>{aqui && <span className="es-aqui">você está aqui</span>}
                {f.porque && <><br /><span className="muted">{f.porque}</span></>}
                <div className="barra-t"><i style={{ width: `${p.pct}%` }} /></div>
                <span className="muted" style={{ fontSize: 13 }}>{p.feitas} de {p.total} aulas · {p.pct}%</span></div></div>
          })}</div></div>}

        {sec === 'conteudo' && <>
          <div className="es-h2" style={{ fontSize: 24 }}><span>Conteúdo do curso</span>
            <span style={{ display: 'flex', gap: 8 }}>
              {editar && <><button className="es-mini" onClick={() => setDlg({ fase: 'nova' })}><Plus size={14} />Fase</button><button className="es-mini" onClick={() => setDlg({ modulo: 'novo' })}><Plus size={14} />Módulo</button><button className="es-mini" onClick={() => setDlg({ aula: 'nova' })}><Plus size={14} />Aula</button></>}
              <Link className="es-mini" href={`/estudos/curso/${curso.id}/simulados`}><Timer size={14} />Simulados</Link>
              <button className="es-mini" aria-pressed={editar} onClick={() => setEditar(!editar)}><Pencil size={14} />{editar ? 'Pronto' : 'Editar'}</button>
            </span></div>
          {aulas.length === 0 && modulos.length === 0 && <div className="es-vazio"><b>Curso vazio</b>Toque em Editar e ponha módulos e aulas. Uma aula pode ter vídeo do YouTube, link do Telegram, PDF ou página.</div>}
          <div className="es-acc">
            {soltas.length > 0 && <details open><summary><ChevronDown size={18} />{modulos.length ? 'Aulas sem módulo' : 'Aulas'}<span>{soltas.length} {soltas.length === 1 ? 'aula' : 'aulas'}</span></summary>
              <div className="itens">{soltas.map(a => itemAula(a, soltas))}</div></details>}
            {fases.length > 0
              ? [...fases.map(f => ({ f, ms: modsDaFase(f.id) })), { f: null, ms: modsDaFase(null) }].map(({ f, ms }) => (ms.length > 0 || (f && editar)) && <div key={f?.id ?? 'sem'}>
                {(f || ms.length > 0) && <div className="es-grupo" style={{ padding: '14px 20px 6px', display: 'flex', alignItems: 'center', gap: 8 }}>{f ? f.titulo : 'Sem fase'}
                  {f && <Ordem tabela="estudos_fases" lista={fases} id={f.id} />}
                  {f && editar && <><button className="es-mini" onClick={() => setDlg({ fase: f })}><Pencil size={12} /></button><button className="es-mini" onClick={() => confirm(`Apagar a fase "${f.titulo}"? Os módulos ficam, sem fase.`) && rodar(() => apagarParte('estudos_fases', f.id), 'Fase apagada.')}><Trash2 size={12} /></button></>}</div>}
                {ms.map(m => blocoModulo(m, ms))}</div>)
              : modulos.map(m => blocoModulo(m, modulos))}
          </div>
          {editar && <div className="es-edit" style={{ marginTop: 26 }}>
            <button className="es-mini" onClick={() => setDlg('curso')}><Pencil size={14} />Nome e descrição</button>
            <button className="es-mini" onClick={excluir}><Trash2 size={14} />Excluir o curso</button>
          </div>}
        </>}
      </div><div /></div>

      {dlg === 'curso' && <EditarCurso curso={curso} fechar={() => setDlg(null)} />}
      {dlg && typeof dlg === 'object' && 'aula' in dlg && <FormAula cursoId={curso.id} modulos={op(modulos)} aulas={op(aulas)} aula={dlg.aula === 'nova' ? undefined : dlg.aula} moduloInicial={dlg.noModulo} fechar={() => setDlg(null)} />}
      {dlg && typeof dlg === 'object' && 'fase' in dlg && <FormFase cursoId={curso.id} fase={dlg.fase === 'nova' ? undefined : dlg.fase} fechar={() => setDlg(null)} />}
      {dlg && typeof dlg === 'object' && 'modulo' in dlg && <FormModulo cursoId={curso.id} fases={fases} modulo={dlg.modulo === 'novo' ? undefined : dlg.modulo} fechar={() => setDlg(null)} />}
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
