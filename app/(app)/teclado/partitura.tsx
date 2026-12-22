'use client'
// Teclado · desenha um ABC com o abcjs (MIT), carregado só quando a partitura aparece.
import { useEffect, useRef } from 'react'

export function Partitura({ abc, largura }: { abc: string; largura?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let vivo = true
    void import('abcjs').then(m => {
      const el = ref.current
      if (!vivo || !el) return
      m.default.renderAbc(el, abc, { responsive: 'resize', staffwidth: largura ?? Math.max(300, Math.min(900, el.clientWidth - 20)), add_classes: true, foregroundColor: getComputedStyle(el).color, paddingtop: 4, paddingbottom: 4, paddingleft: 4, paddingright: 4 })
    })
    return () => { vivo = false }
  }, [abc, largura])
  return <div ref={ref} className="tq-partitura" />
}
