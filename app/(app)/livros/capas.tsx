'use client'
// Capas e lombadas dos livros: cor tirada da capa real (pixels, sem IA, guardada no aparelho) e capa desenhada quando não há capa.
// O mesmo desenho serve à estante 2D (canvas na tela) e à 3D (textura).
import { useEffect, useRef, useState } from 'react'
import { capaLegivel, corDominante, desenhoDe, misturar, quebrar, textoSobre, type Desenho } from '@/lib/estante'
import { imagemDe } from '../cultura-comum'

export type LivroCapa = { id: string; titulo: string; autor: string; capa: string | null; foto: string | null; desenho?: unknown }
export type Cores = { cor: string; detalhe: string; texto: string }

export const urlDaCapa = (l: LivroCapa) => imagemDe(l.foto, l.capa)
const CHAVE = 'nucleus:lombada:'

/** Lê a cor da capa (uma vez por capa; fica no localStorage). Sem capa, a cor do desenho. */
export function lerCores(l: LivroCapa): Promise<Cores> {
  const url = capaLegivel(urlDaCapa(l))
  const doDesenho = (): Cores => { const d = desenhoDe(l); return { cor: d.cor, detalhe: misturar(d.cor, textoSobre(d.cor), .55), texto: textoSobre(d.cor) } }
  if (!url) return Promise.resolve(doDesenho())
  try { const c = localStorage.getItem(CHAVE + url); if (c) return Promise.resolve(JSON.parse(c) as Cores) } catch { /* sem localStorage */ }
  return new Promise(res => {
    const img = new Image()
    img.onload = () => {
      try {
        if (img.naturalWidth < 8) return res(doDesenho()) // Open Library devolve 1×1 quando não tem capa
        const cv = document.createElement('canvas'); cv.width = 24; cv.height = 36
        const ctx = cv.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(img, 0, 0, 24, 36)
        const { cor, detalhe } = corDominante(ctx.getImageData(0, 0, 24, 36).data)
        const c = { cor, detalhe, texto: textoSobre(cor) }
        try { localStorage.setItem(CHAVE + url, JSON.stringify(c)) } catch { /* cheio */ }
        res(c)
      } catch { res(doDesenho()) }
    }
    img.onerror = () => res(doDesenho())
    img.src = url
  })
}

/** Cores de todos os livros, preenchidas aos poucos (padrão do desenho enquanto carrega). */
export function useCores(livros: LivroCapa[]) {
  const [cores, setCores] = useState<Record<string, Cores>>({})
  const chave = livros.map(l => `${l.id}:${l.capa ?? ''}:${l.foto ?? ''}:${JSON.stringify(l.desenho ?? null)}`).join('|')
  useEffect(() => {
    let vivo = true
    for (const l of livros) void lerCores(l).then(c => { if (vivo) setCores(x => x[l.id]?.cor === c.cor && x[l.id]?.detalhe === c.detalhe ? x : { ...x, [l.id]: c }) })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return (l: LivroCapa): Cores => cores[l.id] ?? (() => { const d = desenhoDe(l); return { cor: d.cor, detalhe: misturar(d.cor, textoSobre(d.cor), .55), texto: textoSobre(d.cor) } })()
}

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

/** Lombada em `w`×`h` px (w pequeno, h grande): título deitado, autor embaixo, duas faixas na cor do detalhe. */
export function desenharLombada(ctx: CanvasRenderingContext2D, w: number, h: number, l: { titulo: string; autor: string }, c: Cores) {
  ctx.save()
  ctx.fillStyle = c.cor; ctx.fillRect(0, 0, w, h)
  const g = ctx.createLinearGradient(0, 0, w, 0)
  g.addColorStop(0, 'rgba(0,0,0,.22)'); g.addColorStop(.18, 'rgba(255,255,255,.08)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = c.detalhe
  ctx.fillRect(0, h * .055, w, Math.max(2, h * .008)); ctx.fillRect(0, h * .945 - Math.max(2, h * .008), w, Math.max(2, h * .008))
  ctx.translate(w / 2, h / 2); ctx.rotate(Math.PI / 2)
  ctx.fillStyle = c.texto; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const largura = h * .62
  let tam = Math.min(w * .5, 40)
  ctx.font = `800 ${tam}px ${SANS}`
  while (tam > 9 && ctx.measureText(l.titulo).width > largura) { tam -= 1; ctx.font = `800 ${tam}px ${SANS}` }
  const titulo = ctx.measureText(l.titulo).width > largura ? l.titulo.slice(0, Math.max(4, Math.floor(l.titulo.length * largura / ctx.measureText(l.titulo).width) - 1)) + '…' : l.titulo
  ctx.fillText(titulo, -h * .07, 0)
  const sobrenome = (l.autor.split(',')[0] ?? '').trim().split(/\s+/).pop() ?? ''
  if (sobrenome) { ctx.globalAlpha = .8; ctx.font = `600 ${Math.min(tam * .7, w * .36)}px ${SANS}`; ctx.fillText(sobrenome.toUpperCase(), h * .36, 0, h * .16) }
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
