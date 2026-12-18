'use client'
// Sala de teclado · T6: desenha um ABC com o abcjs (MIT), carregado só quando a partitura aparece.
import { useEffect, useRef } from 'react'

export function Partitura({ abc, classe, escala = 1 }: { abc: string; classe?: string; escala?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let vivo = true
    void import('abcjs').then(m => {
      const el = ref.current
      if (!vivo || !el) return
      m.default.renderAbc(el, abc, { responsive: 'resize', scale: escala, add_classes: true, foregroundColor: getComputedStyle(el).color, paddingtop: 4, paddingbottom: 4, paddingleft: 4, paddingright: 4 })
    })
    return () => { vivo = false }
  }, [abc, escala])
  return <div ref={ref} className={'tk-partitura' + (classe ? ' ' + classe : '')} />
}
