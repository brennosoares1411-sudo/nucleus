'use client'
// Looks: colagem das peças (sem fundo) num quadro. Montar = tocar na peça para pôr/tirar e arrastar para arrumar.
import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check, Minus, Pencil, Plus, Star, Trash2, X } from 'lucide-react'
import { CATEGORIAS, OCASIOES, type Categoria } from '@/lib/guarda-roupa'
import type { ItemLook, Look, PecaLinha, Usado } from '@/lib/guarda-roupa-dados'
import { Foto } from './dialogos'
import { apagarLook, salvarLook } from './acoes'

export type Rascunho = { id?: string; nome: string; ocasiao: string | null; favorito: boolean; itens: ItemLook[] }

/** Posição inicial de uma peça nova na colagem, pela categoria. */
export function posicaoPara(p: PecaLinha, n: number): ItemLook {
  const base: Record<string, [number, number, number]> = { roupas: [8 + (n % 2) * 44, 6 + Math.floor(n / 2) * 30, 40], calcados: [14, 64, 32], acessorios: [70, 62, 22], perfumes: [72, 40, 18] }
  const [x, y, s] = ['calca', 'bermuda', 'short'].includes(p.tipo) ? [52, 10, 38] : base[p.categoria] ?? [30, 30, 34]
  return { p: p.id, x, y: Math.min(y, 70), s, r: 0 }
}

export function Colagem({ itens, pecas, className }: { itens: ItemLook[]; pecas: PecaLinha[]; className?: string }) {
  return <div className={`gr-colagem ${className ?? ''}`}>{itens.map((i, k) => { const p = pecas.find(x => x.id === i.p)
    return p ? <span key={k} style={{ left: `${i.x}%`, top: `${i.y}%`, width: `${i.s}%`, transform: `rotate(${i.r}deg)` }}><Foto p={p} /></span> : null })}</div>
}

export function ListaLooks({ looks, pecas, usados, abrir, vestir }: { looks: Look[]; pecas: PecaLinha[]; usados: Usado[]; abrir: (r: Rascunho) => void; vestir: (ids: string[]) => void }) {
  const [filtro, setFiltro] = useState<string>('todos')
  const lista = looks.filter(l => filtro === 'todos' || (filtro === 'fav' ? l.favorito : l.ocasiao === filtro))
  const vezes = (id: string) => usados.filter(u => u.look_id === id).length
  return <>
    <div className="gr-filtros">{[['todos', 'Todos'], ['fav', 'Favoritos'], ...OCASIOES.map(o => [o, o])].map(([k, n]) =>
      <button key={k} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{n}</button>)}</div>
    <div className="gr-looks">
      <button className="gr-look novo" onClick={() => abrir({ nome: '', ocasiao: null, favorito: false, itens: [] })}><Plus />Montar look</button>
      {lista.map(l => <div key={l.id} className="gr-look">
        <button className="gr-look-vestir" title="Vestir este look" onClick={() => vestir(l.itens.map(i => i.p))}><Colagem itens={l.itens} pecas={pecas} />
          <span className="gr-look-rod"><b>{l.nome}</b><small>{[l.ocasiao, vezes(l.id) ? `usado ${vezes(l.id)}×` : 'nunca usado'].filter(Boolean).join(', ')}</small>
            {l.favorito && <Star className="gr-estrela" size={16} />}</span></button>
        <button className="gr-look-editar" aria-label={`Editar ${l.nome}`} onClick={() => abrir({ ...l, itens: l.itens.map(i => ({ ...i })) })}><Pencil size={16} /></button></div>)}
    </div>
    {!looks.length && <p className="livre">Monte o primeiro look: toque nas peças para pôr na colagem e arraste para arrumar.</p>}
  </>
}

export function Montar({ inicial, pecas, avisar, voltar, usar }: { inicial: Rascunho; pecas: PecaLinha[]; avisar: (t: string) => void; voltar: () => void; usar: (r: Rascunho) => void }) {
  const router = useRouter()
  const [l, setL] = useState(inicial)
  const [cat, setCat] = useState<Categoria>('roupas')
  const [sel, setSel] = useState<number | null>(null)
  const [ocupado, iniciar] = useTransition()
  const quadro = useRef<HTMLDivElement>(null)
  const ativas = pecas.filter(p => !p.rascunho && !p.saiu_em)
  const mudarItem = (k: number, m: Partial<ItemLook>) => setL(x => ({ ...x, itens: x.itens.map((i, j) => j === k ? { ...i, ...m } : i) }))
  const alternar = (p: PecaLinha) => setL(x => {
    const k = x.itens.findIndex(i => i.p === p.id)
    return { ...x, itens: k >= 0 ? x.itens.filter((_, j) => j !== k) : [...x.itens, posicaoPara(p, x.itens.length)] }
  })
  const arrastar = (k: number) => (ev: React.PointerEvent<HTMLSpanElement>) => {
    if ((ev.target as HTMLElement).closest('button')) return
    setSel(k)
    const r = quadro.current!.getBoundingClientRect(), i = l.itens[k], sx = ev.clientX, sy = ev.clientY
    const el = ev.currentTarget; el.setPointerCapture(ev.pointerId)
    const mover = (e: PointerEvent) => mudarItem(k, { x: Math.max(-15, Math.min(95, i.x + (e.clientX - sx) / r.width * 100)), y: Math.max(-15, Math.min(90, i.y + (e.clientY - sy) / r.height * 100)) })
    el.addEventListener('pointermove', mover)
    el.addEventListener('pointerup', () => el.removeEventListener('pointermove', mover), { once: true })
  }
  const salvar = (depois?: (id: string) => void) => iniciar(async () => {
    const r = await salvarLook(l); if (r.erro) return avisar(r.erro)
    setL(x => ({ ...x, id: r.id })); avisar('Look salvo'); router.refresh(); depois?.(r.id!)
  })
  const it = sel != null ? l.itens[sel] : null
  return (
    <div className="gr-montar">
      <div>
        <button className="gr-voltar" onClick={voltar}><ArrowLeft size={16} />Looks</button>
        <div className="gr-quadro" ref={quadro} onPointerDown={e => e.target === quadro.current && setSel(null)}>
          {l.itens.map((i, k) => { const p = pecas.find(x => x.id === i.p); if (!p) return null
            return <span key={i.p} className={`gr-item${sel === k ? ' sel' : ''}`} onPointerDown={arrastar(k)}
              style={{ left: `${i.x}%`, top: `${i.y}%`, width: `${i.s}%`, transform: `rotate(${i.r}deg)`, zIndex: sel === k ? 5 : 1 }}><Foto p={p} /></span> })}
          {!l.itens.length && <p className="gr-quadro-vazio">Toque nas peças ao lado para pôr na colagem. Arraste para arrumar.</p>}
        </div>
        {it && <div className="gr-ajuste">
          <button onClick={() => mudarItem(sel!, { s: Math.max(10, it.s - 4) })} aria-label="Menor"><Minus size={16} /></button><span>tamanho</span>
          <button onClick={() => mudarItem(sel!, { s: Math.min(80, it.s + 4) })} aria-label="Maior"><Plus size={16} /></button>
          <input type="range" min={-30} max={30} value={it.r} onChange={e => mudarItem(sel!, { r: Number(e.target.value) })} aria-label="Girar" />
          <button onClick={() => { setL(x => ({ ...x, itens: x.itens.filter((_, j) => j !== sel) })); setSel(null) }} aria-label="Tirar"><X size={16} /></button></div>}
      </div>
      <aside className="caixa-c gr-montar-lado">
        <input className="gr-nome" value={l.nome} placeholder="Nome do look" onChange={e => setL({ ...l, nome: e.target.value })} aria-label="Nome do look" />
        <div className="gr-chips">{OCASIOES.map(o => <button key={o} aria-pressed={l.ocasiao === o} onClick={() => setL({ ...l, ocasiao: l.ocasiao === o ? null : o })}>{o}</button>)}</div>
        <div className="gr-filtros mini">{(Object.keys(CATEGORIAS) as Categoria[]).map(c => <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>{CATEGORIAS[c]}</button>)}</div>
        <div className="gr-faixa">{ativas.filter(p => p.categoria === cat).map(p => <button key={p.id} title={p.nome} className={l.itens.some(i => i.p === p.id) ? 'usada' : ''} onClick={() => alternar(p)}><Foto p={p} /></button>)}
          {!ativas.some(p => p.categoria === cat) && <small className="suave">Nada aqui ainda.</small>}</div>
        <div className="dlg-rodape">
          {l.id && <button className="botao secundario" disabled={ocupado} aria-label="Apagar look" onClick={() => iniciar(async () => { const r = await apagarLook(l.id!); if (r.erro) return avisar(r.erro); avisar('Look apagado'); router.refresh(); voltar() })}><Trash2 size={16} /></button>}
          <button className={`botao secundario gr-fav-b${l.favorito ? ' on' : ''}`} onClick={() => setL({ ...l, favorito: !l.favorito })}><Star size={16} />{l.favorito ? 'Favorito' : 'Favoritar'}</button>
          <button className="botao secundario" disabled={!l.itens.length} onClick={() => usar(l)}><Check size={16} />Usei</button>
          <button className="botao" disabled={ocupado || !l.itens.length} onClick={() => salvar()}>Salvar</button>
        </div>
      </aside>
    </div>
  )
}
