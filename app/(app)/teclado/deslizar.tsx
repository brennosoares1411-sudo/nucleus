'use client'
// Sala de teclado · arrastar uma música para a esquerda apaga (dedo no iPhone, mouse no PC); "Desfazer" por 6 segundos.
// Só apaga de verdade quando o aviso some (ou ao sair da página).
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { apagarMusica } from './acoes'

const LIMITE = 90

export function ItemDeslizar({ href, aoApagar, children }: { href: string; aoApagar: () => void; children: React.ReactNode }) {
  const [dx, setDx] = useState(0)
  const ini = useRef<{ x: number; y: number; id: number } | null>(null), arrastou = useRef(false), horizontal = useRef<boolean | null>(null)
  const soltar = () => {
    if (!ini.current) return
    ini.current = null
    if (dx <= -LIMITE) { setDx(-600); setTimeout(aoApagar, 180) } else setDx(0)
  }
  return (
    <div className="tk-desl">
      <div className="tk-desl-fundo" style={{ opacity: Math.min(1, -dx / LIMITE) }}><Trash2 size={16} /> {dx <= -LIMITE ? 'Solte para apagar' : 'Apagar'}</div>
      <Link href={href} className="tk-item tk-desl-item" draggable={false} style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: ini.current ? 'none' : undefined }}
        onPointerDown={e => { ini.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; arrastou.current = false; horizontal.current = null }}
        onPointerMove={e => {
          const s = ini.current
          if (!s) return
          const mx = e.clientX - s.x, my = e.clientY - s.y
          if (horizontal.current == null && Math.hypot(mx, my) > 8) { horizontal.current = Math.abs(mx) > Math.abs(my); if (horizontal.current) e.currentTarget.setPointerCapture(s.id) }
          if (!horizontal.current) return
          arrastou.current = true
          setDx(Math.min(0, mx))
        }}
        onPointerUp={soltar} onPointerCancel={() => { ini.current = null; setDx(0) }}
        onClickCapture={e => { if (arrastou.current) { e.preventDefault(); e.stopPropagation() } }}>
        {children}
      </Link>
    </div>
  )
}

/** Apagadas esperando o "Desfazer". */
export function useApagarComDesfazer() {
  const router = useRouter()
  const [pendente, setPendente] = useState<{ id: string; titulo: string } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null), atual = useRef(pendente)
  atual.current = pendente
  const confirmar = (p: { id: string } | null) => { if (p) void apagarMusica(p.id).then(() => router.refresh()) }
  const apagar = (id: string, titulo: string) => {
    if (timer.current) clearTimeout(timer.current)
    confirmar(atual.current)
    setPendente({ id, titulo })
    timer.current = setTimeout(() => { confirmar({ id }); setPendente(null) }, 6000)
  }
  const desfazer = () => { if (timer.current) clearTimeout(timer.current); setPendente(null) }
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); if (atual.current) void apagarMusica(atual.current.id) } }, [])
  return { pendente, apagar, desfazer }
}
