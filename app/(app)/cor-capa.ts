'use client'
// Cor tirada das capas (pixels, sem IA, guardada no aparelho): fundo do destaque, das janelas e do player.
import { useEffect, useState } from 'react'
import { capaLegivel, corDeFundo, corDominante, desenhoDe, misturar, textoSobre } from '@/lib/estante'

export type LivroCapa = { id: string; titulo: string; autor: string; capa: string | null; foto: string | null; desenho?: unknown }
export type Artes = Omit<LivroCapa, 'id' | 'autor'>
export type Cores = { cor: string; detalhe: string; texto: string }

export const urlDaCapa = (l: Pick<LivroCapa, 'capa' | 'foto'>) => l.foto ? `/api/foto-mundo?c=${encodeURIComponent(l.foto)}` : l.capa
const CHAVE = 'nucleus:lombada:'

/** Lê a cor da capa (uma vez por capa; fica no localStorage). Sem capa, a cor do desenho. */
export function lerCores(l: Artes): Promise<Cores> {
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

/** Cor tirada da capa, pronta para receber texto. Sem capa, uma cor estável pelo título. */
export function useCorDe(a: Artes | null): React.CSSProperties {
  const [c, setC] = useState({ cor: '#26262a', texto: '#f7f4ee' })
  const chave = a ? `${a.titulo}|${a.capa ?? ''}|${a.foto ?? ''}|${JSON.stringify(a.desenho ?? null)}` : ''
  useEffect(() => {
    if (!a) return
    let vivo = true
    void lerCores(a).then(x => { if (vivo) setC(corDeFundo(x.cor)) })
    return () => { vivo = false }
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps
  return { '--b': c.cor, '--t': c.texto } as React.CSSProperties
}
