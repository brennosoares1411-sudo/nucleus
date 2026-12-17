'use client'
// Modo cozinha sem tocar na tela: aceno na frente da câmera passa o passo; voz entende "próximo", "voltar", "timer", "parar", "repetir".
// Tudo roda no aparelho: a câmera vira uma imagem de 32×24 só para medir movimento, nada é gravado nem enviado.
// Voz: Web Speech do navegador (no iPhone, Safari 14.5+; no app instalado pode não existir, e aí fica só o aceno).
import { useEffect, useRef, useState } from 'react'

export type Comando = 'proximo' | 'voltar' | 'timer' | 'parar' | 'repetir'
type Estado = { camera: boolean | null; voz: boolean | null; ouviu: string }

const PALAVRAS: [RegExp, Comando][] = [
  [/\b(pr[oó]xim[oa]|avan[cç]a|seguinte|pronto|feito)\b/, 'proximo'],
  [/\b(volta[r]?|anterior|atr[aá]s)\b/, 'voltar'],
  [/\b(timer|cron[oô]metro|come[cç]a[r]?)\b/, 'timer'],
  [/\b(para[r]?|chega|cancela)\b/, 'parar'],
  [/\b(repete|repetir|l[eê]|ler|de novo)\b/, 'repetir'],
]

type Reconhecedor = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }

export function useMaosLivres(ligado: boolean, agir: (c: Comando) => void) {
  const [est, setEst] = useState<Estado>({ camera: null, voz: null, ouviu: '' })
  const agirRef = useRef(agir); agirRef.current = agir

  // Aceno: diferença entre quadros pequenos; um pico forte e curto = passar o passo. Espera 1,6 s antes de aceitar outro.
  useEffect(() => {
    if (!ligado) return
    let vivo = true, laco = 0, stream: MediaStream | null = null, antes: Uint8ClampedArray | null = null, calma = 0, base = 0
    const video = document.createElement('video'); video.muted = true; video.playsInline = true
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 24
    const cx = cv.getContext('2d', { willReadFrequently: true })!
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'user', width: 160, height: 120 }, audio: false }).then(s => {
      if (!vivo) { s.getTracks().forEach(t => t.stop()); return }
      stream = s; video.srcObject = s; void video.play(); setEst(e => ({ ...e, camera: true }))
      let ultimo = 0
      const quadro = (t: number) => {
        laco = requestAnimationFrame(quadro)
        if (t - ultimo < 90 || video.readyState < 2) return
        ultimo = t
        cx.drawImage(video, 0, 0, 32, 24)
        const px = cx.getImageData(0, 0, 32, 24).data
        if (antes) {
          let mov = 0
          for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i] + px[i + 1] - antes[i] - antes[i + 1]) > 60) mov++
          const frac = mov / 768
          base = base * .95 + frac * .05 // ruído da cena (gente passando ao fundo, luz)
          if (t > calma && frac > .35 && frac > base * 3) { calma = t + 1600; agirRef.current('proximo') }
        }
        antes = new Uint8ClampedArray(px)
      }
      laco = requestAnimationFrame(quadro)
    }).catch(() => setEst(e => ({ ...e, camera: false })))
    if (!navigator.mediaDevices) setEst(e => ({ ...e, camera: false }))
    return () => { vivo = false; cancelAnimationFrame(laco); stream?.getTracks().forEach(t => t.stop()); setEst(e => ({ ...e, camera: null })) }
  }, [ligado])

  // Voz: reconhecimento contínuo em português; reinicia quando o navegador encerra sozinho.
  useEffect(() => {
    if (!ligado) return
    const w = window as unknown as { SpeechRecognition?: new () => Reconhecedor; webkitSpeechRecognition?: new () => Reconhecedor }
    const R = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!R) { setEst(e => ({ ...e, voz: false })); return }
    let vivo = true
    const rec = new R(); rec.lang = 'pt-BR'; rec.continuous = true; rec.interimResults = false
    rec.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (!e.results[i].isFinal) continue
        const txt = e.results[i][0].transcript.toLowerCase().trim()
        const c = PALAVRAS.find(([re]) => re.test(txt))?.[1]
        setEst(x => ({ ...x, ouviu: txt }))
        if (c) agirRef.current(c)
      }
    }
    rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { vivo = false; setEst(x => ({ ...x, voz: false })) } }
    rec.onend = () => { if (vivo) try { rec.start() } catch { /* já rodando */ } }
    try { rec.start(); setEst(x => ({ ...x, voz: true })) } catch { setEst(x => ({ ...x, voz: false })) }
    return () => { vivo = false; rec.onend = null; try { rec.stop() } catch {} setEst(x => ({ ...x, voz: null, ouviu: '' })) }
  }, [ligado])

  return est
}

/** Lê o passo em voz alta (voz do próprio aparelho). */
export function falar(t: string) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(t); u.lang = 'pt-BR'; u.rate = 1.02
  speechSynthesis.speak(u)
}
