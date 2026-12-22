'use client'
// Estado da ponte do PC, perguntado pelo aparelho direto à ponte (a Vercel não alcança o seu PC). Guarda 1 min.
import { useCallback, useEffect, useState } from 'react'
import { urlSaude, type Ponte } from '@/lib/estudos-ponte'

export type EstadoPonte = 'sem' | 'testando' | 'ligada' | 'desligada' | 'chave'
export type Saude = { telegram: boolean; pasta: boolean; deposito: number; versao: number }
const guardado = new Map<string, { quando: number; estado: EstadoPonte; saude: Saude | null }>()

export function useEstadoPonte(p: Ponte | null) {
  const chave = p ? `${p.base}#${p.chave}` : ''
  const [r, setR] = useState<{ estado: EstadoPonte; saude: Saude | null }>(() => {
    const g = guardado.get(chave)
    return !p ? { estado: 'sem', saude: null } : g && Date.now() - g.quando < 60e3 ? g : { estado: 'testando', saude: null }
  })
  const testar = useCallback(async (forcar = false, quieto = false) => {
    if (!p) return setR({ estado: 'sem', saude: null })
    const g = guardado.get(chave)
    if (!forcar && g && Date.now() - g.quando < 60e3) return setR(g)
    if (!quieto) setR(x => ({ ...x, estado: 'testando' }))
    let novo: { estado: EstadoPonte; saude: Saude | null }
    try {
      const j = await fetch(urlSaude(p), { cache: 'no-store', signal: AbortSignal.timeout(6000) }).then(x => x.json()) as Saude & { ponte?: string; chave?: boolean }
      novo = j.ponte !== 'nucleus' ? { estado: 'desligada', saude: null } : !j.chave ? { estado: 'chave', saude: j } : { estado: 'ligada', saude: j }
    } catch { novo = { estado: 'desligada', saude: null } }
    guardado.set(chave, { ...novo, quando: Date.now() })
    setR(novo)
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { testar() }, [testar])
  // desligada: procura de novo sozinha a cada 30 s e ao voltar para o app
  useEffect(() => {
    if (r.estado !== 'desligada') return
    const f = () => { if (document.visibilityState === 'visible') void testar(true, true) }
    const t = setInterval(f, 30e3); document.addEventListener('visibilitychange', f)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) }
  }, [r.estado, testar])
  return { ...r, testar }
}

export const TEXTO_ESTADO: Record<EstadoPonte, string> = {
  sem: 'Ponte não configurada',
  testando: 'Procurando a ponte…',
  ligada: 'Ponte ligada',
  desligada: 'Ponte desligada',
  chave: 'Chave da ponte errada',
}
