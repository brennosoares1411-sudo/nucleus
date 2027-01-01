'use client'
// O look em 3D, no lugar das rodas: cima, baixo e calçado inflados a partir das fotos.
import { useEffect, useRef, useState } from 'react'
import { fotoUrl, type PecaLinha } from '@/lib/guarda-roupa-dados'
import { createFit } from '@/lib/guarda-roupa-3d'
import { medirFoto } from './motor'
import { Foto } from './dialogos'

const rgb = (s: string) => (s.match(/[\d.]+/g) ?? ['0', '0', '0']).slice(0, 3).map(x => Number(x) / 255)
const imagem = (src: string) => new Promise<HTMLImageElement>((ok, nao) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nao; i.src = src })

export function Figura({ cima, baixo, pes }: { cima: PecaLinha; baixo: PecaLinha; pes: PecaLinha | null }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const [plano, setPlano] = useState(false) // sem WebGL2 ou sem foto: mostra os recortes parados
  useEffect(() => {
    const c = tela.current; if (!c) return
    let vivo = true, fig: ReturnType<typeof createFit> = null
    const obs = new ResizeObserver(() => fig?.resize())
    ;(async () => {
      const peca = async (x: PecaLinha, t: 'top' | 'bot' | 'pes') => { const src = fotoUrl(x); const [m, img] = await Promise.all([medirFoto(src, t), imagem(src)]); return { it: { ...m, src }, img } }
      const [T, B, P] = await Promise.all([peca(cima, 'top'), peca(baixo, 'bot'), pes ? peca(pes, 'pes').catch(() => null) : null])
      if (!vivo) return
      fig = createFit(c, { still: matchMedia('(prefers-reduced-motion: reduce)').matches, papel: rgb(getComputedStyle(c.parentElement!).backgroundColor) })
      if (!fig) return setPlano(true)
      fig.show(T.it, B.it, P?.it ?? null, T.img, B.img, P?.img ?? null); obs.observe(c)
    })().catch(() => vivo && setPlano(true))
    return () => { vivo = false; obs.disconnect(); fig?.stop() }
  }, [cima.foto, baixo.foto, pes?.foto]) // eslint-disable-line react-hooks/exhaustive-deps
  if (plano) return <div className="gw-plano">{[cima, baixo, ...(pes ? [pes] : [])].map(x => <Foto key={x.id} p={x} />)}</div>
  return <canvas ref={tela} key={`${cima.foto}${baixo.foto}${pes?.foto ?? ''}`} className="gw-figura" aria-label="Look em 3D, arraste para girar" />
}
