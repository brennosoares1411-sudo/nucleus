'use client'
// Cronômetro da prática: conta sozinho enquanto toca ou a aula anda, e até 2 min depois do último toque.
// Envia ao banco a cada 20 s e ao sair da página.
import { useCallback, useEffect, useRef, useState } from 'react'
import { relogioNovo, tique, vida } from '@/lib/teclado-pratica'
import { somarPratica } from './acoes'

export function usePratica(musica: string, inicial: number | null, ativo: boolean) {
  const r = useRef(relogioNovo(Date.now() / 1000))
  const enviado = useRef(0)
  const at = useRef(ativo)
  at.current = ativo
  const [hoje, setHoje] = useState(inicial ?? 0)
  const enviar = useCallback(() => {
    const falta = Math.floor(r.current.contado - enviado.current)
    if (falta < 1 || inicial == null) return
    enviado.current += falta
    setHoje(h => h + falta)
    void somarPratica(musica, falta).then(x => { if (x.hoje != null) setHoje(x.hoje) })
  }, [musica, inicial])
  useEffect(() => {
    const t = setInterval(() => { r.current = tique(r.current, Date.now() / 1000, at.current) }, 1000)
    const e = setInterval(enviar, 20000)
    const sair = () => enviar()
    addEventListener('pagehide', sair)
    document.addEventListener('visibilitychange', sair)
    return () => { clearInterval(t); clearInterval(e); removeEventListener('pagehide', sair); document.removeEventListener('visibilitychange', sair); enviar() }
  }, [enviar])
  const [, mexer] = useState(0)
  useEffect(() => { const t = setInterval(() => mexer(x => x + 1), 1000); return () => clearInterval(t) }, [])
  const sinal = useCallback(() => { r.current = vida(r.current, Date.now() / 1000) }, [])
  return { segundos: hoje + (r.current.contado - enviado.current), pronto: inicial != null, sinal }
}
