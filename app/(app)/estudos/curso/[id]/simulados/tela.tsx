'use client'
// Estudos · Simulados de um curso (E7): banco de questões, novo simulado, a prova com cronômetro, o resultado
// com o mapa de erros por tema e "refazer só as que errei".
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Check, FileUp, Flag, Pencil, Play, Plus, RotateCcw, Sparkles, Timer, Trash2, X } from 'lucide-react'
import { useRodar } from '../../../../mundo-comum'
import { META_DADOS } from '@/lib/estudos-importar'
import { corrigir, cronometro, erradas, lerQuizzes, mapaDeErros, TIPOS_Q, type Questao, type QuestaoNova, type TipoQ } from '@/lib/estudos-simulado'
import type { CursoCompleto, RespostaSalva, Simulado } from '../../../dados'
import { Barras, CabecaCurso, Seta, TopoEstudos, Volta, estiloH } from '../../../comum'
import { apagarQuestao, apagarSimulado, aprovarQuestoes, criarSimulado, gerarQuestoes, importarQuizzes, salvarQuestao, terminarSimulado } from '../../../acoes-simulados'
import '../../../detran/detran.css'

type Props = { curso: { id: string; titulo: string; matiz: number }; pronto: boolean; questoes: Questao[]; simulados: Simulado[]; respostas: RespostaSalva[]; completo: CursoCompleto; aberto: string | null }
const dataTxt = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const temaDe = (q: Pick<Questao, 'tema'>) => q.tema || 'Sem tema'

export function TelaSimulados(p: Props) {
  const sim = p.aberto ? p.simulados.find(s => s.id === p.aberto) ?? null : null
  const main = (filhos: React.ReactNode) => <main className="es dt" data-faixa="estudos" style={estiloH(p.curso.matiz)}>{filhos}</main>
  if (sim && p.pronto) return sim.terminado_em ? main(<><TopoEstudos atual="cursos" /><Resultado {...p} sim={sim} /></>) : main(<Prova {...p} sim={sim} />)
  return main(<><TopoEstudos atual="cursos" /><CabecaCurso c={p.completo} aba="simulados" />
    {p.pronto ? <Painel {...p} /> : <section className="es-parte"><div className="es-vazio"><b>Falta um passo</b>Rode a migração <code>0037_estudos_simulados.sql</code> no Supabase para os simulados funcionarem.</div></section>}</>)
}

// ---------- Lista: novo simulado, mapa geral, histórico e banco ----------

function Painel({ curso, questoes, simulados, respostas }: Props) {
  const { rodar, ocupado, avisar } = useRodar()
  const router = useRouter()
  const aprovadas = questoes.filter(q => !q.rascunho), rascunhos = questoes.filter(q => q.rascunho)
  const temas = [...new Set(aprovadas.map(temaDe))].sort()
  const [novo, setNovo] = useState({ n: 10, tema: '', tempo: 0 })
  const [editando, setEditando] = useState<Questao | 'nova' | null>(null)
  const [filtro, setFiltro] = useState('')
  const [importando, setImportando] = useState(false)
  // Mapa geral: a última resposta de cada questão (o que você sabe hoje).
  const ultimas = useMemo(() => {
    const ordem = new Map(simulados.map((s, i) => [s.id, i])) // simulados vêm do mais novo ao mais antigo
    const m = new Map<string, RespostaSalva>()
    for (const r of [...respostas].sort((a, b) => (ordem.get(a.simulado_id) ?? 0) - (ordem.get(b.simulado_id) ?? 0))) if (!m.has(r.questao_id)) m.set(r.questao_id, r)
    return [...m.values()]
  }, [respostas, simulados])
  const mapa = mapaDeErros(questoes, ultimas)
  const erradasHoje = erradas(ultimas)

  const comecar = (d: Parameters<typeof criarSimulado>[0]) => rodar(async () => {
    const r = await criarSimulado(d)
    if (r.id) router.push(`/estudos/curso/${curso.id}/simulados?s=${r.id}`)
    return r
  })
  const importar = async (arqs: FileList | null) => {
    if (!arqs?.length) return
    setImportando(true)
    try {
      const todas: QuestaoNova[] = []
      for (const a of Array.from(arqs)) {
        const slug = a.name.replace(/\.json$/i, '')
        todas.push(...lerQuizzes(JSON.parse(await a.text()), META_DADOS[slug] ?? slug.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase())))
      }
      const r = await importarQuizzes(curso.id, todas)
      avisar(r.erro ?? `${r.novas} questões importadas${r.repetidas ? ` (${r.repetidas} já estavam ou vieram quebradas)` : ''}`)
      router.refresh()
    } catch (e) { avisar(`Não li o arquivo: ${(e as Error).message}`) } finally { setImportando(false) }
  }

  const refazer = erradasHoje.length > 0 && <button className="btn-t cont" disabled={ocupado} onClick={() => comecar({ curso_id: curso.id, n: 0, tema: null, tempo_min: null, ids: erradasHoje })}><RotateCcw size={17} />{erradasHoje.length === 1 ? 'Refazer o erro' : `Refazer os ${erradasHoje.length} erros`}</button>
  const criar = <div className="es-lin">
    <button className="btn-t cont" onClick={() => setEditando('nova')}><Plus size={17} />Nova questão</button>
    <button className="btn-t cont" disabled={ocupado} onClick={() => rodar(async () => { const r = await gerarQuestoes(curso.id); return r.erro ? r : (avisar(`${r.novas} questões do Gemini em rascunho. Revise abaixo.`), r) })}><Sparkles size={17} />{ocupado ? 'Um instante…' : 'Gerar com o Gemini'}</button>
    <label className={`btn-t cont${importando ? ' ocupado' : ''}`} title="Os arquivos .json da pasta quizzes do Trilhas"><FileUp size={17} />{importando ? 'Importando…' : 'Importar do Trilhas'}
      <input type="file" accept=".json,application/json" multiple hidden disabled={importando} onChange={e => { void importar(e.target.files); e.target.value = '' }} /></label></div>
  const form = editando && <FormQuestao key={editando === 'nova' ? 'nova' : editando.id} q={editando === 'nova' ? null : editando} temas={temas} fechar={() => setEditando(null)}
    salvar={d => rodar(() => salvarQuestao(curso.id, d), 'Questão guardada', () => setEditando(null))} />

  return <>
    <section className="es-parte">
      {aprovadas.length === 0 ? <div className="es-vazio"><b>Este curso ainda não tem questões</b>Escreva a primeira, importe os quizzes do Trilhas ou peça ao Gemini. Ele lê só as suas notas e grifos deste curso.{criar}</div> : <div className="es-modos">
        <form className="es-modo" onSubmit={e => { e.preventDefault(); comecar({ curso_id: curso.id, n: novo.n, tema: novo.tema || null, tempo_min: novo.tempo || null }) }}>
          <h2 className="titulo">Novo simulado</h2>
          <div className="es-sim-form">
            <label>Questões<select value={novo.n} onChange={e => setNovo({ ...novo, n: Number(e.target.value) })}>{[5, 10, 20, 30, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
            <label>Tema<select value={novo.tema} onChange={e => setNovo({ ...novo, tema: e.target.value })}><option value="">Todos ({aprovadas.length})</option>{temas.map(t => <option key={t} value={t}>{t} ({aprovadas.filter(q => temaDe(q) === t).length})</option>)}</select></label>
            <label>Tempo<select value={novo.tempo} onChange={e => setNovo({ ...novo, tempo: Number(e.target.value) })}><option value={0}>Sem limite</option>{[10, 15, 30, 45, 60, 90, 120, 180, 240].map(m => <option key={m} value={m}>{m < 60 ? `${m} min` : `${(m / 60).toLocaleString('pt-BR')} h`}</option>)}</select></label>
          </div>
          <button className="btn-t" disabled={ocupado}><Play size={18} fill="currentColor" />Começar</button>
        </form>
        {mapa.length > 0 && <div className="es-modo"><h2 className="titulo">Onde você erra</h2><Mapa mapa={mapa} />{refazer}</div>}
      </div>}
    </section>

    {simulados.length > 0 && <section><h2 className="titulo es-h2">Feitos</h2>
      <ul className="es-hist">{simulados.map(s => (
        <li key={s.id}><Link href={`/estudos/curso/${curso.id}/simulados?s=${s.id}`}><b>{s.titulo}</b><span className="muted">{dataTxt(s.iniciado_em)}</span><span className="es-nota">{s.terminado_em ? `${s.certas} de ${s.total}` : 'em andamento'}</span></Link>
          <button className="es-icone" aria-label="Apagar simulado" onClick={() => confirm('Apagar este simulado e as respostas dele?') && rodar(() => apagarSimulado(s.id))}><Trash2 size={16} /></button></li>))}</ul></section>}

    {rascunhos.length > 0 && <section><div className="es-cab"><h2 className="titulo es-h2">Rascunhos do Gemini</h2><button className="btn-t" onClick={() => rodar(() => aprovarQuestoes(curso.id), 'Aprovadas')}><Check size={17} />Aprovar todas</button></div>
      {rascunhos.map(q => editando !== 'nova' && editando?.id === q.id ? <div key={q.id}>{form}</div> : <ItemQuestao key={q.id} q={q} editar={() => setEditando(q)} apagar={() => rodar(() => apagarQuestao(q.id))} aprovar={() => rodar(() => aprovarQuestoes(curso.id, q.id))} />)}</section>}

    {editando === 'nova' && <section>{form}</section>}
    {aprovadas.length > 0 && <section><details className="es-det"><summary><h2 className="titulo es-h2">Banco de questões</h2><span className="muted">{aprovadas.length}</span><Seta /></summary>
      {criar}
      <div className="es-filtros" style={{ margin: '14px 0 10px' }}><select value={filtro} onChange={e => setFiltro(e.target.value)} aria-label="Tema"><option value="">Todos os temas</option>{temas.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
      {aprovadas.filter(q => !filtro || temaDe(q) === filtro).slice(0, 200).map(q => editando !== 'nova' && editando?.id === q.id ? <div key={q.id}>{form}</div>
        : <ItemQuestao key={q.id} q={q} editar={() => setEditando(q)} apagar={() => confirm('Apagar a questão?') && rodar(() => apagarQuestao(q.id))} />)}
    </details></section>}
  </>
}

const Mapa = ({ mapa }: { mapa: ReturnType<typeof mapaDeErros> }) => <Barras linhas={mapa.map(t => ({ nome: t.tema, pct: t.pct, n: `${t.certas}/${t.total}` }))} />

function ItemQuestao({ q, editar, apagar, aprovar }: { q: Questao; editar: () => void; apagar: () => void; aprovar?: () => void }) {
  return (
    <div className="es-sim-q">
      <div><small>{TIPOS_Q[q.tipo]}, {temaDe(q)}{q.origem !== 'voce' ? `, ${q.origem === 'gemini' ? 'Gemini' : 'Trilhas'}` : ''}</small>
        <p className="enun-q">{q.enunciado}</p>
        {q.tipo === 'multipla' && <ol type="A">{q.opcoes.map((o, i) => <li key={i} className={String(i) === q.resposta ? 'certa' : ''}>{o}</li>)}</ol>}
        {q.tipo !== 'multipla' && q.resposta && <p className="resp">Resposta: {q.tipo === 'vf' ? (q.resposta === 'v' ? 'Verdadeiro' : 'Falso') : q.resposta}</p>}
      </div>
      <span className="es-acoes">
        {aprovar && <button className="es-icone" aria-label="Aprovar" title="Aprovar" onClick={aprovar}><Check size={16} /></button>}
        <button className="es-icone" aria-label="Editar" onClick={editar}><Pencil size={15} /></button>
        <button className="es-icone" aria-label="Apagar" onClick={apagar}><Trash2 size={15} /></button>
      </span>
    </div>
  )
}

function FormQuestao({ q, temas, fechar, salvar }: { q: Questao | null; temas: string[]; fechar: () => void; salvar: (d: Partial<Record<keyof QuestaoNova, unknown>> & { id?: string }) => void }) {
  const [tipo, setTipo] = useState<TipoQ>(q?.tipo ?? 'multipla')
  const [f, setF] = useState({ tema: q?.tema ?? '', enunciado: q?.enunciado ?? '', opcoes: q?.opcoes.length ? q.opcoes : ['', '', '', ''], resposta: q?.resposta ?? '', tolerancia: q?.tolerancia?.toString() ?? '', explicacao: q?.explicacao ?? '' })
  const set = (k: keyof typeof f, v: string | string[]) => setF({ ...f, [k]: v })
  return (
    <form className="es-sim-edit" onSubmit={e => { e.preventDefault(); salvar({ id: q?.id, tipo, ...f, opcoes: f.opcoes }) }}>
      <div className="lin">
        <select value={tipo} onChange={e => { setTipo(e.target.value as TipoQ); set('resposta', '') }} aria-label="Tipo">{Object.entries(TIPOS_Q).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input list="es-temas" value={f.tema} onChange={e => set('tema', e.target.value)} placeholder="Tema (ex.: SUS, Cardiologia)" />
        <datalist id="es-temas">{temas.map(t => <option key={t} value={t} />)}</datalist>
      </div>
      <textarea value={f.enunciado} onChange={e => set('enunciado', e.target.value)} placeholder="Enunciado" rows={3} />
      {tipo === 'multipla' && <div className="ops">{f.opcoes.map((o, i) => (
        <label key={i}><input type="radio" name="certa" checked={f.resposta === String(i)} onChange={() => set('resposta', String(i))} title="Esta é a certa" />
          <input value={o} onChange={e => set('opcoes', f.opcoes.map((x, j) => j === i ? e.target.value : x))} placeholder={`Alternativa ${'ABCDEFGH'[i]}`} />
          {f.opcoes.length > 2 && <button type="button" className="es-icone" aria-label="Tirar" onClick={() => setF({ ...f, opcoes: f.opcoes.filter((_, j) => j !== i), resposta: '' })}><X size={14} /></button>}</label>))}
        {f.opcoes.length < 8 && <button type="button" className="btn-t cont peq" onClick={() => set('opcoes', [...f.opcoes, ''])}><Plus size={14} />Alternativa</button>}
        <small className="muted">Marque a bolinha da certa.</small></div>}
      {tipo === 'vf' && <div className="lin">{(['v', 'f'] as const).map(v => <label key={v}><input type="radio" checked={f.resposta === v} onChange={() => set('resposta', v)} />{v === 'v' ? 'Verdadeiro' : 'Falso'}</label>)}</div>}
      {tipo === 'numerica' && <div className="lin"><input value={f.resposta} onChange={e => set('resposta', e.target.value)} placeholder="Resposta (ex.: 0,5)" inputMode="decimal" />
        <input value={f.tolerancia} onChange={e => set('tolerancia', e.target.value)} placeholder="Margem (opcional)" inputMode="decimal" /></div>}
      {(tipo === 'aberta' || tipo === 'ensaio') && <textarea value={f.resposta} onChange={e => set('resposta', e.target.value)} placeholder="Resposta esperada (para você comparar depois)" rows={tipo === 'ensaio' ? 4 : 2} />}
      <textarea value={f.explicacao} onChange={e => set('explicacao', e.target.value)} placeholder="Explicação (aparece no resultado)" rows={2} />
      <div className="lin"><button className="btn-t">Guardar</button><button type="button" className="btn-t cont" onClick={fechar}>Cancelar</button></div>
    </form>
  )
}

// ---------- A prova ----------

type Marcada = { resposta: string; certa?: boolean | null; vista?: boolean; duvida?: boolean }

function Prova({ curso, questoes, sim }: Props & { sim: Simulado }) {
  const { rodar, ocupado } = useRodar()
  const router = useRouter()
  const chave = `es-sim:${sim.id}`
  const porId = useMemo(() => new Map(questoes.map(q => [q.id, q])), [questoes])
  const lista = sim.questoes.map(id => porId.get(id)).filter((q): q is Questao => Boolean(q))
  const [i, setI] = useState(0)
  const [marc, setMarc] = useState<Record<string, Marcada>>({})
  const [agora, setAgora] = useState(() => Date.now())
  const enviado = useRef(false)
  useEffect(() => { try { setMarc(JSON.parse(localStorage.getItem(chave) ?? '{}')) } catch { /* nada guardado */ } }, [chave])
  useEffect(() => { localStorage.setItem(chave, JSON.stringify(marc)) }, [chave, marc])
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t) }, [])
  const teclas = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => { const f = (e: KeyboardEvent) => teclas.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])
  const passados = Math.max(0, Math.round((agora - Date.parse(sim.iniciado_em)) / 1000))
  const restam = sim.tempo_min ? sim.tempo_min * 60 - passados : null

  const terminar = () => {
    if (enviado.current) return
    enviado.current = true
    rodar(() => terminarSimulado(sim.id, lista.map(q => ({ questao_id: q.id, resposta: marc[q.id]?.resposta ?? '', certa: marc[q.id]?.certa ?? null })), passados), 'Simulado entregue',
      () => { localStorage.removeItem(chave); router.refresh() })
  }
  useEffect(() => { if (restam != null && restam <= 0) terminar() }) // o tempo acabou: entrega o que tiver

  const q = lista[i]
  if (!q) return <div className="w dt-prova"><div className="es-vazio">As questões deste simulado foram apagadas.<span className="es-lin"><Link className="btn-t" href={`/estudos/curso/${curso.id}/simulados`}>Voltar</Link></span></div></div>
  const m = marc[q.id] ?? { resposta: '' }
  const marcar = (d: Partial<Marcada>) => setMarc({ ...marc, [q.id]: { ...m, ...d } })
  const respondidas = lista.filter(x => (marc[x.id]?.resposta ?? '').trim()).length
  const autoavaliar = q.tipo === 'aberta' || q.tipo === 'ensaio'
  const faltam = lista.length - respondidas
  const entregar = () => { if (!faltam || confirm(`${faltam === 1 ? 'Falta 1 questão' : `Faltam ${faltam} questões`}. Entregar assim mesmo?`)) terminar() }
  const ir = (k: number) => { if (k >= 0 && k < lista.length) { setI(k); scrollTo(0, 0) } }
  const opcoes = q.tipo === 'multipla' ? q.opcoes.map((o, k) => ({ v: String(k), l: 'ABCDEFGH'[k], t: o })) : q.tipo === 'vf' ? [{ v: 'v', l: 'A', t: 'Verdadeiro' }, { v: 'f', l: 'B', t: 'Falso' }] : []
  // As mesmas teclas da prova do Detran.
  teclas.current = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || (e.target as HTMLElement).closest('input, textarea, select')) return
    const o = e.key.length === 1 && opcoes.find(x => x.l === e.key.toUpperCase())
    if (o) { e.preventDefault(); marcar({ resposta: o.v }) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); ir(i + 1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); ir(i - 1) }
  }

  return (
    <div className="w dt-prova">
      <div className="dt-topo">
        <Link className="es-ic" href={`/estudos/curso/${curso.id}/simulados`} aria-label="Sair (o que você respondeu fica guardado)" title="Sair"><X size={21} /></Link>
        <b>{sim.titulo}</b>
        <span className={`dt-relogio${restam != null && restam < 60 ? ' fim' : ''}`} aria-label={restam != null ? 'Tempo que resta' : 'Tempo'}><Timer size={17} />{cronometro(restam ?? passados)}</span>
        <button className="btn-t cont peq" disabled={ocupado} onClick={entregar}>Entregar</button>
      </div>
      <nav className="dt-regua" aria-label="Questões" style={{ '--n': lista.length } as React.CSSProperties}>{lista.map((x, k) => {
        const y = marc[x.id], ok = Boolean((y?.resposta ?? '').trim())
        return <button key={x.id} aria-current={k === i ? 'true' : undefined} className={ok ? 'feita' : ''} aria-label={`Questão ${k + 1}${ok ? ', respondida' : ''}${y?.duvida ? ', em dúvida' : ''}`} onClick={() => ir(k)}>{k + 1}{y?.duvida && <i />}</button>
      })}</nav>
      <article className="dt-q" key={q.id}>
        <p className="dt-meta">Questão {i + 1} de {lista.length}<span>{temaDe(q)}</span></p>
        <h1 className={`dt-enun${q.enunciado.length > 240 ? ' longo' : ''}`}>{q.enunciado}</h1>
        <div className="dt-ops" role="group" aria-label="Resposta">
          {opcoes.map(o => <button key={o.v} className={m.resposta === o.v ? 'sel' : ''} aria-pressed={m.resposta === o.v} onClick={() => marcar({ resposta: o.v })}><span className="l">{o.l}</span><span className="t">{o.t}</span></button>)}
          {q.tipo === 'numerica' && <input className="es-num" value={m.resposta} onChange={e => marcar({ resposta: e.target.value })} placeholder="Sua resposta" aria-label="Sua resposta" inputMode="decimal" />}
          {autoavaliar && <>
            <textarea value={m.resposta} onChange={e => marcar({ resposta: e.target.value })} rows={q.tipo === 'ensaio' ? 10 : 5} placeholder="Sua resposta" aria-label="Sua resposta" />
            {!m.vista ? <div><button className="btn-t cont" disabled={!m.resposta.trim()} onClick={() => marcar({ vista: true })}>Comparar com a esperada</button></div>
              : <div className="dt-exp"><b>Resposta esperada</b><p>{q.resposta || 'Sem resposta esperada.'}</p>
                <div className="es-lin"><button className={`btn-t${m.certa === true ? '' : ' cont'}`} aria-pressed={m.certa === true} onClick={() => marcar({ certa: true })}><Check size={17} />Acertei</button>
                  <button className={`btn-t${m.certa === false ? '' : ' cont'}`} aria-pressed={m.certa === false} onClick={() => marcar({ certa: false })}><X size={17} />Errei</button></div></div>}
          </>}
        </div>
      </article>
      <div className="dt-nav">
        <button className="btn-t cont" disabled={i === 0} onClick={() => ir(i - 1)} aria-label="Anterior"><ArrowLeft size={18} /></button>
        <button className="btn-t cont" aria-label="Marcar dúvida" aria-pressed={Boolean(m.duvida)} onClick={() => marcar({ duvida: !m.duvida })}><Flag size={17} fill={m.duvida ? 'currentColor' : 'none'} />Dúvida</button>
        {i === lista.length - 1 || !faltam ? <button className="btn-t ir" disabled={ocupado} onClick={entregar}>Entregar</button> : <button className="btn-t ir" onClick={() => ir(i + 1)}>Próxima<ArrowRight size={18} /></button>}
      </div>
      <p className="dt-teclas muted">Teclas: as letras respondem, setas mudam de questão.</p>
    </div>
  )
}

// ---------- Resultado ----------

function Resultado({ curso, questoes, respostas, sim }: Props & { sim: Simulado }) {
  const { rodar, ocupado } = useRodar()
  const router = useRouter()
  const minhas = respostas.filter(r => r.simulado_id === sim.id)
  const porId = new Map(questoes.map(q => [q.id, q]))
  const mapa = mapaDeErros(questoes, minhas)
  const errei = erradas(minhas)
  return (
    <div className="w dt-corpo dt-res">
      <div><div style={{ marginLeft: -8 }}><Volta ir={`/estudos/curso/${curso.id}/simulados`}>Simulados de {curso.titulo}</Volta></div>
        <div className="dt-placar"><span className="titulo">{sim.certas}</span><div><h1 className="titulo">de {sim.total} certas</h1>
          <p className="muted">{sim.titulo}{sim.segundos ? `, em ${cronometro(sim.segundos)}` : ''}{minhas.some(r => r.certa == null) ? '. Sem autoavaliação não conta' : ''}</p></div></div></div>
      {mapa.length > 0 && <Mapa mapa={mapa} />}
      {errei.length > 0 && <div className="es-lin"><button className="btn-t" disabled={ocupado} onClick={() => rodar(async () => {
        const r = await criarSimulado({ curso_id: curso.id, n: 0, tema: null, tempo_min: null, ids: errei })
        if (r.id) router.push(`/estudos/curso/${curso.id}/simulados?s=${r.id}`)
        return r
      })}><RotateCcw size={17} />{errei.length === 1 ? 'Refazer o erro' : `Refazer os ${errei.length} erros`}</button></div>}
      <div><h2 className="titulo es-h2">Questões</h2>{sim.questoes.map((id, k) => {
        const q = porId.get(id), r = minhas.find(x => x.questao_id === id)
        if (!q) return null
        const certa = r?.certa ?? (r ? corrigir(q, r.resposta) : false)
        const txt = (v: string) => q.tipo === 'multipla' ? (q.opcoes[Number(v)] != null && v !== '' ? `${'ABCDEFGH'[Number(v)]}) ${q.opcoes[Number(v)]}` : 'em branco') : q.tipo === 'vf' ? (v === 'v' ? 'Verdadeiro' : v === 'f' ? 'Falso' : 'em branco') : v || 'em branco'
        return (
          <div key={id} className="es-sim-q">
            <div><small>Questão {k + 1}, {temaDe(q)}</small>
              <p className="enun-q">{q.enunciado}</p>
              <p className={certa === true ? 'pass' : certa === false ? 'repr' : 'muted'}>{certa === true ? 'Certa' : certa === false ? 'Errada' : 'Sem autoavaliação'}. Sua resposta: {txt(r?.resposta ?? '')}</p>
              {certa !== true && q.resposta && <p className="pass">Resposta certa: {txt(q.resposta)}</p>}
              {q.explicacao && <p className="muted">{q.explicacao}</p>}
            </div>
          </div>)
      })}</div>
    </div>
  )
}
