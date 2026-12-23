'use client'
// Recorte do fundo no navegador, com o ajuste de quanto tirar. A foto original só é trocada quando a peça é salva.
import { useEffect, useRef, useState } from 'react'
import { tirarFundo } from './motor'

export type Recorte = { url: string | null; jaSemFundo: boolean; nota: string }
export function Recortar({ src, mudou }: { src: string; mudou: (r: Recorte | null) => void }) {
  const [tol, setTol] = useState(50)
  const [r, setR] = useState<Recorte | null>(null)
  const [manter, setManter] = useState(false)
  const avisa = useRef(mudou); useEffect(() => { avisa.current = mudou })
  useEffect(() => {
    let vivo = true
    const t = setTimeout(() => tirarFundo(src, tol).then(x => { if (!vivo) return; setR(x); avisa.current(x) }, () => vivo && setR({ url: null, jaSemFundo: false, nota: 'A foto não abriu para recortar.' })), 180)
    return () => { vivo = false; clearTimeout(t) }
  }, [src, tol])
  return <>
    <img className="gr-foto" src={!manter && r?.url ? r.url : src} alt="" draggable={false} />
    {r && !r.jaSemFundo && <div className="gw-corte">
      <label><input type="checkbox" checked={!manter} onChange={e => { setManter(!e.target.checked); avisa.current(e.target.checked ? r : null) }} />Sem fundo</label>
      {!manter && <input type="range" min={0} max={100} step={5} value={tol} onChange={e => setTol(Number(e.target.value))} aria-label="Quanto tirar do fundo" />}
      {!manter && r.nota && <small>{r.nota}</small>}</div>}
  </>
}
