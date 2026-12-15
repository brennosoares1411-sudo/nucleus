'use client'
// Montar treino com IA, em 3 passos visuais: 1) a semana (arrastar blocos para os dias), 2) você (objetivo, mapa do corpo,
// exercícios que gosta e não gosta), 3) a IA monta e você arruma (arrastar exercícios entre rotinas, séries e reps) → Hevy.
// Arrastar usa pointer events (mouse e dedo); tocar também funciona: toque no bloco e depois no dia.
import { useMemo, useRef, useState, useTransition } from 'react'
import { ArrowLeftRight, Brain, ClipboardCopy, Database, Dumbbell, HeartPulse, Minus, Plus, Send, Sparkles, ThumbsDown, ThumbsUp, Trash2, Wand2, X } from 'lucide-react'
import { NOME_ZONA, ZONAS, zonaDe, type Zona } from '@/lib/treino'
import { PREF_VAZIA, type Plano, type PrefTreino } from '@/lib/treino-ia'
import { inventarioDe, type ModeloEx, type PrefTreinoPlano } from '@/lib/treino-plano'
import type { DadosTreino } from '@/lib/treino-dados'
import { BLOCOS, CICLO, DIAS_SEMANA, MODELOS, blocoDe, lerMontar, letras, minutosDe, moverEx, mudarEx, paraPref, tirarEx, type EstadoMusculo, type Montar, type Pos } from '@/lib/treino-montar'
import { useItens } from '../itens'
import { feitosDe } from './hoje'
import { DialogoTrocar } from './trocar'
import { gerarPlano, lerRespostaColada, mandarProHevy, montarPedido } from './acoes'
import './montar.css'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

// ---------- Arrastar (mouse e dedo) ----------
type Fantasma = { rotulo: string; cor: string; x: number; y: number }
function useArrasto() {
  const [fantasma, setFantasma] = useState<Fantasma | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const moveu = useRef(false)
  /** Liga no onPointerDown. Ao soltar sobre um elemento com data-solta, chama soltar(valor do data-solta). */
  const pegar = (rotulo: string, cor: string, soltar: (alvo: string) => void) => (e: React.PointerEvent) => {
    if (e.button > 0) return
    const x0 = e.clientX, y0 = e.clientY
    moveu.current = false
    const alvo = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-solta]')?.dataset.solta ?? null
    const mover = (ev: PointerEvent) => {
      if (!moveu.current && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7) return
      moveu.current = true
      setFantasma({ rotulo, cor, x: ev.clientX, y: ev.clientY }); setSobre(alvo(ev.clientX, ev.clientY))
    }
    const fim = (ev: PointerEvent) => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', fim); removeEventListener('pointercancel', fim)
      setFantasma(null); setSobre(null)
      if (moveu.current && ev.type === 'pointerup') { const a = alvo(ev.clientX, ev.clientY); if (a) soltar(a) }
    }
    addEventListener('pointermove', mover); addEventListener('pointerup', fim); addEventListener('pointercancel', fim)
  }
  /** Para onClick: ignora o clique que vem logo depois de um arrasto. */
  const tocou = (f: () => void) => () => { if (moveu.current) { moveu.current = false; return } f() }
  const desenho = fantasma && <div className="mt-fantasma" style={{ left: fantasma.x, top: fantasma.y, '--bc': fantasma.cor } as React.CSSProperties}>{fantasma.rotulo}</div>
  return { pegar, tocou, sobre, desenho }
}

export function MontarTreino({ inicial, catalogo, dados }: { inicial: Partial<PrefTreino> & PrefTreinoPlano; catalogo: ModeloEx[]; dados: DadosTreino | null }) {
  const { avisar } = useItens()
  const [passo, setPasso] = useState(1)
  const [pref, setPref] = useState<PrefTreino>({ ...PREF_VAZIA, ...inicial })
  const [m, setM] = useState<Montar>(() => lerMontar(inicial.montar))
  const [plano, setPlano] = useState<Plano | null>(null)
  const [prompt, setPrompt] = useState('')
  const [falhou, setFalhou] = useState(false)
  const [colado, setColado] = useState('')
  const [enviado, setEnviado] = useState('')
  const [ocupado, iniciar] = useTransition()
  const arr = useArrasto()
  const feitos = useMemo(() => feitosDe(dados), [dados])
  const inventario = useMemo(() => inventarioDe(inicial), [inicial])
  const pedido = (): PrefTreino => ({ ...paraPref(m, pref), montar: m })

  const gerar = (variar: boolean) => iniciar(async () => {
    setEnviado('')
    const p = await montarPedido(pedido())
    if (p.erro || !p.prompt) return avisar(p.erro ?? 'Não deu para montar o pedido.')
    setPrompt(p.prompt)
    const r = await gerarPlano(p.prompt, variar)
    if (r.erro || !r.plano) { setFalhou(true); return avisar(`A IA falhou: ${r.erro}. Use "Copiar prompt".`) }
    setFalhou(false); setPlano(r.plano)
  })
  const copiar = () => iniciar(async () => {
    const p = (await montarPedido(pedido())).prompt
    if (!p) return avisar('Não deu para montar o pedido.')
    setPrompt(p); await navigator.clipboard.writeText(p); setFalhou(true); avisar('Prompt copiado. Cole em outra IA e traga a resposta.')
  })
  const lerColado = () => iniciar(async () => { const r = await lerRespostaColada(colado); if (r.erro || !r.plano) return avisar(r.erro ?? 'Não entendi a resposta.'); setPlano(r.plano) })
  const enviar = () => plano && iniciar(async () => {
    const r = await mandarProHevy(plano)
    if (r.erro) return avisar(r.erro)
    setEnviado(`${r.n} rotinas na pasta "${r.pasta}" do Hevy.${r.letras ? ` Plano ligado: ${r.letras}.` : ''}`)
  })

  const PASSOS = ['Sua semana', 'Você', 'A IA monta']
  return (
    <div className="mt">
      <ol className="mt-passos">{PASSOS.map((n, i) => <li key={n}><button aria-current={passo === i + 1 ? 'step' : undefined} className={passo > i + 1 ? 'feito' : ''} onClick={() => setPasso(i + 1)}><b>{i + 1}</b>{n}</button></li>)}</ol>
      {passo === 1 && <PassoSemana m={m} setM={setM} pref={pref} setPref={setPref} arr={arr} />}
      {passo === 2 && <PassoVoce m={m} setM={setM} pref={pref} setPref={setPref} arr={arr} catalogo={catalogo} dados={dados} />}
      {passo === 3 && <>
        <ComoAIaMonta m={m} pref={pedido()} dados={dados} inventario={inventario.size} />
        <div className="mt-acoes">
          <button className="botao" disabled={ocupado} onClick={() => gerar(Boolean(plano))}><Wand2 size={17} />{ocupado ? 'Montando…' : plano ? 'Gerar de novo' : 'Montar treino'}</button>
          <button className="botao secundario" disabled={ocupado} onClick={copiar}><ClipboardCopy size={16} />Copiar prompt</button>
        </div>
        {falhou && <div className="mu-bloco"><div className="mu-rot">Resposta de outra IA</div>
          <p className="mu-suave">Cole o prompt em outra IA e cole aqui o que ela responder (o JSON).</p>
          <textarea className="mu-in" rows={5} value={colado} onChange={e => setColado(e.target.value)} placeholder='{"resumo": "...", "rotinas": [...]}' />
          <div className="mu-acoes"><button className="botao" disabled={ocupado || !colado.trim()} onClick={lerColado}>Ler resposta</button></div></div>}
        {plano && <Quadro plano={plano} setPlano={setPlano} arr={arr} catalogo={catalogo} feitos={feitos} inventario={inventario} />}
        {plano && <div className="mt-acoes">
          <button className="botao" disabled={ocupado || Boolean(enviado)} onClick={enviar}><Send size={16} />{enviado ? 'Enviado' : 'Mandar pro Hevy'}</button>
          {enviado && <p className="mensagem">{enviado} Abra o Hevy › Treino para ver.</p>}
        </div>}
        {prompt && <details className="mt-prompt"><summary>Ver o pedido que foi para a IA</summary><pre>{prompt.split('Exercícios disponíveis')[0]}…(lista de exercícios do catálogo)</pre></details>}
      </>}
      {passo < 3 && <div className="mt-acoes mt-seguir"><button className="botao" onClick={() => { setPasso(passo + 1); scrollTo({ top: 0, behavior: 'smooth' }) }}>Continuar</button></div>}
      {arr.desenho}
    </div>
  )
}

type Arr = ReturnType<typeof useArrasto>
type PassoProps = { m: Montar; setM: React.Dispatch<React.SetStateAction<Montar>>; pref: PrefTreino; setPref: React.Dispatch<React.SetStateAction<PrefTreino>>; arr: Arr }

// ---------- 1. Semana ----------
function PassoSemana({ m, setM, pref, setPref, arr }: PassoProps) {
  const [pincel, setPincel] = useState<string | null | undefined>(undefined) // undefined = nenhum; null = descanso
  const ls = letras(m.semana)
  const letraDe = (id: string | null) => ls.find(l => l.bloco.id === id)?.letra
  const porNoDia = (i: number, id: string | null) => setM(x => ({ ...x, semana: { ...x.semana, dias: x.semana.dias.map((d, j) => j === i ? id : d) } }))
  const trocarDias = (a: number, b: number) => setM(x => { const d = [...x.semana.dias], c = [...x.semana.cardio]; [d[a], d[b]] = [d[b], d[a]]; [c[a], c[b]] = [c[b], c[a]]; return { ...x, semana: { dias: d, cardio: c } } })
  const soltarBloco = (id: string | null) => (alvo: string) => { if (alvo.startsWith('dia:')) porNoDia(Number(alvo.slice(4)), id) }
  const treinos = m.semana.dias.filter(d => d && d !== 'cardio').length

  return (
    <section className="mt-sec">
      <div className="mt-cab"><h3 className="titulo">Monte sua semana</h3><p className="mu-suave">Arraste um bloco para o dia (ou toque no bloco e depois no dia). Arraste um dia sobre outro para trocar.</p></div>
      <div className="mt-modelos"><span className="mu-suave">Começar de um modelo:</span>{MODELOS.map(md => <button key={md.nome} className="mu-chip" onClick={() => setM(x => ({ ...x, semana: { dias: [...md.dias], cardio: Array(7).fill(false) } }))}>{md.nome}</button>)}</div>
      <div className="mt-paleta">
        {BLOCOS.map(b => <button key={b.id} className="mt-bloco" style={{ '--bc': b.cor } as React.CSSProperties} aria-pressed={pincel === b.id}
          onPointerDown={arr.pegar(b.nome, b.cor, soltarBloco(b.id))} onClick={arr.tocou(() => setPincel(pincel === b.id ? undefined : b.id))}>{b.nome}</button>)}
        <button className="mt-bloco descanso" aria-pressed={pincel === null} onPointerDown={arr.pegar('Descanso', '#8a8a90', soltarBloco(null))} onClick={arr.tocou(() => setPincel(pincel === null ? undefined : null))}>Descanso</button>
      </div>
      <div className="mt-semana">
        {DIAS_SEMANA.map((d, i) => { const b = blocoDe(m.semana.dias[i]), l = letraDe(m.semana.dias[i])
          return <div key={d} data-solta={`dia:${i}`} className={`mt-dia${b ? ' cheio' : ''}${arr.sobre === `dia:${i}` ? ' sobre' : ''}${pincel !== undefined ? ' pintar' : ''}`} style={{ '--bc': b?.cor ?? 'transparent' } as React.CSSProperties}
            onClick={arr.tocou(() => { if (pincel !== undefined) porNoDia(i, pincel) })}
            onPointerDown={b ? arr.pegar(`${d} · ${b.nome}`, b.cor, a => { if (a.startsWith('dia:') && Number(a.slice(4)) !== i) trocarDias(i, Number(a.slice(4))) }) : undefined}>
            <small>{d}</small>
            {b ? <><b className="mt-letra">{l ?? '♥'}</b><span>{b.nome}</span></> : <span className="mt-livre">descanso</span>}
            <button className="mt-cardio" aria-pressed={m.semana.cardio[i]} title="Cardio no fim" aria-label={`Cardio na ${d}`}
              onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); setM(x => ({ ...x, semana: { ...x.semana, cardio: x.semana.cardio.map((c, j) => j === i ? !c : c) } })) }}><HeartPulse size={14} /></button>
            {b && <button className="mt-limpar" aria-label={`Descanso na ${d}`} onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); porNoDia(i, null) }}><X size={13} /></button>}
          </div> })}
      </div>
      <div className="mt-resumo">
        <span><b>{treinos}</b> treinos por semana</span>
        <span>{ls.length ? <>rotinas {ls.map(l => <i key={l.letra} style={{ '--bc': l.bloco.cor } as React.CSSProperties}>{l.letra}</i>)} giram nos dias</> : 'escolha ao menos um bloco'}</span>
      </div>
      <div className="mt-reguas">
        <label><span>Cada treino <b>{pref.minutos} min</b></span><input type="range" min={20} max={120} step={5} value={pref.minutos} onChange={e => setPref(p => ({ ...p, minutos: e.target.value }))} /></label>
        <label><span>Cardio <b>{m.cardioMin} min</b> nos dias com <HeartPulse size={13} /></span><input type="range" min={5} max={60} step={5} value={m.cardioMin} onChange={e => setM(x => ({ ...x, cardioMin: Number(e.target.value) }))} /></label>
      </div>
    </section>
  )
}

// ---------- 2. Você ----------
const OBJETIVOS: [string, string][] = [['Hipertrofia', 'ganhar músculo'], ['Força', 'carga maior, menos reps'], ['Emagrecer', 'mais gasto, descanso curto'], ['Condicionamento', 'fôlego e resistência'], ['Manutenção', 'manter o que tem']]
const LOCAIS = ['Academia completa', 'Academia do condomínio', 'Em casa (halteres)', 'Em casa (sem equipamento)']
const ROT_ESTADO: Record<EstadoMusculo, string> = { priorizar: 'priorizar', poupar: 'poupar', dor: 'dor' }
const ret = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`
const ovl = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`
const FRENTE: [Zona, string][] = [['ombros', ovl(58, 94, 19, 16)], ['ombros', ovl(142, 94, 19, 16)], ['peito', ret(68, 80, 64, 40, 14)], ['biceps', ret(30, 112, 20, 50, 10)], ['biceps', ret(150, 112, 20, 50, 10)],
  ['abdomen', ret(76, 124, 48, 62, 14)], ['quadriceps', ret(64, 196, 32, 110, 16)], ['quadriceps', ret(104, 196, 32, 110, 16)], ['panturrilha', ret(68, 316, 24, 80, 12)], ['panturrilha', ret(108, 316, 24, 80, 12)]]
const COSTAS: [Zona, string][] = [['ombros', ovl(58, 94, 19, 16)], ['ombros', ovl(142, 94, 19, 16)], ['costas', ret(66, 80, 68, 76, 16)], ['triceps', ret(30, 112, 20, 50, 10)], ['triceps', ret(150, 112, 20, 50, 10)],
  ['gluteos', ret(66, 160, 68, 44, 18)], ['posteriores', ret(64, 210, 32, 96, 16)], ['posteriores', ret(104, 210, 32, 96, 16)], ['panturrilha', ret(68, 316, 24, 80, 12)], ['panturrilha', ret(108, 316, 24, 80, 12)]]

function PassoVoce({ m, setM, pref, setPref, arr, catalogo, dados }: PassoProps & { catalogo: ModeloEx[]; dados: DadosTreino | null }) {
  const [busca, setBusca] = useState('')
  const girar = (z: Zona) => setM(x => { const e = CICLO[(CICLO.indexOf(x.musculos[z] ?? null) + 1) % CICLO.length]; const mu = { ...x.musculos }; if (e) mu[z] = e; else delete mu[z]; return { ...x, musculos: mu } })
  const frequentes = (dados?.exercicios ?? []).slice().sort((a, b) => b.vezes - a.vezes).slice(0, 14).map(e => e.nome)
  const achados = busca.trim().length < 2 ? [] : catalogo.filter(c => norm(c.nome).includes(norm(busca.trim()))).slice(0, 14).map(c => c.nome)
  const fonte = [...new Set(achados.length ? achados : frequentes)].filter(n => !m.gosta.includes(n) && !m.nao_gosta.includes(n))
  const por = (nome: string, lista: 'gosta' | 'nao_gosta') => setM(x => ({ ...x, gosta: x.gosta.filter(n => n !== nome), nao_gosta: x.nao_gosta.filter(n => n !== nome), [lista]: [...x[lista].filter(n => n !== nome), nome] }))
  const tirar = (nome: string) => setM(x => ({ ...x, gosta: x.gosta.filter(n => n !== nome), nao_gosta: x.nao_gosta.filter(n => n !== nome) }))
  const soltarEx = (nome: string) => (alvo: string) => alvo === 'gosta' || alvo === 'nao_gosta' ? por(nome, alvo) : alvo === 'fonte' ? tirar(nome) : undefined
  const chip = (nome: string, cor: string, extra?: React.ReactNode) => <span key={nome} className="mt-ex-chip" onPointerDown={arr.pegar(nome, cor, soltarEx(nome))}>{nome}{extra}</span>
  const figura = (lado: string, formas: [Zona, string][]) => (
    <svg className="mt-figura" viewBox="0 0 200 420" role="group" aria-label={lado}><text x="100" y="14">{lado.toUpperCase()}</text><circle className="cabeca" cx="100" cy="46" r="20" />
      {formas.map(([z, d], k) => <path key={k} d={d} className="mt-m" data-e={m.musculos[z] ?? ''} role="button" tabIndex={0} aria-label={`${NOME_ZONA[z]}: ${m.musculos[z] ?? 'normal'}`}
        onClick={() => girar(z)} onKeyDown={e => e.key === 'Enter' && girar(z)}><title>{NOME_ZONA[z]}</title></path>)}</svg>
  )
  return (
    <section className="mt-sec">
      <div className="mt-cab"><h3 className="titulo">Objetivo</h3></div>
      <div className="mt-objetivos">{OBJETIVOS.map(([o, d]) => <button key={o} aria-pressed={pref.objetivo === o} onClick={() => setPref(p => ({ ...p, objetivo: o }))}><b>{o}</b><small>{d}</small></button>)}</div>
      <div className="mt-locais">{LOCAIS.map(l => <button key={l} className="mu-chip" aria-pressed={pref.local === l} onClick={() => setPref(p => ({ ...p, local: l }))}>{l}</button>)}</div>

      <div className="mt-duas">
        <div>
          <div className="mt-cab"><h3 className="titulo">Músculos</h3><p className="mu-suave">Toque para mudar: normal → priorizar → poupar → dor.</p></div>
          <div className="mt-figuras">{figura('Frente', FRENTE)}{figura('Costas', COSTAS)}</div>
          <div className="mt-leg">{(['priorizar', 'poupar', 'dor'] as EstadoMusculo[]).map(e => <span key={e} data-e={e}><i />{ROT_ESTADO[e]}{ZONAS.filter(z => m.musculos[z] === e).length ? `: ${ZONAS.filter(z => m.musculos[z] === e).map(z => NOME_ZONA[z]).join(', ')}` : ''}</span>)}</div>
        </div>
        <div>
          <div className="mt-cab"><h3 className="titulo">Exercícios</h3><p className="mu-suave">Arraste para “Gosto” ou “Não gosto”, ou use os botões.</p></div>
          <input className="mu-in" placeholder="Buscar no catálogo do Hevy" value={busca} onChange={e => setBusca(e.target.value)} />
          <div className="mt-fonte" data-solta="fonte"><small className="mu-suave">{achados.length ? 'Do catálogo' : frequentes.length ? 'Seus mais feitos' : 'Busque um exercício'}</small>
            {fonte.map(n => chip(n, '#8a8a90', <><button aria-label={`Gosto de ${n}`} onPointerDown={e => e.stopPropagation()} onClick={() => por(n, 'gosta')}><ThumbsUp size={13} /></button>
              <button aria-label={`Não gosto de ${n}`} onPointerDown={e => e.stopPropagation()} onClick={() => por(n, 'nao_gosta')}><ThumbsDown size={13} /></button></>))}</div>
          <div className="mt-zonas">
            {(['gosta', 'nao_gosta'] as const).map(z => <div key={z} data-solta={z} className={`mt-zona ${z}${arr.sobre === z ? ' sobre' : ''}`}>
              <b>{z === 'gosta' ? <><ThumbsUp size={15} />Gosto</> : <><ThumbsDown size={15} />Não gosto (nunca entra)</>}</b>
              {m[z].map(n => chip(n, z === 'gosta' ? '#3d9a5a' : '#d9534f', <button aria-label={`Tirar ${n}`} onPointerDown={e => e.stopPropagation()} onClick={() => tirar(n)}><X size={13} /></button>))}
              {!m[z].length && <small className="mu-suave">solte aqui</small>}
            </div>)}
          </div>
          <label className="mt-obs"><span className="mu-suave">Algo mais (lesão, limitação, preferência)</span>
            <textarea className="mu-in" rows={2} value={pref.lesoes.replace(/^Dor ou desconforto em: [^.]*\.\s*/, '')} onChange={e => setPref(p => ({ ...p, lesoes: e.target.value }))} placeholder="Ex.: joelho esquerdo incomoda em agachamento profundo" /></label>
        </div>
      </div>
    </section>
  )
}

// ---------- 3. Como a IA monta ----------
function ComoAIaMonta({ m, pref, dados, inventario }: { m: Montar; pref: PrefTreino; dados: DadosTreino | null; inventario: number }) {
  const ls = letras(m.semana)
  const passos: [typeof Brain, string, React.ReactNode][] = [
    [Dumbbell, 'Suas escolhas', <>{pref.objetivo}, {pref.dias} treinos de {pref.minutos} min. Rotinas {ls.map(l => `${l.letra} (${l.bloco.nome.toLowerCase()})`).join(', ') || '—'}.{pref.prioridade && ` ${pref.prioridade[0].toUpperCase()}${pref.prioridade.slice(1)}.`}{pref.cardio && ` ${pref.cardio}.`}</>],
    [Database, 'Seu histórico do Hevy', <>{dados?.exercicios.length ?? 0} exercícios com recorde e as séries por músculo das últimas 4 semanas, para acertar carga e volume.</>],
    [ArrowLeftRight, 'Só o que dá para fazer', <>O catálogo do Hevy filtrado pelos {inventario || 'seus'} aparelhos marcados em Rotinas{m.nao_gosta.length ? `, sem ${m.nao_gosta.length} que você não gosta` : ''}.</>],
    [Brain, 'O Gemini monta', <>Recebe só isso (nomes de exercícios e números, nada pessoal) e devolve as rotinas em JSON. Exercício fora do catálogo é descartado.</>],
    [Sparkles, 'Você arruma', <>Arraste exercícios entre as rotinas, mude séries e reps, troque ou tire. Só depois vai para o Hevy.</>],
  ]
  return (
    <section className="mt-sec">
      <div className="mt-cab"><h3 className="titulo">Como a IA monta</h3></div>
      <ol className="mt-como">{passos.map(([I, t, d], i) => <li key={t}><span className="mt-como-n"><I size={18} /></span><div><b>{i + 1}. {t}</b><p>{d}</p></div></li>)}</ol>
    </section>
  )
}

// ---------- 3b. O plano, para arrumar ----------
function Quadro({ plano, setPlano, arr, catalogo, feitos, inventario }: { plano: Plano; setPlano: (p: Plano) => void; arr: Arr; catalogo: ModeloEx[]; feitos: ReturnType<typeof feitosDe>; inventario: Set<string> }) {
  const [trocar, setTrocar] = useState<{ at: Pos | null; r: number } | null>(null)
  const modelo = (id: string) => catalogo.find(c => c.template_id === id) ?? null
  const soltar = (de: Pos) => (alvo: string) => {
    const [t, r, i] = alvo.split(':')
    if (t === 'ex') setPlano(moverEx(plano, de, { r: Number(r), i: Number(i) }))
    if (t === 'col') setPlano(moverEx(plano, de, { r: Number(r), i: plano.rotinas[Number(r)].exercicios.length }))
  }
  const passo = (at: Pos, campo: 'series' | 'reps' | 'peso_kg', d: number) => {
    const e = plano.rotinas[at.r].exercicios[at.i], v = (e[campo] ?? 0) + d
    setPlano(mudarEx(plano, at, { [campo]: campo === 'series' ? Math.min(10, Math.max(1, v)) : Math.max(0, v) || null }))
  }
  const COR = ['#ff6d4d', '#4a6fd4', '#3d9a5a', '#f2b53c', '#c2557a', '#2f8f8f', '#8a5cc7']
  return (
    <section className="mt-sec">
      {plano.resumo && <p className="mt-logica"><Sparkles size={15} />{plano.resumo}</p>}
      <div className="mt-quadro">
        {plano.rotinas.map((r, k) => (
          <div key={k} className={`mt-col${arr.sobre === `col:${k}` ? ' sobre' : ''}`} data-solta={`col:${k}`} style={{ '--bc': COR[k % COR.length] } as React.CSSProperties}>
            <header><b>{r.titulo}</b><small>{r.exercicios.length} exercícios · ~{minutosDe(r)} min</small></header>
            {r.exercicios.map((e, i) => { const at = { r: k, i }, z = zonaDe(modelo(e.template_id)?.musculo ?? null)
              return <div key={`${e.template_id}${i}`} data-solta={`ex:${k}:${i}`} className={`mt-card${arr.sobre === `ex:${k}:${i}` ? ' sobre' : ''}`}>
                <div className="mt-card-cab" onPointerDown={arr.pegar(e.nome, COR[k % COR.length], soltar(at))}>
                  <span><b>{e.nome}</b><small>{[z && NOME_ZONA[z], e.nota].filter(Boolean).join(' · ')}</small></span>
                </div>
                {e.minutos ? <div className="mt-num"><span>{e.minutos} min</span></div> : <div className="mt-num">
                  {([['series', 'séries'], ['reps', 'reps'], ['peso_kg', 'kg']] as const).map(([c, n]) => <span key={c}>
                    <button aria-label={`Menos ${n}`} onClick={() => passo(at, c, c === 'peso_kg' ? -2.5 : -1)}><Minus size={12} /></button>
                    <b>{e[c] ?? '—'}</b><small>{n}</small>
                    <button aria-label={`Mais ${n}`} onClick={() => passo(at, c, c === 'peso_kg' ? 2.5 : 1)}><Plus size={12} /></button></span>)}
                </div>}
                <div className="mt-card-acoes">
                  <button onClick={() => setTrocar({ at, r: k })}><ArrowLeftRight size={13} />Trocar</button>
                  <button onClick={() => setPlano(tirarEx(plano, at))} aria-label={`Tirar ${e.nome}`}><Trash2 size={13} /></button>
                </div>
              </div> })}
            <button className="mt-mais" onClick={() => setTrocar({ at: null, r: k })}><Plus size={15} />Exercício</button>
          </div>
        ))}
      </div>
      {trocar && <DialogoTrocar alvo={trocar.at ? modelo(plano.rotinas[trocar.at.r].exercicios[trocar.at.i].template_id) : null} livre catalogo={catalogo} feitos={feitos} inventario={inventario}
        titulo={trocar.at ? 'Trocar exercício' : 'Adicionar exercício'} fechar={() => setTrocar(null)}
        escolher={c => {
          if (trocar.at) setPlano(mudarEx(plano, trocar.at, { template_id: c.template_id, nome: c.nome }))
          else setPlano({ ...plano, rotinas: plano.rotinas.map((r, k) => k !== trocar.r ? r : { ...r, exercicios: [...r.exercicios, { template_id: c.template_id, nome: c.nome, series: 3, reps: 10, peso_kg: feitos.get(c.nome)?.ultima?.peso_kg ?? null, minutos: null, descanso_s: 90, nota: '' }] }) })
        }} />}
    </section>
  )
}
