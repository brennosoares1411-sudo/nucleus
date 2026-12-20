'use client'
// Modo sala (Cultura): a cena 3D ocupa a tela inteira, sem nada por cima. Cada parte do módulo é um rótulo
// preso a um ponto da cena; passar o mouse acende, clicar abre a parte num painel lateral único.
// No iPhone (cena 2D), os rótulos ficam numa fileira embaixo e o painel sobe como folha.
// Tecla "/" abre a busca; Esc fecha o painel.
import { useEffect } from 'react'
import { Search, X } from 'lucide-react'
import './sala-modo.css'

export type Ponto = { id: string; rotulo: string; n?: number | null; x: number; y: number; alerta?: boolean }

export function SalaModo({ titulo, fundo, pontos, painel, mudar, acoes, aoBuscar, rodape, avisos, children, classe }: {
  titulo: string; fundo: React.ReactNode; pontos: Ponto[]; painel: string | null; mudar: (id: string | null) => void
  acoes?: React.ReactNode; aoBuscar?: () => void; rodape?: React.ReactNode; avisos?: React.ReactNode; children?: React.ReactNode; classe?: string
}) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement
      if (/INPUT|TEXTAREA|SELECT/.test(alvo.tagName) || alvo.isContentEditable || document.querySelector('dialog[open]')) return
      if (e.key === '/' && aoBuscar) { e.preventDefault(); aoBuscar() }
      if (e.key === 'Escape' && painel) mudar(null)
    }
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla)
  }, [painel, mudar, aoBuscar])
  const atual = pontos.find(p => p.id === painel)

  return (
    <main className={`sm${painel ? ' sm-aberto' : ''}${classe ? ` ${classe}` : ''}`} style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
      <div className="sm-fundo">{fundo}</div>
      <header className="sm-barra">
        <h1 className="titulo">{titulo}</h1>
        {aoBuscar && <button type="button" className="sm-buscar" onClick={aoBuscar}><Search size={16} /><span>Buscar</span><kbd>/</kbd></button>}
        <div className="sm-acoes">{acoes}</div>
      </header>
      {avisos && <div className="sm-avisos">{avisos}</div>}
      <nav className="sm-pontos" aria-label={`Partes de ${titulo}`}>
        {pontos.map(p => (
          <button key={p.id} type="button" className={`sm-ponto${p.alerta ? ' alerta' : ''}`} style={{ '--x': `${p.x}%`, '--y': `${p.y}%` } as React.CSSProperties}
            aria-pressed={painel === p.id} onClick={() => mudar(painel === p.id ? null : p.id)}>
            <i aria-hidden /><span>{p.rotulo}</span>{p.n != null && p.n > 0 && <b>{p.n}</b>}
          </button>))}
      </nav>
      {atual && <aside className="sm-painel" aria-label={atual.rotulo}>
        <header><h2>{atual.rotulo}</h2><button type="button" className="sm-x" onClick={() => mudar(null)} aria-label="Fechar"><X size={20} /></button></header>
        <div className="sm-corpo">{children}</div>
      </aside>}
      {rodape && <div className="sm-rodape">{rodape}</div>}
    </main>
  )
}
