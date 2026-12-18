'use client'
// Sala de teclado · a música aberta, no jeito mínimo escolhido (protótipo D, sem a sala): título, "só acordes" ou
// "acordes + melodia", cifra ou rolo, o teclado acendendo e a barra (tocar, andamento, trecho). O resto fica em "Ajustes".
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { ArrowLeft, Minus, Pause, Play, Plus, SlidersHorizontal } from 'lucide-react'
import { acordeEm, acordeFinal, COR_ESTADO, ESTADOS, janela, lerCifra, lerDuracoes, linhaDoTempo, toques as calcToques, totalDe, trechosDe, type Opcoes } from '@/lib/teclado'
import { transporTom } from '@/lib/teoria'
import { apagarMusica, mudarEstado, salvarMusica, tocou } from '../acoes'
import type { MusicaTeclado } from '../dados'
import { Rolo, Teclas, type Acesa } from './teclas'
import * as som from './som'
import '../teclado.css'

type Prefs = { modo: 'acordes' | 'melodia'; nivel: 1 | 2 | 3; arpejo: boolean; comAcordes: boolean; transp: number; facil: boolean; tempo: number
  trecho: string; contagem: boolean; metronomo: boolean; vista: 'cifra' | 'rolo'; nomes: boolean; todas: boolean }
const PADRAO: Prefs = { modo: 'acordes', nivel: 1, arpejo: false, comAcordes: true, transp: 0, facil: false, tempo: 0.8, trecho: 'tudo', contagem: true, metronomo: false, vista: 'cifra', nomes: true, todas: false }

function usePrefs(id: string) {
  const [p, setP] = useState<Prefs>(PADRAO)
  useEffect(() => { try { const s = localStorage.getItem('teclado:' + id); if (s) setP({ ...PADRAO, ...JSON.parse(s) }) } catch {} }, [id])
  const mudar = useCallback((m: Partial<Prefs>) => setP(v => { const n = { ...v, ...m }; try { localStorage.setItem('teclado:' + id, JSON.stringify(n)) } catch {} return n }), [id])
  return [p, mudar] as const
}

export function TelaTocar({ m }: { m: MusicaTeclado }) {
  const [p, mudar] = usePrefs(m.id)
  const [ajustes, setAjustes] = useState(false)
  const [tocando, setTocando] = useState(false)
  const [k, setK] = useState(-1)
  const [conta, setConta] = useState(0)
  const [acesas, setAcesas] = useState<Map<number, Acesa>>(new Map())
  const pos = useRef(0)
  const batidas = useRef<(() => number) | null>(null)
  const metro = useRef(p.metronomo), mudo = useRef({ d: false, e: false })
  const [mudoV, setMudoV] = useState({ d: false, e: false })
  const avisado = useRef(false)
  metro.current = p.metronomo

  const cifra = useMemo(() => lerCifra(m.letra), [m.letra])
  const ev = useMemo(() => linhaDoTempo(cifra.acordes, m.duracoes), [cifra, m.duracoes])
  const total = totalDe(ev, m.melodia)
  const trechos = useMemo(() => trechosDe(cifra, ev, total), [cifra, ev, total])
  const tr = trechos.find(t => t.id === p.trecho) ?? trechos[trechos.length - 1] ?? { id: 'tudo', nome: 'Inteira', ini: 0, fim: 0 }
  const temMelodia = m.melodia.length > 0
  const modo = temMelodia ? p.modo : 'acordes'
  const opcoes: Opcoes = { modo, nivel: p.nivel, arpejo: p.arpejo, comAcordes: p.comAcordes, transp: p.transp, facil: p.facil, porCompasso: m.compasso }
  const chave = JSON.stringify(opcoes)
  const lista = useMemo(() => calcToques(ev, m.melodia, opcoes), [ev, m.melodia, chave]) // eslint-disable-line react-hooks/exhaustive-deps
  const nomes = useMemo(() => ev.map(e => ({ e, nome: acordeFinal(e.acorde, p.transp, p.facil) })), [ev, p.transp, p.facil])
  const [lo, hi] = p.todas ? [36, 97] : janela(lista.filter(t => t.b >= tr.ini && t.b < tr.fim).map(t => t.n))
  const bpm = m.bpm * p.tempo

  // a cada quadro: posição, acorde atual e teclas acesas
  const quadro = useCallback((b: number) => {
    const contagem = p.contagem ? m.compasso : 0
    const x = b < contagem ? tr.ini + b - contagem : tr.ini + (b - contagem)
    pos.current = x
    setConta(x < tr.ini ? Math.ceil(tr.ini - x) : 0)
    setK(acordeEm(ev, Math.max(x, tr.ini)))
    const a = new Map<number, Acesa>()
    for (const t of lista) if (t.b <= x && x < t.b + t.d - 0.03 && t.b >= tr.ini && t.b < tr.fim && !mudo.current[t.mao]) a.set(t.n, { mao: t.mao, dedo: t.dedo })
    setAcesas(v => { const s = (mp: Map<number, Acesa>) => [...mp].map(([n, q]) => n + q.mao).join(); return s(v) === s(a) ? v : a })
  }, [p.contagem, m.compasso, tr.ini, tr.fim, ev, lista])

  useEffect(() => {
    if (!tocando) return
    let raf = 0
    const passo = () => { const f = batidas.current; if (f) quadro(f()); raf = requestAnimationFrame(passo) }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [tocando, quadro])

  // parado: mostra o começo do trecho (o primeiro acorde aceso, para preparar a mão)
  useEffect(() => {
    if (tocando) return
    pos.current = tr.ini
    setConta(0)
    setK(acordeEm(ev, tr.ini))
    const a = new Map<number, Acesa>()
    for (const t of lista) if (t.b === tr.ini || (t.b < tr.ini && tr.ini < t.b + t.d)) a.set(t.n, { mao: t.mao, dedo: t.dedo })
    setAcesas(a)
  }, [tocando, tr.ini, ev, lista])

  const comecar = useCallback(async () => {
    if (!avisado.current) { avisado.current = true; void tocou(m.id) }
    batidas.current = await som.tocar({ toques: lista, ini: tr.ini, fim: tr.fim, bpm, contagem: p.contagem ? m.compasso : 0, porCompasso: m.compasso, metronomo: metro, mudo })
    setTocando(true)
  }, [lista, tr.ini, tr.fim, bpm, p.contagem, m.compasso, m.id])
  const pausar = useCallback(() => { void som.parar(); batidas.current = null; setTocando(false) }, [])

  // mudou o que toca ou o trecho: recomeça do início do trecho
  const antes = useRef('')
  useEffect(() => {
    const agora = chave + tr.id + p.contagem
    if (tocando && antes.current && antes.current !== agora) void comecar()
    antes.current = agora
  }, [chave, tr.id, p.contagem]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tocando) void som.mudarAndamento(bpm) }, [bpm]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { void som.parar() }, [])
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.code === 'Space' && !(e.target as HTMLElement).closest('input, textarea, select, button')) { e.preventDefault(); if (tocando) pausar(); else void comecar() } }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [tocando, pausar, comecar])

  const trocarMudo = (h: 'd' | 'e') => { mudo.current = { ...mudo.current, [h]: !mudo.current[h] }; setMudoV(mudo.current) }

  return (
    <div className="tk tk-tocar">
      <header className="tk-topo">
        <Link className="tk-voltar" href="/teclado" aria-label="Voltar ao caderno"><ArrowLeft size={18} /></Link>
        <h1 className="titulo">{m.titulo}</h1>
        <button className={'botao secundario tk-aj-bt' + (ajustes ? ' on' : '')} aria-expanded={ajustes} onClick={() => setAjustes(!ajustes)}><SlidersHorizontal size={16} />Ajustes</button>
      </header>

      <div className="tk-barra-modo">
        <div className="tk-modo" role="tablist" aria-label="O que toca">
          <button role="tab" aria-selected={modo === 'acordes'} className={modo === 'acordes' ? 'on' : ''} onClick={() => mudar({ modo: 'acordes' })}>Só acordes</button>
          <button role="tab" aria-selected={modo === 'melodia'} className={modo === 'melodia' ? 'on' : ''} disabled={!temMelodia} title={temMelodia ? undefined : 'Esta música ainda não tem melodia'} onClick={() => mudar({ modo: 'melodia' })}>Acordes + melodia</button>
        </div>
        <div className="tk-seg" role="tablist" aria-label="Vista">
          {(['cifra', 'rolo'] as const).map(v => <button key={v} role="tab" aria-selected={p.vista === v} className={p.vista === v ? 'on' : ''} onClick={() => mudar({ vista: v })}>{v === 'cifra' ? 'Cifra' : 'Rolo'}</button>)}
        </div>
      </div>

      <div className="tk-palco">
        <div className="tk-vista">
          {p.vista === 'cifra'
            ? <Cifra cifra={cifra} nomes={nomes.map(x => x.nome)} k={k} />
            : <Rolo lo={lo} hi={hi} toques={lista} eventos={nomes} nomes={p.nomes} pos={pos} ini={tr.ini} fim={tr.fim} porCompasso={m.compasso} />}
          {conta > 0 && <div className="tk-conta" aria-live="assertive">{conta}</div>}
          {!cifra.acordes.length && <div className="tk-vazio"><b>Sem acordes ainda.</b> Abra “Ajustes” e cole a cifra.</div>}
        </div>
        <Teclas lo={lo} hi={hi} acesas={acesas} nomes={p.nomes} aoTocar={n => void som.nota(n)} />
      </div>

      <div className="tk-transporte">
        <button className="tk-play" onClick={() => tocando ? pausar() : void comecar()} disabled={!total} aria-label={tocando ? 'Parar' : 'Tocar'}>{tocando ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}</button>
        <label className="tk-andamento"><span className="tk-rot">Andamento</span>
          <input type="range" min={40} max={100} step={5} value={Math.round(p.tempo * 100)} onChange={e => mudar({ tempo: Number(e.target.value) / 100 })} />
          <b>{Math.round(p.tempo * 100)}%</b><small>{Math.round(bpm)} bpm</small></label>
        <div className="tk-trechos" role="group" aria-label="Trecho em laço">
          {trechos.map(t => <button key={t.id} className={'tk-chip' + (t.id === tr.id ? ' on' : '')} onClick={() => mudar({ trecho: t.id })}>{t.nome}</button>)}
        </div>
      </div>

      {ajustes && <div className="tk-ajustes">
        <section><h3>Mãos</h3>
          {modo === 'acordes' ? <div className="tk-niveis">
            {([[1, 'Nível 1', 'acorde na direita'], [2, 'Nível 2', 'baixo na esquerda + acorde'], [3, 'Nível 3', 'acorde no ritmo']] as const).map(([n, t, d]) =>
              <button key={n} className={p.nivel === n && !p.arpejo ? 'on' : ''} onClick={() => mudar({ nivel: n, arpejo: false })}><b>{t}</b><small>{d}</small></button>)}
            <button className={p.arpejo ? 'on' : ''} onClick={() => mudar({ arpejo: true })}><b>Arpejo</b><small>baixo + notas uma a uma</small></button>
          </div> : <div className="tk-niveis">
            <button className={!p.comAcordes ? 'on' : ''} onClick={() => mudar({ comAcordes: false })}><b>Só a melodia</b><small>mão direita</small></button>
            <button className={p.comAcordes ? 'on' : ''} onClick={() => mudar({ comAcordes: true })}><b>Melodia + acordes</b><small>direita e esquerda</small></button>
          </div>}
          <div className="tk-lin">{(['e', 'd'] as const).map(h => <button key={h} className={'tk-chip' + (mudoV[h] ? ' on' : '')} onClick={() => trocarMudo(h)}>{mudoV[h] ? 'Sem' : 'Com'} a {h === 'e' ? 'esquerda' : 'direita'}</button>)}</div>
          <p className="tk-dica">Desligue a mão que você está tocando: o Nucleus toca só a outra.</p>
        </section>
        <section><h3>Tom e versão</h3>
          <div className="tk-lin"><button className="tk-ic" onClick={() => mudar({ transp: Math.max(-11, p.transp - 1) })} aria-label="Meio tom abaixo"><Minus size={16} /></button>
            <b className="tk-tom">{m.tom ? transporTom(m.tom, p.transp) : p.transp ? (p.transp > 0 ? '+' : '') + p.transp : 'Original'}</b>
            <button className="tk-ic" onClick={() => mudar({ transp: Math.min(11, p.transp + 1) })} aria-label="Meio tom acima"><Plus size={16} /></button>
            {p.transp !== 0 && <button className="tk-chip" onClick={() => mudar({ transp: 0 })}>Voltar ao tom</button>}</div>
          <div className="tk-seg" style={{ marginTop: 10 }}>{([[false, 'Original'], [true, 'Fácil']] as const).map(([v, n]) => <button key={n} className={p.facil === v ? 'on' : ''} onClick={() => mudar({ facil: v })}>{n}</button>)}</div>
          <p className="tk-dica">{p.facil ? 'Só tríades, sem baixo trocado: C7M vira C, G7sus4 vira G.' : 'Como está na cifra.'}</p>
        </section>
        <section><h3>Tocar</h3>
          <label className="tk-chk"><input type="checkbox" checked={p.contagem} onChange={e => mudar({ contagem: e.target.checked })} /> Contagem de um compasso</label>
          <label className="tk-chk"><input type="checkbox" checked={p.metronomo} onChange={e => mudar({ metronomo: e.target.checked })} /> Metrônomo</label>
          <label className="tk-chk"><input type="checkbox" checked={p.nomes} onChange={e => mudar({ nomes: e.target.checked })} /> Nome das notas (Dó, Ré, Mi)</label>
          <label className="tk-chk"><input type="checkbox" checked={p.todas} onChange={e => mudar({ todas: e.target.checked })} /> Ver as 61 teclas</label>
          <p className="tk-dica">Espaço toca e para.</p>
        </section>
        <Nivel id={m.id} estado={m.estado} />
        <Editar m={m} />
      </div>}
    </div>
  )
}

function Cifra({ cifra, nomes, k }: { cifra: ReturnType<typeof lerCifra>; nomes: string[]; k: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current?.querySelector('.tk-cf-a.agora')
    if (el) el.closest('.tk-cf-l')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [k])
  return (
    <div className="tk-cifra" ref={ref}>
      {cifra.linhas.map((l, i) => l.tipo === 'secao'
        ? <div key={i} className="tk-cf-sec">{l.nome}</div>
        : <div key={i} className="tk-cf-l">{l.segs.map((s, j) => (
          <span key={j} className={'tk-cf-s' + (s.k != null && s.k === k ? ' agora' : '') + (s.k != null && s.k < k ? ' passou' : '')}>
            {s.k != null && <i className={'tk-cf-a' + (s.k === k ? ' agora' : '')}>{nomes[s.k]}</i>}
            <span>{s.texto || '\u00a0'}</span>
          </span>))}</div>)}
    </div>
  )
}

function Nivel({ id, estado }: { id: string; estado: number }) {
  const [e, setE] = useState(estado)
  const [, iniciar] = useTransition()
  return (
    <section><h3>Como você está nela</h3>
      <div className="tk-estados">{ESTADOS.map((n, i) => (
        <button key={n} className={i === e ? 'on' : ''} style={{ '--ec': COR_ESTADO[i] } as React.CSSProperties} onClick={() => { setE(i); iniciar(async () => { await mudarEstado(id, i) }) }}>{n}</button>
      ))}</div>
    </section>
  )
}

function Editar({ m }: { m: MusicaTeclado }) {
  const router = useRouter()
  const [d, setD] = useState({ titulo: m.titulo, artista: m.artista ?? '', tom: m.tom ?? '', bpm: String(m.bpm), compasso: m.compasso, letra: m.letra })
  const [dur, setDur] = useState(m.duracoes.join(' '))
  const [msg, setMsg] = useState('')
  const [ocupado, iniciar] = useTransition()
  const n = lerCifra(d.letra).acordes.length
  const lidas = lerDuracoes(dur)
  const salvar = () => iniciar(async () => {
    const r = await salvarMusica(m.id, { ...d, bpm: Number(d.bpm.replace(',', '.')), duracoes: lidas })
    setMsg(r.erro ?? 'Salvo.')
    if (!r.erro) router.refresh()
  })
  const apagar = () => { if (confirm(`Apagar “${m.titulo}”?`)) iniciar(async () => { const r = await apagarMusica(m.id); if (r.erro) setMsg(r.erro); else router.push('/teclado') }) }
  return (
    <section className="tk-editar"><h3>Editar</h3>
      <div className="tk-form-lin">
        <label>Título<input value={d.titulo} onChange={e => setD({ ...d, titulo: e.target.value })} maxLength={120} /></label>
        <label>Artista<input value={d.artista} onChange={e => setD({ ...d, artista: e.target.value })} maxLength={120} /></label>
      </div>
      <div className="tk-form-lin">
        <label>Tom<input value={d.tom} onChange={e => setD({ ...d, tom: e.target.value })} maxLength={4} /></label>
        <label>BPM<input value={d.bpm} onChange={e => setD({ ...d, bpm: e.target.value })} inputMode="decimal" /></label>
        <label>Compasso<select value={d.compasso} onChange={e => setD({ ...d, compasso: Number(e.target.value) })}>{[2, 3, 4, 6].map(c => <option key={c} value={c}>{c} tempos</option>)}</select></label>
      </div>
      <label>Cifra (ChordPro: “# Seção” numa linha e [Acorde] antes da sílaba)<textarea value={d.letra} onChange={e => setD({ ...d, letra: e.target.value })} rows={8} /></label>
      <label>Batidas de cada acorde, na ordem ({lidas.length} de {n})<input value={dur} onChange={e => setDur(e.target.value)} placeholder={Array(Math.min(n, 8)).fill(d.compasso).join(' ')} /></label>
      <p className="tk-dica">Um compasso = {d.compasso}. Faltando, o acorde dura um compasso. Tocar no ritmo para marcar as trocas chega na próxima fase.</p>
      <div className="tk-form-lin"><button className="botao" onClick={salvar} disabled={ocupado}>Salvar</button><button className="botao secundario" onClick={apagar} disabled={ocupado}>Apagar música</button>{msg && <span className="tk-dica">{msg}</span>}</div>
    </section>
  )
}
