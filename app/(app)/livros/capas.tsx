'use client'
// Capa do livro: a imagem real, ou uma capa desenhada (canvas) quando não há imagem.
import { useEffect, useRef, useState } from 'react'
import { desenhoDe, misturar, quebrar, textoSobre, type Desenho } from '@/lib/estante'
import { urlDaCapa, type LivroCapa } from '../cor-capa'
import '../cultura.css'

const SERIF = "Georgia, 'Times New Roman', serif"
const SANS = "'Archivo', system-ui, sans-serif"

/** Capa desenhada em `w`×`h` px. */
export function desenharCapa(ctx: CanvasRenderingContext2D, w: number, h: number, l: { titulo: string; autor: string }, d: Desenho) {
  const fundo = d.cor, tinta = textoSobre(fundo), suave = misturar(fundo, tinta, .45)
  ctx.save()
  ctx.fillStyle = fundo; ctx.fillRect(0, 0, w, h)
  const u = w / 100
  ctx.textBaseline = 'alphabetic'
  if (d.estilo === 'classica') {
    ctx.strokeStyle = suave; ctx.lineWidth = u * 1.2; ctx.strokeRect(u * 7, u * 7, w - u * 14, h - u * 14)
    ctx.lineWidth = u * .5; ctx.strokeRect(u * 10, u * 10, w - u * 20, h - u * 20)
    ctx.fillStyle = tinta; ctx.textAlign = 'center'
    const linhas = quebrar(l.titulo.toUpperCase(), 12, 4)
    const tam = u * (linhas.length > 2 ? 10 : 12.5)
    ctx.font = `700 ${tam}px ${SERIF}`
    const y0 = h * .42 - (linhas.length - 1) * tam * .55
    linhas.forEach((t, i) => ctx.fillText(t, w / 2, y0 + i * tam * 1.12, w - u * 26))
    ctx.fillStyle = suave; ctx.fillRect(w / 2 - u * 10, y0 + linhas.length * tam * 1.12 - tam * .4, u * 20, u * .8)
    ctx.fillStyle = tinta; ctx.font = `italic 400 ${u * 6.5}px ${SERIF}`
    ctx.fillText(l.autor || '', w / 2, h - u * 20, w - u * 26)
  } else if (d.estilo === 'faixa') {
    ctx.fillStyle = misturar(fundo, '#000000', .35); ctx.fillRect(0, h * .56, w, h * .26)
    ctx.fillStyle = suave; ctx.fillRect(0, h * .56, w, u * 1.2); ctx.fillRect(0, h * .82 - u * 1.2, w, u * 1.2)
    ctx.fillStyle = tinta; ctx.textAlign = 'left'
    const linhas = quebrar(l.titulo.toUpperCase(), 10, 4)
    const tam = u * (linhas.length > 2 ? 12 : 15)
    ctx.font = `italic 900 ${tam}px ${SANS}`
    linhas.forEach((t, i) => ctx.fillText(t, u * 9, h * .16 + tam + i * tam * .98, w - u * 18))
    ctx.fillStyle = textoSobre(misturar(fundo, '#000000', .35)); ctx.font = `700 ${u * 6}px ${SANS}`
    ctx.fillText((l.autor || '').toUpperCase(), u * 9, h * .71, w - u * 18)
  } else {
    ctx.fillStyle = suave; ctx.beginPath(); ctx.arc(w * .78, h * .2, w * .3, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = tinta; ctx.textAlign = 'left'
    const linhas = quebrar(l.titulo, 11, 5)
    const tam = u * (linhas.length > 3 ? 10 : 13)
    ctx.font = `800 ${tam}px ${SANS}`
    const base = h - u * 22 - (linhas.length - 1) * tam
    linhas.forEach((t, i) => ctx.fillText(t, u * 9, base + i * tam, w - u * 18))
    ctx.font = `500 ${u * 6}px ${SANS}`; ctx.globalAlpha = .8
    ctx.fillText(l.autor || '', u * 9, h - u * 10, w - u * 18)
  }
  // dobra da capa (luz perto da lombada)
  const g = ctx.createLinearGradient(0, 0, u * 8, 0); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, u * 8, h)
  ctx.restore()
}

/** Capa do livro: a imagem real, ou a capa desenhada (canvas). */
export function CapaLivro({ l, className = '', selo }: { l: LivroCapa; className?: string; selo?: React.ReactNode }) {
  const url = urlDaCapa(l)
  const [falhou, setFalhou] = useState(false)
  const ref = useRef<HTMLCanvasElement>(null)
  const d = desenhoDe(l)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')!
    void document.fonts?.ready.then(() => desenharCapa(ctx, cv.width, cv.height, l, d))
  }, [l.titulo, l.autor, d.cor, d.estilo, url, falhou]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span className={`cu-capa l lv-capa ${className}`}>
      {url && !falhou ? <img src={url} alt={l.titulo} loading="lazy" onError={() => setFalhou(true)} onLoad={e => (e.currentTarget.naturalWidth < 8) && setFalhou(true)} />
        : <canvas ref={ref} width={400} height={600} aria-label={l.titulo} role="img" />}
      {selo}
    </span>
  )
}
