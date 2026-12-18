'use client'
// Estudos · Simulados de um curso (E7): banco de questões, novo simulado, a prova com cronômetro, o resultado
// com o mapa de erros por tema e "refazer só as que errei".
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, ChevronLeft, ChevronRight, FileUp, Pencil, Plus, RotateCcw, Sparkles, Timer, Trash2, X } from 'lucide-react'
import { useRodar } from '../../../../mundo-comum'
import { META_DADOS } from '@/lib/estudos-importar'
import { corrigir, cronometro, erradas, lerQuizzes, mapaDeErros, TIPOS_Q, type Questao, type QuestaoNova, type TipoQ } from '@/lib/estudos-simulado'
import type { RespostaSalva, Simulado } from '../../../dados'
import { TopoEstudos, estiloH } from '../../../comum'
import { apagarQuestao, apagarSimulado, aprovarQuestoes, criarSimulado, gerarQuestoes, importarQuizzes, salvarQuestao, terminarSimulado } from '../../../acoes-simulados'

type Props = { curso: { id: string; titulo: string; matiz: number }; pronto: boolean; questoes: Questao[]; simulados: Simulado[]; respostas: RespostaSalva[]; sequencia: number; aberto: string | null }
const dataTxt = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const temaDe = (q: Pick<Questao, 'tema'>) => q.tema || 'Sem tema'

export function TelaSimulados(p: Props) {
  const sim = p.aberto ? p.simulados.find(s => s.id === p.aberto) ?? null : null
  return (
    <main className="es" data-faixa="estudos" style={estiloH(p.curso.matiz)}>
      <TopoEstudos atual={p.curso.id} sequencia={p.sequencia} />
      <div className="es-heroi"><div className="w" style={{ paddingTop: 36, paddingBottom: 30 }}>
        <Link href={sim ? `/estudos/curso/${p.curso.id}/simulados` : `/estudos/curso/${p.curso.id}`} className="es-volta"><ChevronLeft size={16} />{sim ? 'Simulados' : p.curso.titulo}</Link>
        <h1>{sim ? sim.titulo : 'Simulados'}</h1>
        {!sim && <p className="es-desc" style={{ color: '#cfd5d9', margin: '8px 0 0' }}>{p.curso.titulo}</p>}
      </div></div>
      <div className="w es-sim">
        {!p.pronto ? <div className="es-vazio"><b>Falta um passo</b>Rode a migração <code>0037_estudos_simulados.sql</code> no Supabase para os simulados funcionarem.</div>
          : sim ? (sim.terminado_em ? <Resultado {...p} sim={sim} /> : <Prova {...p} sim={sim} />)
          : <Painel {...p} />}
      </div>
    </main>
  )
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

  return (
    <>
      <section className="es-sim-novo">
        <h2 className="es-h2">Novo simulado</h2>
        {aprovadas.length === 0 ? <p className="muted">Ainda não há questões aprovadas. Escreva, importe ou peça ao Gemini abaixo.</p> : (
          <form className="es-sim-form" onSubmit={e => { e.preventDefault(); comecar({ curso_id: curso.id, n: novo.n, tema: novo.tema || null, tempo_min: novo.tempo || null }) }}>
            <label><span>Questões</span><select value={novo.n} onChange={e => setNovo({ ...novo, n: Number(e.target.value) })}>
              {[5, 10, 20, 30, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
            <label><span>Tema</span><select value={novo.tema} onChange={e => setNovo({ ...novo, tema: e.target.value })}>
              <option value="">Todos ({aprovadas.length})</option>{temas.map(t => <option key={t} value={t}>{t} ({aprovadas.filter(q => temaDe(q) === t).length})</option>)}</select></label>
            <label><span>Tempo</span><select value={novo.tempo} onChange={e => setNovo({ ...novo, tempo: Number(e.target.value) })}>
              <option value={0}>Sem limite</option>{[10, 15, 30, 45, 60, 90, 120, 180, 240].map(m => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}</select></label>
            <button className="btn-t" disabled={ocupado}><Timer size={16} />Começar</button>
          </form>
        )}
      </section>

      {mapa.length > 0 && (
        <section>
          <h2 className="es-h2">Mapa de erros<span>{erradasHoje.length > 0 && <button className="btn-t cont peq" disabled={ocupado} onClick={() => comecar({ curso_id: curso.id, n: 0, tema: null, tempo_min: null, ids: erradasHoje })}><RotateCcw size={15} />Refazer as {erradasHoje.length} que errei</button>}</span></h2>
          <p className="muted">Pela última vez que você respondeu cada questão.</p>
          <Mapa mapa={mapa} />
        </section>
      )}

      {simulados.length > 0 && (
        <section>
          <h2 className="es-h2">Histórico</h2>
          <ul className="es-sim-hist">{simulados.map(s => (
            <li key={s.id}>
              <Link href={`/estudos/curso/${curso.id}/simulados?s=${s.id}`}><b>{s.titulo}</b><span className="muted">{dataTxt(s.iniciado_em)}</span></Link>
              <span className="nota">{s.terminado_em ? `${s.certas}/${s.total} · ${Math.round(s.certas / Math.max(1, s.total) * 100)}%` : 'em andamento'}</span>
              <button className="es-icone" aria-label="Apagar simulado" onClick={() => confirm('Apagar este simulado e as respostas dele?') && rodar(() => apagarSimulado(s.id))}><Trash2 size={15} /></button>
            </li>))}</ul>
        </section>
      )}

      <section>
        <h2 className="es-h2">Banco de questões<span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn-t cont peq" onClick={() => setEditando('nova')}><Plus size={15} />Nova questão</button>
          <button className="btn-t cont peq" disabled={ocupado} onClick={() => rodar(async () => { const r = await gerarQuestoes(curso.id); return r.erro ? r : (avisar(`${r.novas} questões do Gemini em rascunho. Revise abaixo.`), r) })}>
            <Sparkles size={15} />{ocupado ? 'Gerando…' : 'Gerar com o Gemini'}</button>
          <label className={`btn-t cont peq${importando ? ' ocupado' : ''}`} title="Os arquivos .json da pasta quizzes do Trilhas"><FileUp size={15} />{importando ? 'Importando…' : 'Importar quizzes do Trilhas'}
            <input type="file" accept=".json,application/json" multiple hidden disabled={importando} onChange={e => { importar(e.target.files); e.target.value = '' }} /></label>
        </span></h2>
        <p className="muted">{aprovadas.length} aprovadas{rascunhos.length ? ` · ${rascunhos.length} rascunhos do Gemini` : ''}. O Gemini lê só as suas notas e grifos deste curso.</p>

        {editando && <FormQuestao q={editando === 'nova' ? null : editando} temas={temas} fechar={() => setEditando(null)}
          salvar={d => rodar(() => salvarQuestao(curso.id, d), 'Questão guardada', () => setEditando(null))} />}

        {rascunhos.length > 0 && <div className="es-sim-rasc">
          <h3><Sparkles size={15} />Rascunhos do Gemini<button className="btn-t peq" onClick={() => rodar(() => aprovarQuestoes(curso.id), 'Aprovadas')}>Aprovar todas</button></h3>
          {rascunhos.map(q => <ItemQuestao key={q.id} q={q} editar={() => setEditando(q)} apagar={() => rodar(() => apagarQuestao(q.id))} aprovar={() => rodar(() => aprovarQuestoes(curso.id, q.id))} />)}
        </div>}

        {aprovadas.length > 0 && <>
          <div className="es-filtros" style={{ marginTop: 14 }}><select value={filtro} onChange={e => setFiltro(e.target.value)} aria-label="Tema">
            <option value="">Todos os temas</option>{temas.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
          <div className="es-sim-banco">{aprovadas.filter(q => !filtro || temaDe(q) === filtro).slice(0, 200).map(q =>
            <ItemQuestao key={q.id} q={q} editar={() => setEditando(q)} apagar={() => confirm('Apagar a questão?') && rodar(() => apagarQuestao(q.id))} />)}</div>
        </>}
      </section>
    </>
  )
}

function Mapa({ mapa }: { mapa: ReturnType<typeof mapaDeErros> }) {
  return (
    <div className="es-sim-mapa">{mapa.map(t => (
      <div key={t.tema}><span className="t">{t.tema}</span>
        <span className="barra-t"><i style={{ width: `${t.pct}%`, background: t.pct < 50 ? '#d93025' : t.pct < 75 ? '#f29900' : undefined }} /></span>
        <span className="n">{t.certas}/{t.total} · {t.pct}%</span></div>))}</div>
  )
}

function ItemQuestao({ q, editar, apagar, aprovar }: { q: Questao; editar: () => void; apagar: () => void; aprovar?: () => void }) {
  return (
    <div className="es-sim-q">
      <div><small>{TIPOS_Q[q.tipo]} · {temaDe(q)}{q.origem !== 'voce' ? ` · ${q.origem === 'gemini' ? 'Gemini' : 'Trilhas'}` : ''}</small>
        <p>{q.enunciado}</p>
        {q.tipo === 'multipla' && <ol type="A">{q.opcoes.map((o, i) => <li key={i} className={String(i) === q.resposta ? 'certa' : ''}>{o}</li>)}</ol>}
        {q.tipo !== 'multipla' && q.resposta && <p className="resp">Resposta: {q.tipo === 'vf' ? (q.resposta === 'v' ? 'Verdadeiro' : 'Falso') : q.resposta}</p>}
      </div>
      <span className="acoes">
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
      <div className="lin"><button className="btn-t peq">Guardar</button><button type="button" className="btn-t cont peq" onClick={fechar}>Cancelar</button></div>
    </form>
  )
}

// ---------- A prova ----------

type Marcada = { resposta: string; certa?: boolean | null; vista?: boolean }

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
  if (!q) return <p className="muted">As questões deste simulado foram apagadas. <Link href={`/estudos/curso/${curso.id}/simulados`}>Voltar</Link></p>
  const m = marc[q.id] ?? { resposta: '' }
  const marcar = (d: Partial<Marcada>) => setMarc({ ...marc, [q.id]: { ...m, ...d } })
  const respondidas = lista.filter(x => (marc[x.id]?.resposta ?? '').trim()).length
  const autoavaliar = q.tipo === 'aberta' || q.tipo === 'ensaio'

  return (
    <div className="es-prova">
      <div className="es-prova-topo">
        <span><b>{i + 1}</b> de {lista.length} · {respondidas} respondidas</span>
        <span className={`relogio${restam != null && restam < 60 ? ' fim' : ''}`}><Timer size={16} />{restam != null ? cronometro(restam) : cronometro(passados)}</span>
        <button className="btn-t peq" disabled={ocupado} onClick={() => (respondidas === lista.length || confirm(`Faltam ${lista.length - respondidas} questões. Entregar assim?`)) && terminar()}>Entregar</button>
      </div>
      <div className="es-prova-nums">{lista.map((x, k) => <button key={x.id} aria-current={k === i ? 'true' : undefined} className={(marc[x.id]?.resposta ?? '').trim() ? 'feita' : ''} onClick={() => setI(k)}>{k + 1}</button>)}</div>
      <article className="es-prova-q">
        <small>{TIPOS_Q[q.tipo]} · {temaDe(q)}</small>
        <p className="enun">{q.enunciado}</p>
        {q.tipo === 'multipla' && <div className="ops">{q.opcoes.map((o, k) => (
          <label key={k} className={m.resposta === String(k) ? 'sel' : ''}><input type="radio" name={q.id} checked={m.resposta === String(k)} onChange={() => marcar({ resposta: String(k) })} /><b>{'ABCDEFGH'[k]}</b>{o}</label>))}</div>}
        {q.tipo === 'vf' && <div className="ops vf">{(['v', 'f'] as const).map(v => (
          <label key={v} className={m.resposta === v ? 'sel' : ''}><input type="radio" name={q.id} checked={m.resposta === v} onChange={() => marcar({ resposta: v })} />{v === 'v' ? 'Verdadeiro' : 'Falso'}</label>))}</div>}
        {q.tipo === 'numerica' && <input className="num" value={m.resposta} onChange={e => marcar({ resposta: e.target.value })} placeholder="Sua resposta" inputMode="decimal" />}
        {autoavaliar && <>
          <textarea value={m.resposta} onChange={e => marcar({ resposta: e.target.value })} rows={q.tipo === 'ensaio' ? 10 : 4} placeholder="Sua resposta" />
          {!m.vista ? <button className="btn-t cont peq" disabled={!m.resposta.trim()} onClick={() => marcar({ vista: true })}>Comparar com a esperada</button> : (
            <div className="es-prova-auto">
              <p><b>Esperada:</b> {q.resposta || 'sem resposta esperada'}</p>
              <span>Você acertou?</span>
              <button className={`btn-t peq${m.certa === true ? '' : ' cont'}`} onClick={() => marcar({ certa: true })}><Check size={15} />Acertei</button>
              <button className={`btn-t peq${m.certa === false ? '' : ' cont'}`} onClick={() => marcar({ certa: false })}><X size={15} />Errei</button>
            </div>)}
        </>}
      </article>
      <div className="es-prova-nav">
        <button className="btn-t cont peq" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft size={16} />Anterior</button>
        {i < lista.length - 1 && <button className="btn-t peq" onClick={() => setI(i + 1)}>Próxima<ChevronRight size={16} /></button>}
      </div>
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
  const pct = Math.round(sim.certas / Math.max(1, sim.total) * 100)
  return (
    <>
      <div className="es-sim-placar">
        <span className="pct">{pct}%</span>
        <span><b>{sim.certas} de {sim.total}</b> certas{sim.segundos ? ` · ${cronometro(sim.segundos)}` : ''}{minhas.some(r => r.certa == null) ? ' · sem autoavaliação não conta' : ''}</span>
        {errei.length > 0 && <button className="btn-t peq" disabled={ocupado} onClick={() => rodar(async () => {
          const r = await criarSimulado({ curso_id: curso.id, n: 0, tema: null, tempo_min: null, ids: errei })
          if (r.id) router.push(`/estudos/curso/${curso.id}/simulados?s=${r.id}`)
          return r
        })}><RotateCcw size={15} />Refazer as {errei.length} que errei</button>}
      </div>
      {mapa.length > 0 && <><h2 className="es-h2">Por tema</h2><Mapa mapa={mapa} /></>}
      <h2 className="es-h2">Questões</h2>
      <div className="es-sim-banco">{sim.questoes.map((id, k) => {
        const q = porId.get(id), r = minhas.find(x => x.questao_id === id)
        if (!q) return null
        const certa = r?.certa ?? (r ? corrigir(q, r.resposta) : false)
        const txt = (v: string) => q.tipo === 'multipla' ? (q.opcoes[Number(v)] != null && v !== '' ? `${'ABCDEFGH'[Number(v)]}) ${q.opcoes[Number(v)]}` : '—') : q.tipo === 'vf' ? (v === 'v' ? 'Verdadeiro' : v === 'f' ? 'Falso' : '—') : v || '—'
        return (
          <div key={id} className={`es-sim-q ${certa === true ? 'ok' : certa === false ? 'erro' : ''}`}>
            <div><small>{k + 1} · {TIPOS_Q[q.tipo]} · {temaDe(q)} · {certa === true ? 'certa' : certa === false ? 'errada' : 'sem autoavaliação'}</small>
              <p>{q.enunciado}</p>
              <p className="resp">Sua: {txt(r?.resposta ?? '')}{certa !== true && q.resposta ? <> · Certa: {txt(q.resposta)}</> : null}</p>
              {q.explicacao && <p className="muted">{q.explicacao}</p>}
            </div>
          </div>)
      })}</div>
    </>
  )
}
