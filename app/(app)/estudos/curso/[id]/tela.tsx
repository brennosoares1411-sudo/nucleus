'use client'
// Estudos · página do curso: as aulas por módulo, aberto onde você parou, com as fases como títulos; ao lado, apostilas e últimas notas.
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Check, ExternalLink, FileText, Languages, Pencil, PenLine, Plus, Trash2 } from 'lucide-react'
import { Campo, Dialogo, useRodar } from '../../../mundo-comum'
import { progresso, proximaAula, relogio, type Fase, type Modulo } from '@/lib/estudos'
import type { AulaLista, CursoCompleto, LadoDoCurso } from '../../dados'
import { CabecaCurso, EditarCurso, FormAula, LinhaAula, Seta, TopoEstudos, type AulaEditavel } from '../../comum'
import { apagarCurso, apagarParte, mover, salvarFase, salvarModulo, textoDaAula } from '../../acoes'

type Dlg = null | { curso: true } | { fase: Fase | 'nova' } | { modulo: Modulo | 'novo' } | { aula: AulaEditavel | 'nova'; noModulo?: string }
type Tabela = 'estudos_fases' | 'estudos_modulos' | 'estudos_aulas'

export function TelaCurso({ editando, lado, ...c }: CursoCompleto & { editando: boolean; lado: LadoDoCurso }) {
  const { curso, fases, modulos, aulas } = c
  const { rodar, avisar } = useRodar()
  const router = useRouter()
  const [dlg, setDlg] = useState<Dlg>(null)
  const [editar, setEditar] = useState(editando)
  const prox = proximaAula(aulas)
  // O texto da aula não vem na lista (pode ser grande): busca na hora de editar.
  const editarAula = async (a: AulaLista) => {
    const r = await textoDaAula(a.id)
    if (r.erro) return avisar(r.erro)
    setDlg({ aula: { id: a.id, titulo: a.titulo, texto: r.texto ?? null, modulo_id: a.modulo_id, requisitos: a.requisitos } })
  }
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
    const l = <LinhaAula key={a.id} a={a} agora={prox?.id === a.id} />
    return editar ? <div key={a.id} className="es-edl">{l}{ferramentas('estudos_aulas', lista, a.id, () => editarAula(a))}</div> : l
  }
  const excluir = () => confirm(`Excluir o curso "${curso.titulo}" com todas as aulas, notas e o progresso? Não dá para desfazer.`)
    && rodar(() => apagarCurso(curso.id), 'Curso excluído.', () => router.push('/estudos/cursos'))
  const contagem = (as: AulaLista[]) => { const p = progresso(as); return p.feitas ? `${p.feitas} de ${p.total}` : `${p.total} ${p.total === 1 ? 'aula' : 'aulas'}` }
  const completo = (as: AulaLista[]) => as.length > 0 && as.every(a => a.concluida_em) && <span className="es-bola ok"><Check size={14} strokeWidth={3.4} /></span>
  const modulo = (m: Modulo, lista: Modulo[]) => {
    const as = aulas.filter(a => a.modulo_id === m.id)
    return (
      <details key={`${m.id}${editar}`} className="es-mod" open={editar || prox?.modulo_id === m.id || modulos.length === 1}>
        <summary><span className="n">{m.titulo}</span>{completo(as)}<small>{contagem(as)}</small>
          {ferramentas('estudos_modulos', lista, m.id, () => setDlg({ modulo: m }), () => confirm(`Apagar o módulo "${m.titulo}"? As aulas ficam, sem módulo.`) && rodar(() => apagarParte('estudos_modulos', m.id), 'Módulo apagado.'))}<Seta /></summary>
        <div className="aus">{as.map(a => linha(a, as))}{as.length === 0 && <p className="muted" style={{ padding: '4px 12px 10px' }}>Nenhuma aula neste módulo.</p>}
          {editar && <button className="btn-t cont peq" onClick={() => setDlg({ aula: 'nova', noModulo: m.id })}><Plus size={16} />Aula aqui</button>}</div>
      </details>
    )
  }

  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="cursos" />
      <CabecaCurso c={c} aba="aulas" caderno={lado.caderno} editar={{ ligado: editar, trocar: () => setEditar(!editar) }} />
      <section className="es-duas"><div>
        {editar && <div className="es-lin">
          <button className="btn-t cont" onClick={() => setDlg({ aula: 'nova' })}><Plus size={17} />Aula</button>
          <button className="btn-t cont" onClick={() => setDlg({ modulo: 'novo' })}><Plus size={17} />Módulo</button>
          <button className="btn-t cont" onClick={() => setDlg({ fase: 'nova' })}><Plus size={17} />Fase</button>
          <button className="btn-t cont" onClick={() => setDlg({ curso: true })}><PenLine size={17} />Nome e descrição</button>
          <button className="btn-t cont perigo" onClick={excluir}><Trash2 size={17} />Excluir curso</button></div>}
        {!aulas.length && !modulos.length && !editar && <div className="es-vazio"><b>Curso vazio</b>Uma aula pode ter vídeo do YouTube, link do Telegram, PDF, página ou capítulo de livro.
          <span className="es-lin"><button className="btn-t" onClick={() => setDlg({ aula: 'nova' })}><Plus size={17} />Pôr a primeira aula</button><button className="btn-t cont" onClick={() => setEditar(true)}>Montar módulos</button></span></div>}
        {soltas.length > 0 && <details className="es-mod" open><summary><span className="n">{modulos.length ? 'Aulas sem módulo' : 'Aulas'}</span>{completo(soltas)}<small>{contagem(soltas)}</small><Seta /></summary><div className="aus">{soltas.map(a => linha(a, soltas))}</div></details>}
        {[...fases, null].map(f => {
          const ms = modsDaFase(f?.id ?? null)
          if (!ms.length && !(f && editar)) return null
          const as = f ? aulas.filter(a => ms.some(m => m.id === a.modulo_id)) : []
          return <div key={f?.id ?? 'sem'}>
            {f ? <div className="es-fase"><div className="es-lin"><h2>{f.titulo}</h2>{as.length > 0 && <small>{contagem(as)}</small>}
              {ferramentas('estudos_fases', fases, f.id, () => setDlg({ fase: f }), () => confirm(`Apagar a fase "${f.titulo}"? Os módulos ficam, sem fase.`) && rodar(() => apagarParte('estudos_fases', f.id), 'Fase apagada.'))}</div>
              {f.porque && <p>{f.porque}</p>}</div> : fases.length > 0 && <div className="es-fase"><h2>Sem fase</h2></div>}
            {ms.map(m => modulo(m, ms))}</div>
        })}
      </div><Lado id={curso.id} idioma={curso.idioma} origem={curso.origem} lado={lado} /></section>

      {dlg && 'curso' in dlg && <EditarCurso curso={curso} fechar={() => setDlg(null)} />}
      {dlg && 'aula' in dlg && <FormAula cursoId={curso.id} modulos={op(modulos)} aulas={op(aulas)} aula={dlg.aula === 'nova' ? undefined : dlg.aula} moduloInicial={dlg.noModulo} fechar={() => setDlg(null)} />}
      {dlg && 'fase' in dlg && <FormFase cursoId={curso.id} fase={dlg.fase === 'nova' ? undefined : dlg.fase} fechar={() => setDlg(null)} />}
      {dlg && 'modulo' in dlg && <FormModulo cursoId={curso.id} fases={fases} modulo={dlg.modulo === 'novo' ? undefined : dlg.modulo} fechar={() => setDlg(null)} />}
    </main>
  )
}

function Lado({ id, idioma, origem, lado }: { id: string; idioma: string | null; origem: string | null; lado: LadoDoCurso }) {
  const [todas, setTodas] = useState(false)
  const site = origem && /^https?:/.test(origem) ? origem : null
  if (!lado.apostilas.length && !lado.notas.length && !(idioma && lado.palavras) && !site) return null
  return <aside className="es-lateral">
    {idioma && lado.palavras > 0 && <div><h3>Palavras</h3><Link className="es-arq" href={`/estudos/idiomas?i=${idioma}`}><Languages size={24} /><span><b>Treinar palavras</b><small>{lado.palavras} {lado.palavras === 1 ? 'guardada' : 'guardadas'}</small></span></Link></div>}
    {lado.apostilas.length > 0 && <div><h3>Apostilas</h3>{(todas ? lado.apostilas : lado.apostilas.slice(0, 5)).map(a => <Link key={a.id} className="es-arq" href={`/estudos/aula/${a.aula_id}?pdf=${a.id}`}><FileText size={24} /><span><b>{a.titulo}</b><small>{[a.paginas ? `p. ${a.paginas}` : 'PDF', a.grifos ? `${a.grifos} ${a.grifos === 1 ? 'grifo' : 'grifos'}` : null].filter(Boolean).join(', ')}</small></span></Link>)}
      {!todas && lado.apostilas.length > 5 && <button className="btn-t cont peq" onClick={() => setTodas(true)}>Ver as {lado.apostilas.length}</button>}</div>}
    {lado.notas.length > 0 && <div><h3>Últimas notas</h3>{lado.notas.map(n => <Link key={n.id} className="es-nota" href={`/estudos/aula/${n.aula_id}${n.segundo != null ? `?t=${n.segundo}` : ''}`}>{n.segundo != null && <span className="q">{relogio(n.segundo)}</span>}<span className="es-corte">{n.texto}</span></Link>)}</div>}
    {site && <div><a className="es-arq" href={site} target="_blank" rel="noreferrer"><ExternalLink size={22} /><span><b>Abrir a origem</b><small>{new URL(site).hostname.replace(/^www\./, '')}</small></span></a></div>}
  </aside>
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
