'use client'
// Editor da planta: arrastar cômodos, móveis, portas e janelas; medidas, cores e o módulo que cada móvel abre.
// Rascunho fica no navegador até "Salvar"; desfazer guarda os últimos 60 passos.
import { useEffect, useRef, useState, useTransition } from 'react'
import dynamic from 'next/dynamic'
import { Box, Copy, DoorOpen, Gift, Plus, RotateCw, Square, Trash2, Undo2, X } from 'lucide-react'
import { CATALOGO, MODULOS, area, encaixar, limites, novoId, novoMovel, r2, salaDe, type Abertura, type Modulo, type Movel, type Planta, type Sala } from '@/lib/planta'
import { Planta2D, type AlvoEd } from './planta2d'
import type { Alvo } from './planta3d'
import { salvarPlanta } from './acoes'

const Planta3D = dynamic(() => import('./planta3d'), { ssr: false, loading: () => <div className="p3d carregando">Montando a casa em 3D…</div> })
const cm = (m: number) => Math.round(m * 100)
const TIPOS_AB = { porta: 'Porta', janela: 'Janela', cortina: 'Cortina' } as const

type Props = { planta: Planta; desejos: { id: string; nome: string }[]; avisar: (t: string) => void; fechar: () => void }

export function EditorPlanta({ planta: inicial, desejos, avisar, fechar }: Props) {
  const [p, setP] = useState<Planta>(inicial)
  const [sel, setSel] = useState<AlvoEd | null>(null)
  const [vista, setVista] = useState<'2d' | '3d'>('2d')
  const [painel, setPainel] = useState<'catalogo' | 'desejo' | null>(null)
  const hist = useRef<Planta[]>([]), arrastando = useRef(false)
  const [mudou, setMudou] = useState(false)
  const [ocupado, iniciar] = useTransition()

  const aplicar = (n: Planta) => { hist.current = [...hist.current.slice(-59), p]; setP(n); setMudou(true) }
  const mudar = (n: Planta, fim?: boolean) => {
    if (fim) { arrastando.current = false; return }
    if (!arrastando.current) { hist.current = [...hist.current.slice(-59), p]; arrastando.current = true }
    setP(n); setMudou(true)
  }
  const desfazer = () => { const a = hist.current.pop(); if (a) { setP(a); setSel(null) } }
  const sair = () => { if (!mudou || confirm('Descartar as mudanças na planta?')) fechar() }
  const salvar = () => iniciar(async () => { const r = await salvarPlanta(p); if (r.erro) return avisar(r.erro); avisar('Planta salva'); fechar() })

  // Atalhos: Ctrl+Z desfaz, Delete apaga, R gira.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea')) return
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); desfazer() }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); apagar() }
      else if (e.key === 'r' && sel && sel.tipo !== 'sala') girar()
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = '' } }, [])

  const sala = sel?.tipo === 'sala' ? p.salas.find(s => s.id === sel.id) : undefined
  const movel = sel?.tipo === 'movel' ? p.moveis.find(m => m.id === sel.id) : undefined
  const ab = sel?.tipo === 'abertura' ? p.aberturas.find(a => a.id === sel.id) : undefined

  const setSala = (k: Partial<Sala>) => sala && aplicar({ ...p, salas: p.salas.map(s => s.id === sala.id ? { ...s, ...k } : s) })
  const setMovel = (k: Partial<Movel>) => movel && aplicar({ ...p, moveis: p.moveis.map(m => m.id === movel.id ? { ...m, ...k } : m) })
  const setAb = (k: Partial<Abertura>) => ab && aplicar({ ...p, aberturas: p.aberturas.map(a => a.id === ab.id ? { ...a, ...k } : a) })
  function girar() {
    if (movel) setMovel({ rot: (movel.rot + 90) % 360 })
    else if (ab) setAb({ rot: ab.rot ? 0 : 90 })
  }
  function apagar() {
    if (!sel) return
    if (sala && !confirm(`Apagar o cômodo ${sala.nome}? As rotinas e pendências dele vão para "Casa toda".`)) return
    aplicar({ ...p, salas: p.salas.filter(s => s.id !== sel.id), moveis: p.moveis.filter(m => m.id !== sel.id), aberturas: p.aberturas.filter(a => a.id !== sel.id) })
    setSel(null)
  }
  const duplicar = () => { if (!movel) return; const n = { ...movel, id: novoId(), x: encaixar(movel.x + .3), y: encaixar(movel.y + .3) }; aplicar({ ...p, moveis: [...p.moveis, n] }); setSel({ tipo: 'movel', id: n.id }) }

  // Onde nasce o que é novo: no meio do cômodo escolhido, ou no meio da casa.
  const centro = () => {
    const s = sala ?? (movel ? salaDe(p, movel.x, movel.y) : undefined)
    if (s) return { x: encaixar(s.x + s.w / 2), y: encaixar(s.y + s.h / 2) }
    const l = limites(p); return { x: encaixar((l.x0 + l.x1) / 2), y: encaixar((l.y0 + l.y1) / 2) }
  }
  const addMovel = (m: Movel) => { aplicar({ ...p, moveis: [...p.moveis, m] }); setSel({ tipo: 'movel', id: m.id }); setPainel(null) }
  const addSala = () => {
    const l = limites(p), s: Sala = { id: novoId('s'), chave: '', nome: 'Novo cômodo', x: encaixar(l.x1 + .2), y: encaixar(l.y0), w: 3, h: 3, parede: '#f0ede6', piso: '#d9c7a8' }
    aplicar({ ...p, salas: [...p.salas, s] }); setSel({ tipo: 'sala', id: s.id })
  }
  const addAbertura = (tipo: Abertura['tipo']) => {
    const s = sala ?? p.salas[0]; if (!s) return
    const a: Abertura = { id: novoId('a'), tipo, x: encaixar(s.x + s.w / 2), y: s.y, w: tipo === 'porta' ? .8 : tipo === 'cortina' ? 1.6 : 1, rot: 0 }
    aplicar({ ...p, aberturas: [...p.aberturas, a] }); setSel({ tipo: 'abertura', id: a.id })
  }

  const num = (rot: string, v: number, f: (n: number) => void, passo = 5, min = 5) => (
    <label className="ed-num"><span>{rot}</span><input type="number" inputMode="numeric" step={passo} min={min} value={v} onChange={e => { const n = Number(e.target.value); if (n >= min) f(n) }} /></label>)
  const cor = (rot: string, v: string, f: (c: string) => void) => <label className="ed-cor"><span>{rot}</span><input type="color" value={v} onChange={e => f(e.target.value)} /></label>

  return (
    <div className="ed-planta" role="dialog" aria-label="Editar planta">
      <header className="ed-topo">
        <button className="btn-ic" onClick={sair} aria-label="Fechar"><X size={20} /></button>
        <div><b className="titulo">Editar planta</b><small>{area(p)} m² · arraste para mover · alça no canto estica o cômodo</small></div>
        <div className="ed-acoes">
          <div className="segmentos pc-modo"><button aria-pressed={vista === '2d'} onClick={() => setVista('2d')}><Square size={15} />2D</button><button aria-pressed={vista === '3d'} onClick={() => setVista('3d')}><Box size={15} />3D</button></div>
          <button className="botao secundario" onClick={desfazer} disabled={!hist.current.length}><Undo2 size={16} />Desfazer</button>
          <button className="botao" onClick={salvar} disabled={ocupado || !mudou}>{ocupado ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </header>

      <div className="ed-corpo">
        <div className="ed-tela">
          {vista === '2d' ? <Planta2D planta={p} sel={sel} tocar={a => setSel(a && a.tipo !== 'pin' ? a as AlvoEd : null)} mudar={mudar} />
            : <Planta3D planta={p} chao={{}} pins={[]} sel={sel?.tipo === 'abertura' ? null : sel as Alvo | null} tocar={a => setSel(a && a.tipo !== 'pin' ? a as AlvoEd : null)} altura="100%" />}
        </div>

        <aside className="ed-lado">
          <div className="ed-add">
            <button onClick={() => setPainel(painel === 'catalogo' ? null : 'catalogo')} aria-pressed={painel === 'catalogo'}><Plus size={15} />Móvel</button>
            <button onClick={() => setPainel(painel === 'desejo' ? null : 'desejo')} aria-pressed={painel === 'desejo'}><Gift size={15} />Da Wishlist</button>
            <button onClick={addSala}><Square size={15} />Cômodo</button>
            {(Object.keys(TIPOS_AB) as Abertura['tipo'][]).map(t => <button key={t} onClick={() => addAbertura(t)}><DoorOpen size={15} />{TIPOS_AB[t]}</button>)}
          </div>

          {painel === 'catalogo' && <div className="ed-catalogo">
            {Object.entries(CATALOGO).map(([tipo, c]) => <button key={tipo} onClick={() => { const { x, y } = centro(); addMovel(novoMovel(tipo, x, y)) }}>
              <i style={{ background: c.cor }} />{c.nome}<small>{cm(c.w)}×{cm(c.d)}</small></button>)}
          </div>}
          {painel === 'desejo' && <NovoDesejo desejos={desejos} criar={(d, w, dd, h) => { const { x, y } = centro(); addMovel(novoMovel('outro', x, y, { nome: d.nome, w, d: dd, h, cor: '#8f6fd6', desejo_id: d.id })) }} />}

          {!sel && !painel && <p className="dica ed-dica">Toque num cômodo, móvel, porta ou janela para mudar. No PC: <kbd>R</kbd> gira, <kbd>Del</kbd> apaga, <kbd>Ctrl Z</kbd> desfaz.</p>}

          {sala && <div className="ed-props">
            <input className="ed-nome" value={sala.nome} onChange={e => setSala({ nome: e.target.value })} aria-label="Nome do cômodo" />
            <div className="ed-linha">{num('Largura (cm)', cm(sala.w), n => setSala({ w: n / 100 }), 5, 50)}{num('Fundo (cm)', cm(sala.h), n => setSala({ h: n / 100 }), 5, 50)}</div>
            <div className="ed-linha">{cor('Parede', sala.parede, c => setSala({ parede: c }))}{cor('Piso', sala.piso, c => setSala({ piso: c }))}</div>
            <label className="ed-check"><input type="checkbox" checked={!!sala.externo} onChange={e => setSala({ externo: e.target.checked || undefined })} />Área externa (mureta baixa)</label>
            <small className="dica">{r2(sala.w * sala.h)} m²</small>
            <button className="botao secundario ed-apagar" onClick={apagar}><Trash2 size={16} />Apagar cômodo</button>
          </div>}

          {movel && <div className="ed-props">
            <input className="ed-nome" value={movel.nome} onChange={e => setMovel({ nome: e.target.value })} aria-label="Nome do móvel" />
            {movel.desejo_id && <p className="ed-desejo"><Gift size={14} />Da Wishlist: aparece roxo até você comprar.</p>}
            <div className="ed-linha">{num('Largura', cm(movel.w), n => setMovel({ w: n / 100 }))}{num('Fundo', cm(movel.d), n => setMovel({ d: n / 100 }))}{num('Altura', cm(movel.h), n => setMovel({ h: n / 100 }), 5, 1)}</div>
            <div className="ed-linha">
              {cor('Cor', movel.cor, c => setMovel({ cor: c }))}
              {num('Do chão (cm)', cm(movel.z ?? 0), n => setMovel({ z: n / 100 }), 5, 0)}
            </div>
            <label className="ed-sel"><span>Ao tocar, abre</span><select value={movel.abre ?? ''} onChange={e => setMovel({ abre: (e.target.value || null) as Modulo | null })}>
              <option value="">Nada</option>{(Object.keys(MODULOS) as Modulo[]).map(m => <option key={m} value={m}>{MODULOS[m][0]}</option>)}</select></label>
            <div className="ed-botoes">
              <button onClick={girar}><RotateCw size={15} />Girar</button>
              <button onClick={duplicar}><Copy size={15} />Duplicar</button>
              <button onClick={apagar} className="perigo"><Trash2 size={15} />Apagar</button>
            </div>
          </div>}

          {ab && <div className="ed-props">
            <div className="segmentos pc-modo">{(Object.keys(TIPOS_AB) as Abertura['tipo'][]).map(t => <button key={t} aria-pressed={ab.tipo === t} onClick={() => setAb({ tipo: t })}>{TIPOS_AB[t]}</button>)}</div>
            <div className="ed-linha">{num('Largura (cm)', cm(ab.w), n => setAb({ w: n / 100 }), 5, 30)}</div>
            <small className="dica">Arraste até a parede. Girar troca entre parede de cima/baixo e de lado.</small>
            <div className="ed-botoes">
              <button onClick={girar}><RotateCw size={15} />Girar</button>
              <button onClick={apagar} className="perigo"><Trash2 size={15} />Apagar</button>
            </div>
          </div>}
        </aside>
      </div>
    </div>
  )
}

function NovoDesejo({ desejos, criar }: { desejos: { id: string; nome: string }[]; criar: (desejo: { id: string; nome: string }, w: number, fundo: number, h: number) => void }) {
  const [id, setId] = useState(desejos[0]?.id ?? '')
  const [m, setM] = useState({ w: 80, d: 50, h: 80 })
  if (!desejos.length) return <p className="dica ed-dica">A Wishlist está vazia. Adicione lá o móvel que quer e volte para ver se cabe.</p>
  const campo = (k: 'w' | 'd' | 'h', rot: string) => <label className="ed-num"><span>{rot}</span><input type="number" inputMode="numeric" min={1} value={m[k]} onChange={e => setM(x => ({ ...x, [k]: Number(e.target.value) }))} /></label>
  const d = desejos.find(x => x.id === id)
  return (
    <div className="ed-props">
      <label className="ed-sel"><span>Item da Wishlist</span><select value={id} onChange={e => setId(e.target.value)}>{desejos.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
      <div className="ed-linha">{campo('w', 'Largura (cm)')}{campo('d', 'Fundo (cm)')}{campo('h', 'Altura (cm)')}</div>
      <button className="botao" disabled={!d || !(m.w > 0 && m.d > 0 && m.h > 0)} onClick={() => d && criar(d, m.w / 100, m.d / 100, m.h / 100)}><Plus size={16} />Pôr na planta</button>
    </div>
  )
}
