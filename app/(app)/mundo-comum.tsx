'use client'
// Peças comuns das telas de Pessoas, Lugares e Wishlist.
import { useEffect, useRef, useTransition } from 'react'
import { X } from 'lucide-react'
import { useItens } from './itens'
import { prepararFoto } from './guarda-roupa/dialogos'
import './mundo.css'

export const fotoMundo = (caminho: string) => `/api/foto-mundo?c=${encodeURIComponent(caminho)}`
export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const dm = (d: string) => `${Number(d.slice(8, 10))} ${MESES[Number(d.slice(5, 7)) - 1]}`
export const dma = (d: string) => `${dm(d)} ${d.slice(0, 4)}`
export const brl = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v)

/** Diálogo que abre ao montar. */
export function Dialogo({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className="criar mu-dlg" onClose={e => e.target === ref.current && fechar()} onClick={e => e.target === ref.current && fechar()}>
      <div className="mu-dlg-topo"><h2 className="titulo">{titulo}</h2><button type="button" className="btn-ic" onClick={fechar} aria-label="Fechar"><X size={18} /></button></div>
      {children}
    </dialog>
  )
}

/** Roda uma ação do servidor, avisa o resultado. */
export function useRodar() {
  const { avisar } = useItens()
  const [ocupado, iniciar] = useTransition()
  const rodar = (acao: () => Promise<{ erro?: string }>, ok?: string, depois?: () => void) => iniciar(async () => {
    const r = await acao()
    if (r.erro) return avisar(r.erro)
    if (ok) avisar(ok)
    depois?.()
  })
  return { ocupado, rodar, avisar }
}

export const Campo = ({ nome, children }: { nome: string; children: React.ReactNode }) => <label className="mu-campo"><span>{nome}</span>{children}</label>

/** Botão de escolher/tirar foto: devolve já comprimida (data URL). */
export function EscolherFoto({ rotulo, aoEscolher }: { rotulo: string; aoEscolher: (dataUrl: string) => void }) {
  const { avisar } = useItens()
  return (
    <label className="botao secundario mu-foto-btn">{rotulo}
      <input type="file" accept="image/*" onChange={async e => {
        const f = e.target.files?.[0]; e.target.value = ''
        if (f) try { aoEscolher(await prepararFoto(f)) } catch { avisar('A foto não abriu.') }
      }} />
    </label>
  )
}
