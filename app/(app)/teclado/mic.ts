'use client'
// Sala de teclado · T7: o microfone, aberto só enquanto algo precisa dele. Entrega ~20 quadros por segundo
// (áudio cru, sem cancelar eco nem ganho automático) para quem chama; nada sai do aparelho.
import { useEffect, useRef, useState } from 'react'

export function useMic(ativo: boolean, aoQuadro: (b: Float32Array, taxa: number) => void, tamanho = 2048) {
  const cb = useRef(aoQuadro)
  cb.current = aoQuadro
  const [erro, setErro] = useState('')
  const [ligado, setLigado] = useState(false)
  useEffect(() => {
    if (!ativo) return
    let fim = false, timer = 0
    let stream: MediaStream | null = null, ctx: AudioContext | null = null
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } })
        if (fim) { stream.getTracks().forEach(t => t.stop()); return }
        ctx = new AudioContext()
        const an = ctx.createAnalyser()
        an.fftSize = tamanho
        ctx.createMediaStreamSource(stream).connect(an)
        const buf = new Float32Array(an.fftSize)
        setErro(''); setLigado(true)
        timer = window.setInterval(() => { an.getFloatTimeDomainData(buf); cb.current(buf, ctx!.sampleRate) }, 50)
      } catch { setErro('Sem acesso ao microfone. Libere o microfone para o Nucleus nos ajustes do aparelho.') }
    })()
    return () => { fim = true; clearInterval(timer); stream?.getTracks().forEach(t => t.stop()); void ctx?.close(); setLigado(false) }
  }, [ativo, tamanho])
  return { erro, ligado }
}

const CHAVE_VOZ = 'teclado:voz'
export const lerVoz = () => { try { return JSON.parse(localStorage.getItem(CHAVE_VOZ) ?? 'null') as unknown } catch { return null } }
export const guardarVoz = (v: { min: number; max: number }) => { try { localStorage.setItem(CHAVE_VOZ, JSON.stringify(v)) } catch {} }
