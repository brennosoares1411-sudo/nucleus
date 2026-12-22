'use client'
// Player do YouTube (IFrame API): começa onde parou, guarda a posição, conclui sozinho aos 90% e responde às teclas
// J/L (±10 s), K (pausa) e , . (velocidade). Vídeo que não deixa incorporar vira um botão para abrir no YouTube.
import { useEffect, useRef, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { chegouAoFim, relogio } from '@/lib/estudos'

export type YTPlayer = { getCurrentTime(): number; getDuration(): number; seekTo(s: number, a: boolean): void; getPlayerState(): number; pauseVideo(): void; playVideo(): void
  getPlaybackRate(): number; setPlaybackRate(r: number): void; destroy(): void; isMuted(): boolean; mute(): void; unMute(): void; getIframe(): HTMLIFrameElement }
type YTNs = { Player: new (el: HTMLElement, o: object) => YTPlayer }
declare global { interface Window { YT?: YTNs; onYouTubeIframeAPIReady?: () => void } }

let carregando: Promise<YTNs> | null = null
export function api(): Promise<YTNs> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  carregando ??= new Promise(res => {
    const antes = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { antes?.(); res(window.YT!) }
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true; document.head.append(s)
  })
  return carregando
}
const VELOCIDADES = [0.75, 1, 1.25, 1.5, 1.75, 2]

/** O que a tela da aula pode pedir ao player (anotar pausa; a nota leva de volta ao minuto). */
export type Controle = { tempo(): number; tocando(): boolean; pausar(): void; tocar(): void; irPara(s: number): void }

export function PlayerYoutube({ videoId, lerInicio, duracao, incorporavel, aoTempo, aoVel, aoGuardar, aoFim, controle }: {
  videoId: string; lerInicio: () => Promise<number>; duracao: number; incorporavel: boolean
  aoTempo?: (t: number) => void; aoVel?: (v: number) => void; aoGuardar: (t: number) => void; aoFim: () => void
  controle?: { current: Controle | null }
}) {
  const caixa = useRef<HTMLDivElement>(null)
  const player = useRef<YTPlayer | null>(null)
  const [bloqueado, setBloqueado] = useState(!incorporavel)
  const [inicio, setInicio] = useState(0)
  const ref = useRef({ aoTempo, aoVel, aoGuardar, aoFim, fim: false, guardado: -1, tocou: false })
  ref.current.aoTempo = aoTempo; ref.current.aoVel = aoVel; ref.current.aoGuardar = aoGuardar; ref.current.aoFim = aoFim

  useEffect(() => {
    if (bloqueado) return
    let vivo = true, tique: ReturnType<typeof setInterval> | undefined
    const alvo = document.createElement('div'); caixa.current?.append(alvo)
    Promise.all([api(), lerInicio()]).then(([YT, ini]) => {
      if (!vivo) return
      setInicio(ini); ref.current.guardado = ini; ref.current.aoTempo?.(ini)
      player.current = new YT.Player(alvo, {
        videoId, host: 'https://www.youtube-nocookie.com',
        playerVars: { start: Math.max(0, Math.floor(ini > 5 && (!duracao || ini < duracao - 5) ? ini - 2 : 0)), rel: 0, modestbranding: 1, playsinline: 1 },
        events: { onReady: () => {
          if (!controle) return
          const p = () => player.current
          controle.current = {
            tempo: () => p()?.getCurrentTime?.() ?? 0,
            tocando: () => p()?.getPlayerState?.() === 1,
            pausar: () => p()?.pauseVideo?.(),
            tocar: () => p()?.playVideo?.(),
            irPara: s => { const x = p(); if (!x?.seekTo) return; x.seekTo(Math.max(0, s), true); x.playVideo() },
          }
        }, onError: (e: { data: number }) => { if (e.data === 101 || e.data === 150 || e.data === 153) setBloqueado(true) } },
      })
      tique = setInterval(() => {
        const p = player.current
        if (!p?.getCurrentTime) return
        if (p.getPlayerState() === 1) ref.current.tocou = true
        if (!ref.current.tocou) return // antes do play o player diz 0: não pode gravar isso por cima de onde parou
        const agora = p.getCurrentTime(), dur = p.getDuration() || duracao
        ref.current.aoTempo?.(agora)
        if (Math.abs(agora - ref.current.guardado) >= 10) { ref.current.guardado = agora; ref.current.aoGuardar(agora) }
        if (!ref.current.fim && chegouAoFim(agora, dur)) { ref.current.fim = true; ref.current.aoFim() }
      }, 1000)
    })
    const sair = () => { const p = player.current; if (p?.getCurrentTime && ref.current.tocou) ref.current.aoGuardar(p.getCurrentTime()) }
    window.addEventListener('pagehide', sair)
    return () => { vivo = false; clearInterval(tique); sair(); window.removeEventListener('pagehide', sair); player.current?.destroy?.(); player.current = null; if (controle) controle.current = null; alvo.remove() }
  }, [videoId, bloqueado]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (bloqueado) lerInicio().then(setInicio) }, [bloqueado]) // eslint-disable-line react-hooks/exhaustive-deps

  // Clicar no vídeo leva o teclado para dentro do player do YouTube (outra página), e aí o N e as outras teclas não chegam aqui.
  // Logo depois do clique, o foco volta para a página; o clique em si (play, barra, tela cheia) continua valendo lá dentro.
  useEffect(() => {
    const voltar = () => setTimeout(() => {
      const a = document.activeElement
      if (a instanceof HTMLIFrameElement && caixa.current?.contains(a)) { a.blur(); window.focus() }
    }, 0)
    window.addEventListener('blur', voltar)
    return () => window.removeEventListener('blur', voltar)
  }, [])

  // As teclas do YouTube, agora tratadas aqui: J/L ±10 s, K ou espaço pausa, ← → ±5 s, F tela cheia, M mudo, , . velocidade.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const p = player.current
      if (!p?.getCurrentTime || e.ctrlKey || e.metaKey || e.altKey) return
      const alvo = e.target as HTMLElement
      if (alvo.closest('input, textarea, select, [contenteditable], dialog')) return
      const k = e.key.toLowerCase()
      const pular = (s: number) => p.seekTo(Math.max(0, p.getCurrentTime() + s), true)
      if (k === 'j' || k === 'l') pular(k === 'j' ? -10 : 10)
      else if (k === 'arrowleft' || k === 'arrowright') pular(k === 'arrowleft' ? -5 : 5)
      else if (k === 'k' || (k === ' ' && !alvo.closest('button, a'))) p.getPlayerState() === 1 ? p.pauseVideo() : p.playVideo()
      else if (k === 'm') p.isMuted() ? p.unMute() : p.mute()
      else if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : p.getIframe()?.requestFullscreen?.()
      else if (k === ',' || k === '.') {
        const i = VELOCIDADES.indexOf(p.getPlaybackRate()), n = VELOCIDADES[Math.max(0, Math.min(VELOCIDADES.length - 1, (i < 0 ? 1 : i) + (k === ',' ? -1 : 1)))]
        p.setPlaybackRate(n); ref.current.aoVel?.(n)
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  if (bloqueado) return (
    <div className="es-video"><div className="es-sem-video"><div>
      <b>Este vídeo não deixa tocar fora do YouTube</b>
      <p>Abra no YouTube{inicio > 5 ? `, a partir de ${relogio(inicio)}` : ''}. Volte aqui para concluir.</p>
      <a className="btn-t claro" href={`https://www.youtube.com/watch?v=${videoId}${inicio > 5 ? `&t=${Math.floor(inicio)}s` : ''}`} target="_blank" rel="noreferrer"><ExternalLink size={16} />Abrir no YouTube</a>
    </div></div></div>
  )
  return <div className="es-video" ref={caixa} />
}

