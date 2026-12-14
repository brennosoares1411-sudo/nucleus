'use client'
// Estante 2D leve (iPhone e telas pequenas): lombadas em CSS, uma prateleira por estado, rolando de lado.
// Mesmas medidas e cores da 3D. Tocar levanta o livro; tocar de novo abre.
import { PRATELEIRAS, medidas } from '@/lib/estante'
import type { Cores, LivroCapa } from './capas'

type Livro = LivroCapa & { paginas: number | null; estado: 'quero' | 'lendo' | 'lido' | 'aband' }
const PX = 680 // pixels por metro

export function Estante2D({ livros, cores, sel, tocar, abrir }: { livros: Livro[]; cores: (l: Livro) => Cores; sel: string | null; tocar: (id: string | null) => void; abrir: (id: string) => void }) {
  return (
    <div className="lv-2d">
      {PRATELEIRAS.map(([estado, nome]) => {
        const lista = livros.filter(l => l.estado === estado)
        if (!lista.length) return null
        return (
          <section key={estado} className="lv-prat">
            <div className="lv-vao">{lista.map(l => {
              const m = medidas(l), c = cores(l), sobrenome = (l.autor.split(',')[0] ?? '').trim().split(/\s+/).pop() ?? ''
              return (
                <button key={l.id} className={`lv-lombada${sel === l.id ? ' sel' : ''}${estado === 'lendo' ? ' marcado' : ''}`} aria-label={`${l.titulo}${l.autor ? `, ${l.autor}` : ''}`}
                  style={{ width: Math.max(16, Math.round(m.espessura * PX)), height: Math.round(m.altura * PX), '--c': c.cor, '--d': c.detalhe, '--t': c.texto } as React.CSSProperties}
                  onClick={() => sel === l.id ? abrir(l.id) : tocar(l.id)}>
                  <span className="lv-tit">{l.titulo}</span>{sobrenome && <span className="lv-aut">{sobrenome}</span>}
                </button>
              )
            })}</div>
            <div className="lv-tabua"><span>{nome} · {lista.length}</span></div>
          </section>
        )
      })}
    </div>
  )
}
