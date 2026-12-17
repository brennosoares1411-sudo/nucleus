'use client'
// Player do Rádio (M38): um <audio> só para o app inteiro, para o episódio seguir tocando ao trocar de página.
// No iPhone, a tela de bloqueio mostra capa e título e tem voltar 15 s / avançar 30 s (Media Session).
// A posição vai para o banco a cada 15 s e ao pausar: abrindo no PC, continua de onde parou no iPhone (e vice-versa).
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Pause, Play, Radio, RotateCcw, RotateCw, X } from 'lucide-react'
import { marcarPosicao, terminar } from './acoes'
import { mmss } from '@/lib/radio'
import './player.css'

export type Faixa = { ep: string | null; programa: string; titulo: string; nomePrograma: string; capa: string | null; audio: string; pos: number; duracao: number | null; aoVivo: boolean }
type Estado = { faixa: Faixa | null; tocando: boolean; carregando: boolean; pos: number; dur: number; vel: number; erro: string | null }
type Radio = Estado & {
  tocar(f: Faixa): void; alternar(): void; pular(s: number): void; ir(s: number): void; mudarVel(v: number): void; fechar(): void
}
const VAZIO: Estado = { faixa: null, tocando: false, carregando: false, pos: 0, dur: 0, vel: 1, erro: null }
const Contexto = createContext<Radio | null>(null)
export const useRadio = () => useContext(Contexto)!
export const VELOCIDADES = [0.8, 1, 1.25, 1.5, 1.75, 2]

export function ProvedorRadio({ children }: { children: React.ReactNode }) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [e, setE] = useState<Estado>(VAZIO)
  const faixa = useRef<Faixa | null>(null)
  const ouvidos = useRef(0)       // segundos ainda não somados no banco
  const ultimo = useRef(0)        // último currentTime visto (para somar só o que tocou de fato)
  const salvoEm = useRef(0)
  const router = useRouter()
  const routerRef = useRef(router); routerRef.current = router

  const salvar = useCallback((forcar = false) => {
    const a = audio.current, f = faixa.current
    if (!a || !f) return
    if (!forcar && Date.now() - salvoEm.current < 15000) return
    salvoEm.current = Date.now()
    const n = ouvidos.current; ouvidos.current = 0
    void marcarPosicao({ episodio: f.ep, programa: f.programa, pos: f.aoVivo ? 0 : a.currentTime, duracao: f.aoVivo ? null : a.duration, ouvidos: n })
  }, [])

  const vel = useRef(1)
  const tocar = useCallback((f: Faixa) => {
    const a = audio.current
    if (!a) return
    if (faixa.current && faixa.current.audio !== f.audio) salvar(true)
    faixa.current = f
    if (a.src !== f.audio) { a.src = f.audio; a.preload = 'auto' }
    a.playbackRate = f.aoVivo ? 1 : vel.current
    ultimo.current = f.aoVivo ? 0 : f.pos
    if (!f.aoVivo && f.pos > 0) {
      const ir = () => { try { a.currentTime = f.pos } catch { /* o navegador ainda não deixa */ } }
      if (a.readyState >= 1) ir(); else a.addEventListener('loadedmetadata', ir, { once: true })
    }
    setE(s => ({ ...s, faixa: f, carregando: true, erro: null, pos: f.pos, dur: f.duracao ?? 0 }))
    // play() dentro do toque: o iPhone só deixa tocar som assim.
    a.play().catch(err => setE(s => ({ ...s, carregando: false, erro: (err as Error).name === 'NotAllowedError' ? 'Toque no play para começar.' : 'Esse áudio não abriu.' })))
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: f.titulo, artist: f.nomePrograma, album: f.aoVivo ? 'Ao vivo' : 'Rádio', artwork: f.capa ? [{ src: f.capa, sizes: '512x512' }] : [] })
  }, [salvar])
  const tocarRef = useRef(tocar); tocarRef.current = tocar

  const alternar = useCallback(() => { const a = audio.current; if (!a || !faixa.current) return; if (a.paused) void a.play().catch(() => null); else a.pause() }, [])
  const pular = useCallback((s: number) => { const a = audio.current; if (!a || faixa.current?.aoVivo) return; a.currentTime = Math.max(0, Math.min((a.duration || Infinity) - 1, a.currentTime + s)); ultimo.current = a.currentTime }, [])
  const ir = useCallback((s: number) => { const a = audio.current; if (!a || faixa.current?.aoVivo) return; a.currentTime = s; ultimo.current = s }, [])
  const mudarVel = useCallback((v: number) => { vel.current = v; setE(s => ({ ...s, vel: v })); if (audio.current && !faixa.current?.aoVivo) audio.current.playbackRate = v; try { localStorage.setItem('radio-vel', String(v)) } catch { /* sem espaço */ } }, [])
  const fechar = useCallback(() => { salvar(true); const a = audio.current; if (a) { a.pause(); a.removeAttribute('src'); a.load() } faixa.current = null; setE(s => ({ ...VAZIO, vel: s.vel })); if ('mediaSession' in navigator) navigator.mediaSession.metadata = null }, [salvar])

  // Um <audio> para o app inteiro, criado ao montar; os eventos ficam ligados enquanto o app está aberto.
  useEffect(() => {
    const v = Number(localStorage.getItem('radio-vel')); if (VELOCIDADES.includes(v)) { vel.current = v; setE(s => ({ ...s, vel: v })) }
    const a = audio.current = new Audio()
    const tempo = () => {
      const t = a.currentTime, d = t - ultimo.current
      if (d > 0 && d < 3) ouvidos.current += d / (a.playbackRate || 1) // tempo de relógio, não de áudio
      ultimo.current = t
      setE(s => ({ ...s, pos: t, dur: Number.isFinite(a.duration) ? a.duration : s.dur }))
      if ('mediaSession' in navigator && Number.isFinite(a.duration) && a.duration > 0) try { navigator.mediaSession.setPositionState({ duration: a.duration, position: Math.min(t, a.duration), playbackRate: a.playbackRate }) } catch { /* fora do intervalo */ }
      salvar()
    }
    const tocando = () => { setE(s => ({ ...s, tocando: true, carregando: false })); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing' }
    const pausou = () => { setE(s => ({ ...s, tocando: false })); salvar(true); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused' }
    const esperando = () => setE(s => ({ ...s, carregando: true }))
    const erro = () => { if (a.getAttribute('src')) setE(s => ({ ...s, carregando: false, tocando: false, erro: 'O áudio parou (sem conexão ou o endereço mudou).' })) }
    const fim = async () => {
      const f = faixa.current
      setE(s => ({ ...s, tocando: false }))
      if (!f?.ep) return
      salvar(true)
      const r = await terminar(f.ep)
      routerRef.current.refresh()
      const p = r.proximo
      if (p && faixa.current === f) tocarRef.current({ ep: p.id, programa: p.programa_id, titulo: p.titulo, nomePrograma: p.programa_id === f.programa ? f.nomePrograma : 'Da fila', capa: p.programa_id === f.programa ? f.capa : null, audio: p.audio, pos: p.pos, duracao: p.duracao, aoVivo: false })
    }
    a.addEventListener('timeupdate', tempo); a.addEventListener('playing', tocando); a.addEventListener('pause', pausou)
    a.addEventListener('waiting', esperando); a.addEventListener('error', erro); a.addEventListener('ended', fim)
    if ('mediaSession' in navigator) {
      const ms = navigator.mediaSession
      const h = (acao: MediaSessionAction, f: MediaSessionActionHandler) => { try { ms.setActionHandler(acao, f) } catch { /* não suportado */ } }
      h('play', () => void a.play()); h('pause', () => a.pause())
      h('seekbackward', d => pular(-(d.seekOffset || 15))); h('seekforward', d => pular(d.seekOffset || 30))
      h('seekto', d => { if (d.seekTime != null) ir(d.seekTime) })
    }
    return () => {
      a.removeEventListener('timeupdate', tempo); a.removeEventListener('playing', tocando); a.removeEventListener('pause', pausou)
      a.removeEventListener('waiting', esperando); a.removeEventListener('error', erro); a.removeEventListener('ended', fim)
      a.pause(); audio.current = null
    }
  }, [salvar, pular, ir])

  useEffect(() => {
    const sair = () => { if (document.visibilityState === 'hidden') salvar(true) }
    document.addEventListener('visibilitychange', sair); addEventListener('pagehide', sair)
    return () => { document.removeEventListener('visibilitychange', sair); removeEventListener('pagehide', sair) }
  }, [salvar])

  return <Contexto.Provider value={{ ...e, tocar, alternar, pular, ir, mudarVel, fechar }}>{children}<MiniRadio /></Contexto.Provider>
}

/** Barrinha fora da página do Rádio enquanto há algo carregado. */
function MiniRadio() {
  const r = useRadio()
  const caminho = usePathname()
  if (!r.faixa || caminho.startsWith('/radio')) return null
  const f = r.faixa
  return (
    <div className={`radio-mini${r.tocando ? ' ligado' : ''}`} role="region" aria-label="Rádio">
      <Link href="/radio" className="radio-mini-cp" aria-label="Abrir o Rádio">{f.capa ? <img src={f.capa} alt="" /> : <Radio size={18} />}<i className="radio-valv" aria-hidden /></Link>
      <Link href="/radio" className="radio-mini-txt"><b>{f.titulo}</b><small>{f.aoVivo ? `Ao vivo · ${f.nomePrograma}` : `${f.nomePrograma} · ${mmss(r.pos)}`}</small></Link>
      {!f.aoVivo && <button onClick={() => r.pular(-15)} aria-label="Voltar 15 segundos"><RotateCcw size={16} /></button>}
      <button className="g" onClick={r.alternar} aria-label={r.tocando ? 'Pausar' : 'Tocar'}>{r.tocando ? <Pause size={18} /> : <Play size={18} />}</button>
      {!f.aoVivo && <button onClick={() => r.pular(30)} aria-label="Avançar 30 segundos"><RotateCw size={16} /></button>}
      <button onClick={r.fechar} aria-label="Fechar o rádio"><X size={15} /></button>
      {!f.aoVivo && r.dur > 0 && <i className="radio-mini-prog" style={{ width: `${r.pos / r.dur * 100}%` }} />}
    </div>
  )
}
