'use client'
// Envelope fechado: toca para abrir. Evita que o nome apareça na tela quando alguém está olhando junto.
import { useState } from 'react'

export function Revelar({ nome }: { nome: string }) {
  const [aberto, setAberto] = useState(false)
  return aberto
    ? <div className="am-env am-aberto"><small>Você tirou</small><b className="titulo">{nome}</b><button onClick={() => setAberto(false)}>esconder</button></div>
    : <button className="am-env" onClick={() => setAberto(true)}><span className="am-selo" aria-hidden />Toque para ver quem você tirou</button>
}
