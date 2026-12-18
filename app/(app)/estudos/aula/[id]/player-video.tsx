'use client'
// Player dos vídeos que vêm pela ponte do PC (Telegram): o <video> do navegador pede só os pedaços que vai tocar.
// Mesmo jeito do player do YouTube: começa onde parou, guarda a posição, conclui aos 90%, teclas J/L/K, ← →, F, M, , .
import { useEffect, useRef, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { chegouAoFim, relogio } from '@/lib/estudos'
import type { Controle } from './player'

const VELOCIDADES = [0.75, 1, 1.25, 1.5, 1.75, 2]

export function PlayerVideo({ src, lerInicio, duracao, aoTempo, aoVel, aoGuardar, aoFim, controle, abrirFora }: {
  src: string; lerInicio: () => Promise<number>; duracao: number
  aoTempo?: (t: number) => void; aoVel?: (v: number) => void; aoGuardar: (t: number) => void; aoFim: () => void
  controle?: { current: Controle | null }; abrirFora?: string | null
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [erro, setErro] = useState(false)
  const [inicio, setInicio] = useState<number | null>(null)
  const ref = useRef({ aoTempo, aoVel, aoGuardar, aoFim, fim: false, guardado: -1, tocou: false })
  ref.current.aoTempo = aoTempo; ref.current.aoVel = aoVel; ref.current.aoGuardar = aoGuardar; ref.current.aoFim = aoFim

  useEffect(() => {
    let vivo = true
    lerInicio().then(s => { if (vivo) { setInicio(s); ref.current.guardado = s; ref.current.aoTempo?.(s) } })
    return () => { vivo = false }
  }, [src]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const v = video.current
    if (!v || inicio == null) return
    const ir = () => { if (inicio > 5 && (!duracao || inicio < duracao - 5)) v.currentTime = inicio - 2 }
    if (v.readyState >= 1) ir(); else v.addEventListener('loadedmetadata', ir, { once: true })
    if (controle) controle.current = {
      tempo: () => v.currentTime, tocando: () => !v.paused, pausar: () => v.pause(), tocar: () => { v.play().catch(() => {}) },
      irPara: s => { v.currentTime = Math.max(0, s); v.play().catch(() => {}) },
    }
    const tique = () => {
      if (!v.paused) ref.current.tocou = true
      if (!ref.current.tocou) return
      const agora = v.currentTime, dur = v.duration || duracao
      ref.current.aoTempo?.(agora)
      if (Math.abs(agora - ref.current.guardado) >= 10) { ref.current.guardado = agora; ref.current.aoGuardar(agora) }
      if (!ref.current.fim && chegouAoFim(agora, dur)) { ref.current.fim = true; ref.current.aoFim() }
    }
    const pausou = () => { if (ref.current.tocou) { ref.current.guardado = v.currentTime; ref.current.aoGuardar(v.currentTime) } }
    const vel = () => ref.current.aoVel?.(v.playbackRate)
    v.addEventListener('timeupdate', tique); v.addEventListener('pause', pausou); v.addEventListener('ratechange', vel)
    window.addEventListener('pagehide', pausou)
    return () => {
      pausou()
      v.removeEventListener('timeupdate', tique); v.removeEventListener('pause', pausou); v.removeEventListener('ratechange', vel)
      window.removeEventListener('pagehide', pausou)
      if (controle) controle.current = null
    }
  }, [inicio]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const v = video.current
      if (!v || e.ctrlKey || e.metaKey || e.altKey) return
      const alvo = e.target as HTMLElement
      if (alvo.closest('input, textarea, select, [contenteditable], dialog')) return
      const k = e.key.toLowerCase()
      const pular = (s: number) => { v.currentTime = Math.max(0, v.currentTime + s) }
      if (k === 'j' || k === 'l') pular(k === 'j' ? -10 : 10)
      else if (k === 'arrowleft' || k === 'arrowright') pular(k === 'arrowleft' ? -5 : 5)
      else if (k === 'k' || (k === ' ' && !alvo.closest('button, a, video'))) { if (v.paused) v.play().catch(() => {}); else v.pause() }
      else if (k === 'm') v.muted = !v.muted
      else if (k === 'f') { if (document.fullscreenElement) document.exitFullscreen(); else v.requestFullscreen?.() }
      else if (k === ',' || k === '.') {
        const i = VELOCIDADES.indexOf(v.playbackRate)
        v.playbackRate = VELOCIDADES[Math.max(0, Math.min(VELOCIDADES.length - 1, (i < 0 ? 1 : i) + (k === ',' ? -1 : 1)))]
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  if (erro) return (
    <div className="es-video"><div className="es-sem-video"><div>
      <b>Este vídeo não tocou aqui</b>
      <p>Pode ser um formato que o navegador não toca, ou a ponte caiu no meio. Abra no Telegram{inicio && inicio > 5 ? ` (parou em ${relogio(inicio)})` : ''}.</p>
      <span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button className="btn-t claro" onClick={() => setErro(false)}>Tentar de novo</button>
        {abrirFora && <a className="btn-t claro" href={abrirFora} target="_blank" rel="noreferrer"><ExternalLink size={16} />Abrir no Telegram</a>}
      </span>
    </div></div></div>
  )
  return <div className="es-video"><video ref={video} src={src} controls playsInline preload="metadata" onError={() => setErro(true)} /></div>
}
