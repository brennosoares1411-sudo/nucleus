'use client'
// Estúdio · modo palco: tela cheia, a letra rola pela estrutura no BPM. Contagem antes, metrônomo visual (e com som),
// só letra ou só acordes, transpor, tamanho do texto (botões e pinça). Tocar na tela pausa; arrastar volta o ponto.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Minus, Pause, Play, Plus, SkipBack, Volume2, VolumeX, X } from 'lucide-react'
import { acordesDe, lerLinha, linhasDe, textoPuro } from '@/lib/chordpro'
import { letraDoBloco } from '@/lib/estudio'
import { BPM_SEM_TEMPO, duracaoTotal, inicioDoCompasso, linhaDoTempo, posicao, relogioPalco, tempoDe } from '@/lib/palco'
import { tomBemol, transpor, transporTom } from '@/lib/teoria'
import type { Bloco } from '../../dados'
import { corDoTipo } from './estrutura'

type Modo = 'tudo' | 'letra' | 'acordes'
const ESC_MIN = 0.6, ESC_MAX = 2.4, ANCORA = 0.33

export function Palco({ titulo, tom, bpm, blocos, fechar }: { titulo: string; tom: string | null; bpm: number | null; blocos: Bloco[]; fechar: () => void }) {
  const ordem = [...blocos].sort((a, b) => a.ordem - b.ordem)
  const ts = linhaDoTempo(ordem, bpm)
  const total = duracaoTotal(ts)
  const temAcordes = ordem.some(b => letraDoBloco(b, ordem).includes('['))

  const [tocando, setTocando] = useState(false)
  const [contagem, setContagem] = useState<number | null>(null)
  const [pos, setPos] = useState(() => posicao(ts, 0))
  const [tempo, setTempo] = useState(0)
  const [modo, setModo] = useState<Modo>('tudo')
  const [tr, setTr] = useState(0)
  const [esc, setEsc] = useState(1)
  const [som, setSom] = useState(false)

  const rolo = useRef<HTMLDivElement>(null), els = useRef<(HTMLElement | null)[]>([])
  const t = useRef(0), inicio = useRef(0), raf = useRef(0), mexendo = useRef(false), soltou = useRef<ReturnType<typeof setTimeout> | null>(null)
  const autoY = useRef(-1), ultimaBatida = useRef(-1), audio = useRef<AudioContext | null>(null), somRef = useRef(som)
  useEffect(() => { somRef.current = som }, [som])

  const clique = useCallback((forte: boolean) => {
    const ac = audio.current
    if (!ac || !somRef.current) return
    const o = ac.createOscillator(), g = ac.createGain()
    o.frequency.value = forte ? 1600 : 1000
    g.gain.setValueAtTime(0.25, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.05)
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.06)
  }, [])

  // ---------- rolagem ----------
  const rolarPara = useCallback((tt: number) => {
    const r = rolo.current, p = posicao(ts, tt), el = els.current[p.indice]
    if (!r || !el) return
    const y = Math.max(0, el.offsetTop + p.fracao * el.offsetHeight - r.clientHeight * ANCORA)
    autoY.current = y
    r.scrollTop = y
  }, [ts])
  const tempoDaRolagem = () => {
    const r = rolo.current
    if (!r) return t.current
    const y = r.scrollTop + r.clientHeight * ANCORA
    let i = els.current.findIndex(el => el && y < el.offsetTop + el.offsetHeight)
    if (i < 0) i = els.current.length - 1
    const el = els.current[i]
    return el ? tempoDe(ts, i, (y - el.offsetTop) / Math.max(1, el.offsetHeight)) : t.current
  }
  const mostrar = (tt: number) => {
    const p = posicao(ts, tt)
    setPos(prev => prev.indice === p.indice && prev.batida === p.batida && prev.fim === p.fim ? prev : p)
    setTempo(prev => Math.floor(prev) === Math.floor(tt) ? prev : tt)
    return p
  }

  const tick = useCallback(() => {
    const tt = (performance.now() - inicio.current) / 1000
    t.current = Math.min(tt, total)
    const p = mostrar(t.current)
    if (!mexendo.current) rolarPara(t.current)
    const global = p.indice < 0 ? -1 : p.indice * 10000 + p.batida
    if (global !== ultimaBatida.current) { ultimaBatida.current = global; clique(p.tempoNoCompasso === 0) }
    if (tt >= total) { setTocando(false); return }
    raf.current = requestAnimationFrame(tick)
  }, [total, rolarPara, clique]) // eslint-disable-line react-hooks/exhaustive-deps

  const parar = () => { cancelAnimationFrame(raf.current); setTocando(false); setContagem(null) }
  const comecar = () => {
    audio.current ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    void audio.current.resume()
    if (t.current >= total) t.current = 0
    // contagem: um compasso do bloco onde vai começar, no BPM dele
    const de = inicioDoCompasso(ts, t.current), p = posicao(ts, de), tr0 = ts[Math.max(0, p.indice)]
    if (!tr0) return
    t.current = de; rolarPara(de); mostrar(de)
    const passo = 60 / tr0.bpm * 1000
    setTocando(true)
    let n = 0
    const contar = () => {
      if (n >= tr0.batidas) { setContagem(null); inicio.current = performance.now() - t.current * 1000; ultimaBatida.current = -1; raf.current = requestAnimationFrame(tick); return }
      setContagem(n + 1); clique(n === 0); n++
      raf.current = window.setTimeout(contar, passo) as unknown as number
    }
    contar()
  }
  const alternar = () => { if (tocando) { cancelAnimationFrame(raf.current); clearTimeout(raf.current); parar() } else comecar() }
  const irPara = (tt: number) => {
    t.current = Math.max(0, Math.min(total, tt)); inicio.current = performance.now() - t.current * 1000
    ultimaBatida.current = -1; rolarPara(t.current); mostrar(t.current)
  }

  // arrastar (dedo, roda, barra) para o ponto: a rolagem manda até soltar
  useEffect(() => {
    const r = rolo.current
    if (!r) return
    const pega = () => { mexendo.current = true; if (soltou.current) clearTimeout(soltou.current) }
    const solta = () => { if (soltou.current) clearTimeout(soltou.current); soltou.current = setTimeout(() => { mexendo.current = false }, 700) }
    const roda = () => { pega(); solta() }
    const rolou = () => {
      if (Math.abs(r.scrollTop - autoY.current) < 2) return
      const tt = tempoDaRolagem()
      t.current = tt; inicio.current = performance.now() - tt * 1000; mostrar(tt)
    }
    // pinça: dois dedos mudam o tamanho do texto
    let d0 = 0, e0 = 1
    const dist = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
    const toque = (e: TouchEvent) => { pega(); if (e.touches.length === 2) { d0 = dist(e); e0 = Number(r.style.getPropertyValue('--esc') || 1) } }
    const move = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !d0) return
      e.preventDefault()
      setEsc(Math.max(ESC_MIN, Math.min(ESC_MAX, e0 * dist(e) / d0)))
    }
    const fim = (e: TouchEvent) => { if (e.touches.length < 2) d0 = 0; if (!e.touches.length) solta() }
    r.addEventListener('pointerdown', pega); r.addEventListener('pointerup', solta); r.addEventListener('wheel', roda, { passive: true })
    r.addEventListener('scroll', rolou, { passive: true })
    r.addEventListener('touchstart', toque, { passive: true }); r.addEventListener('touchmove', move, { passive: false }); r.addEventListener('touchend', fim)
    return () => {
      r.removeEventListener('pointerdown', pega); r.removeEventListener('pointerup', solta); r.removeEventListener('wheel', roda)
      r.removeEventListener('scroll', rolou); r.removeEventListener('touchstart', toque); r.removeEventListener('touchmove', move); r.removeEventListener('touchend', fim)
    }
  }, [ts.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // tela acesa e tela cheia enquanto o palco está aberto
  useEffect(() => {
    let trava: WakeLockSentinel | null = null
    const pedir = async () => { try { trava = await navigator.wakeLock?.request('screen') ?? null } catch { /* sem suporte: segue */ } }
    void pedir()
    const voltou = () => { if (document.visibilityState === 'visible') void pedir() }
    document.addEventListener('visibilitychange', voltou)
    document.documentElement.requestFullscreen?.().catch(() => {})
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar()
      else if (e.key === ' ') { e.preventDefault(); document.getElementById('palco-play')?.click() }
    }
    window.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('visibilitychange', voltou); window.removeEventListener('keydown', tecla)
      void trava?.release().catch(() => {})
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      cancelAnimationFrame(raf.current); clearTimeout(raf.current); void audio.current?.close()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const tomVis = tom && tr ? transporTom(tom, tr) : tom
  const bemol = tomVis ? tomBemol(tomVis) : undefined
  const ac = (a: string) => tr ? transpor(a, tr, bemol) : a
  const atual = ts[pos.indice]
  const bAtual = ordem[pos.indice]

  return (
    <div className="palco" role="dialog" aria-label={`Modo palco: ${titulo}`}>
      <header className="palco-topo">
        <button className="palco-bt" onClick={fechar} aria-label="Sair do palco"><X size={22} /></button>
        <div className="palco-onde">
          <b>{bAtual?.nome ?? titulo}</b>
          <span>{atual ? `compasso ${Math.min(pos.compasso + 1, atual.compassos)}/${atual.compassos} · ${Math.round(atual.bpm)} BPM${!bpm && !bAtual?.bpm ? ' (sem tempo fixo)' : ''}` : ''}</span>
        </div>
        <div className="palco-metro" aria-hidden>{atual && Array.from({ length: atual.batidas }, (_, k) => (
          <i key={k} className={(tocando && contagem == null && pos.tempoNoCompasso === k) || contagem === k + 1 ? (k === 0 ? 'on forte' : 'on') : ''} />
        ))}</div>
        <span className="palco-relogio">{relogioPalco(tempo)} / {relogioPalco(total)}</span>
      </header>

      <div className="palco-rolo" ref={rolo} style={{ '--esc': esc } as React.CSSProperties} onClick={e => { if (!(e.target as HTMLElement).closest('button')) alternar() }}>
        <div className="palco-folga" />
        {ordem.map((b, i) => {
          const letra = letraDoBloco(b, ordem), linhas = letra ? linhasDe(letra) : []
          return (
            <section key={b.id} ref={el => { els.current[i] = el }} className={`palco-bloco${i === pos.indice ? ' p-agora' : i < pos.indice ? ' p-passou' : ''}`} style={{ '--bc': corDoTipo(b.tipo) } as React.CSSProperties}>
              <h2>{b.nome}<small>{ts[i]?.compassos} compassos</small></h2>
              {!linhas.some(l => l.trim()) ? <p className="palco-instr">{['intro', 'instr', 'drop', 'outro'].includes(b.tipo) ? 'instrumental' : '—'}</p>
                : modo === 'acordes'
                  ? <p className="palco-acordes">{linhas.flatMap(acordesDe).map(ac).join('   ') || '—'}</p>
                  : linhas.map((l, k) => !l.trim() ? <div key={k} className="palco-vazia" />
                    : modo === 'letra' || !l.includes('[')
                      ? <p key={k} className="palco-linha">{textoPuro(l)}</p>
                      : <p key={k} className="palco-linha cifrada">{lerLinha(l).map((s, j) => <span key={j} className="seg">{s.acorde && <span className="ac">{ac(s.acorde)}</span>}{s.texto || (s.acorde ? '\u2003' : '')}</span>)}</p>)}
              {i === pos.indice && <span className="palco-prog" style={{ width: `${pos.fracao * 100}%` }} />}
            </section>
          )
        })}
        <div className="palco-folga fim" />
      </div>

      {contagem != null && <div className="palco-conta" aria-live="assertive">{contagem}</div>}

      <footer className="palco-baixo">
        <div className="palco-linha-tempo" aria-label="Estrutura">{ts.map((x, i) => (
          <button key={x.id} style={{ flexGrow: x.dur, '--bc': corDoTipo(ordem[i].tipo) } as React.CSSProperties} className={i === pos.indice ? 'p-agora' : ''} onClick={() => irPara(x.ini)} aria-label={`Ir para ${ordem[i].nome}`}>
            {i === pos.indice && <i style={{ width: `${pos.fracao * 100}%` }} />}
          </button>
        ))}</div>
        <div className="palco-ctl">
          <button className="palco-bt" onClick={() => irPara(0)} aria-label="Voltar ao começo"><SkipBack size={20} /></button>
          <button id="palco-play" className="palco-bt grande" onClick={alternar} aria-label={tocando ? 'Pausar' : 'Tocar'}>{tocando ? <Pause size={28} /> : <Play size={28} />}</button>
          <div className="palco-seg" role="group" aria-label="O que mostrar">
            {(['tudo', 'letra', 'acordes'] as Modo[]).filter(m => temAcordes || m === 'letra').map(m => <button key={m} aria-pressed={modo === m || (!temAcordes && m === 'letra')} onClick={() => setModo(m)}>{m === 'tudo' ? 'Letra e acordes' : m === 'letra' ? 'Só letra' : 'Só acordes'}</button>)}
          </div>
          {temAcordes && <div className="palco-seg" role="group" aria-label="Transpor">
            <button onClick={() => setTr(x => (x + 11) % 12 > 6 ? (x + 11) % 12 - 12 : (x + 11) % 12)} aria-label="Meio tom abaixo"><Minus size={16} /></button>
            <span>{tomVis ?? 'tom'}{tr ? ` (${tr > 0 ? '+' : ''}${tr})` : ''}</span>
            <button onClick={() => setTr(x => (x + 1) % 12 > 6 ? (x + 1) % 12 - 12 : (x + 1) % 12)} aria-label="Meio tom acima"><Plus size={16} /></button>
          </div>}
          <div className="palco-seg" role="group" aria-label="Tamanho do texto">
            <button onClick={() => setEsc(e => Math.max(ESC_MIN, +(e - 0.15).toFixed(2)))} aria-label="Texto menor">A−</button>
            <button onClick={() => setEsc(e => Math.min(ESC_MAX, +(e + 0.15).toFixed(2)))} aria-label="Texto maior">A+</button>
          </div>
          <button className="palco-bt" aria-pressed={som} onClick={() => setSom(!som)} aria-label={som ? 'Metrônomo sem som' : 'Metrônomo com som'}>{som ? <Volume2 size={20} /> : <VolumeX size={20} />}</button>
        </div>
      </footer>
      {!bpm && <span className="palco-aviso">Sem BPM: rolando a {BPM_SEM_TEMPO}.</span>}
    </div>
  )
}
