'use client'
// Busca enquanto você digita: espera uma pausa curta e chama a busca; respostas atrasadas de uma busca velha são ignoradas.
import { useEffect, useRef } from 'react'

/** Chama `fazer` 400 ms depois de parar de digitar (com pelo menos `min` letras). `extra` refaz a busca quando muda. */
export function useAoDigitar(texto: string, fazer: (t: string) => unknown, extra: unknown[] = [], min = 2, ms = 400) {
  const f = useRef(fazer)
  f.current = fazer
  useEffect(() => {
    const t = texto.trim()
    if (t.length < min) return
    const id = setTimeout(() => void f.current(t), ms)
    return () => clearTimeout(id)
  }, [texto, min, ms, ...extra]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Para ignorar respostas fora de ordem: `const vale = vez()` antes de buscar; depois, `if (!vale()) return`. */
export function useVez() {
  const n = useRef(0)
  return () => { const v = ++n.current; return () => v === n.current }
}
