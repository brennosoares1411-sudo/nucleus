'use client'
// Estúdio · o aviso das fitas que ainda estão no aparelho, e quem empurra a fila para o Drive
// (ao abrir o Estúdio, quando a internet volta e a cada 20 s enquanto houver fita esperando).
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CloudOff, RefreshCw, UploadCloud } from 'lucide-react'
import { estadoFila, ouvirFila, rodarFila, type EstadoFila } from './fila'

export function Envios() {
  const router = useRouter()
  const [e, setE] = useState<EstadoFila>(estadoFila)
  useEffect(() => ouvirFila(setE), [])
  useEffect(() => {
    let vivo = true
    const rodar = async (forcar = false) => { const p = await rodarFila(forcar); if (vivo && p.length) router.refresh() }
    rodar()
    const online = () => rodar(true)
    window.addEventListener('online', online)
    const t = setInterval(() => { if (estadoFila().itens.length) rodar() }, 20_000)
    return () => { vivo = false; window.removeEventListener('online', online); clearInterval(t) }
  }, [router])

  if (!e.itens.length) return null
  const n = e.itens.length, erro = e.itens.find(i => i.erro)?.erro
  return (
    <div className={`fi-envios${e.offline ? ' off' : ''}`} role="status">
      {e.offline ? <CloudOff size={16} /> : <UploadCloud size={16} className={e.rodando ? 'pulsa' : ''} />}
      <span>
        {e.offline ? `Sem internet: ${n === 1 ? '1 fita guardada' : `${n} fitas guardadas`} no aparelho`
          : e.rodando ? `Subindo ${n === 1 ? '1 fita' : `${n} fitas`} para o Drive…` : `${n === 1 ? '1 fita' : `${n} fitas`} esperando para subir`}
        {!e.rodando && erro && <small>{erro}</small>}
      </span>
      {!e.rodando && <button onClick={async () => { if ((await rodarFila(true)).length) router.refresh() }} aria-label="Tentar agora"><RefreshCw size={15} /></button>}
    </div>
  )
}
