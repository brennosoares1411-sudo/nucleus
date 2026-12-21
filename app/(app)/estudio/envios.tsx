'use client'
// Estúdio · o aviso dos áudios que ainda estão só no aparelho, e quem empurra a fila para o Drive
// (ao abrir o Estúdio, quando a internet volta e a cada 20 s enquanto houver áudio esperando).
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CloudOff, RefreshCw, UploadCloud } from 'lucide-react'
import '../base-musica.css'
import { estadoFila, ouvirFila, rodarFila, type EstadoFila } from './fila'

export function Envios() {
  const router = useRouter()
  const [e, setE] = useState<EstadoFila>(estadoFila)
  useEffect(() => ouvirFila(setE), [])
  useEffect(() => {
    let vivo = true
    const rodar = async (forcar = false) => { const p = await rodarFila(forcar); if (vivo && p.length) router.refresh() }
    void rodar()
    const online = () => void rodar(true)
    window.addEventListener('online', online)
    const t = setInterval(() => { if (estadoFila().itens.length) void rodar() }, 20_000)
    return () => { vivo = false; window.removeEventListener('online', online); clearInterval(t) }
  }, [router])

  const n = e.itens.length, erro = e.itens.find(i => i.erro)?.erro
  // subindo normalmente não precisa de aviso: ele só aparece quando algo espera
  if (!n || (e.rodando && !erro && !e.offline)) return null
  return (
    <div className="nm-envio" role="status">
      {e.offline ? <CloudOff size={18} /> : <UploadCloud size={18} />}
      <span>{e.offline ? 'Sem internet. ' : ''}{n === 1 ? '1 áudio guardado no aparelho' : `${n} áudios guardados no aparelho`}{erro && !e.offline && <small>{erro}</small>}</span>
      <button onClick={async () => { if ((await rodarFila(true)).length) router.refresh() }} disabled={e.rodando} aria-label="Tentar enviar agora"><RefreshCw size={17} /></button>
    </div>
  )
}
