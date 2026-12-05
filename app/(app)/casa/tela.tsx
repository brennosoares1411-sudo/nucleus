'use client'
// Casa (direção A · Traço): planta de arquiteto com o cômodo acendendo + lista; editor de cômodos; mercado (abre sem internet); estoque.
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Archive, Bath, BedDouble, Check, CloudCheck, CookingPot, Copy, DoorOpen, Footprints, Minus, Monitor, Pencil, PencilRuler, Plus,
  Refrigerator, ShoppingBasket, Sofa, Sun, Trash2, WashingMachine, WifiOff, X, type LucideIcon,
} from 'lucide-react'
import { diasEntre, frescor, lugarSugerido, validadeSugerida, type Lugar } from '@/lib/casa'
import { fmtQtd } from '@/lib/receitas'
import { useItens } from '../itens'
import { DialogoMercado, DialogoPendencia, STATUS, type Comodo, type Pendencia } from './dialogos'
import {
  apagarEstoque, apagarItemMercado, apagarRotina, editarItemMercado, estadoEstoque, guardarCompras, rotinaFeita, salvarCorredores,
  salvarEstoque, salvarPlanta, salvarRotina, statusPendencia, type DadosComodo, type Guardar,
} from './acoes'

export type Rotina = { id: string; nome: string; comodo_id: string | null; cada: number; ultima: string | null }
export type ItemMercado = { id: string; nome: string; quantidade: string | null; corredor: string; feito: boolean; estoque_id: string | null; origem: string | null }
export type ItemEstoque = { id: string; nome: string; quantidade: number; unidade: string; lugar: Lugar; validade: string | null; estado: 'ok' | 'acabando' | 'acabou'; lote: boolean }
type Aba = 'casa' | 'mercado' | 'estoque'
export type Dados = {
  hoje: string; gerado: number; abaInicial: Aba; pendenciaAberta: string | null
  comodos: Comodo[]; rotinas: Rotina[]; feitas: { rotina_id: string; feita_em: string }[]; pendencias: Pendencia[]
  mercado: ItemMercado[]; estoque: ItemEstoque[]; corredores: string[]
}

export const ICONES: Record<string, LucideIcon> = { sofa: Sofa, 'cooking-pot': CookingPot, 'bed-double': BedDouble, bath: Bath, 'washing-machine': WashingMachine,
  sun: Sun, footprints: Footprints, monitor: Monitor, 'door-open': DoorOpen }
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const quando = (n: number) => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : n < 0 ? `há ${-n} dias` : `em ${n} dias`
const LUGARES: Record<Lugar, string> = { geladeira: 'Geladeira', congelador: 'Congelador', armario: 'Armário' }

export function TelaCasa(p: Dados) {
  const { avisar } = useItens()
  const [aba, setAba] = useState<Aba>(p.abaInicial)
  const [editando, setEditando] = useState(false)
  const dlg = useRef<HTMLDialogElement>(null)
  const [conteudo, setConteudo] = useState<React.ReactNode>(null)
  const abrir = useCallback((n: React.ReactNode) => { setConteudo(n); requestAnimationFrame(() => dlg.current?.showModal()) }, [])
  const fechar = () => dlg.current?.close()

  // A aba vive no endereço sem ir ao servidor: a página em cache abre direto no mercado sem internet.
  useEffect(() => { const a = new URLSearchParams(location.search).get('aba'); if (a === 'mercado' || a === 'estoque') setAba(a) }, [])
  // Guarda a página no aparelho para a lista de mercado abrir sem internet (mesmo quem chega pelo menu, sem recarregar). No máximo 1x por hora.
  useEffect(() => {
    if (!('caches' in window) || !navigator.onLine || Date.now() - Number(localStorage.getItem('nucleus-casa-guardada') ?? 0) < 3600_000) return
    caches.open('nucleus-v1').then(c => c.add('/casa')).then(() => localStorage.setItem('nucleus-casa-guardada', String(Date.now()))).catch(() => null)
  }, [])
  const trocar = (a: Aba) => { setAba(a); setEditando(false); history.replaceState(null, '', a === 'casa' ? '/casa' : `/casa?aba=${a}`) }
  useEffect(() => {
    const pend = p.pendencias.find(x => x.id === p.pendenciaAberta)
    if (pend) abrir(<DialogoPendencia inicial={pend} comodos={p.comodos} avisar={avisar} fechar={fechar} />)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const naLista = p.mercado.filter(m => !m.feito).length
  const ctx = { ...p, avisar, abrir, fechar }
  if (editando) return <main className="casa"><Editor comodos={p.comodos} avisar={avisar} sair={() => setEditando(false)} /></main>

  return (
    <main className="casa">
      <header className="cab-fin">
        <div><p className="data">{aba === 'casa' ? 'Planta, rotinas e pendências' : aba === 'mercado' ? 'Lista única, por corredor' : 'Armário e geladeira'}</p>
          <h1 className="pagina titulo">Casa<span className="ponto-casa">.</span></h1></div>
        <div className="cab-acoes">
          {aba === 'casa' && <button className="btn-ic" onClick={() => setEditando(true)} aria-label="Editar a planta" title="Editar a planta"><PencilRuler size={20} /></button>}
          <button className="btn-hoje" onClick={() => aba === 'casa' ? abrir(<DialogoPendencia comodos={p.comodos} avisar={avisar} fechar={fechar} />)
            : aba === 'mercado' ? abrir(<DialogoMercado avisar={avisar} fechar={fechar} />) : abrir(<DialogoEstoque hoje={p.hoje} avisar={avisar} fechar={fechar} />)}>
            <Plus size={18} strokeWidth={3} />{aba === 'casa' ? 'Pendência' : 'Adicionar'}</button>
        </div>
        <nav className="abas abas-casa" aria-label="Seções">
          {(['casa', 'mercado', 'estoque'] as const).map(a => <button key={a} aria-pressed={aba === a} onClick={() => trocar(a)}>
            {{ casa: 'Casa', mercado: 'Mercado', estoque: 'Estoque' }[a]}{a === 'mercado' && naLista > 0 && <span className="badge">{naLista}</span>}</button>)}
        </nav>
      </header>

      {aba === 'casa' && <PlantaELista {...ctx} editar={() => setEditando(true)} />}
      {aba === 'mercado' && <Mercado {...ctx} />}
      {aba === 'estoque' && <Estoque {...ctx} />}

      <dialog className="criar item-dlg" ref={dlg} onClose={() => setConteudo(null)} onClick={e => e.target === dlg.current && fechar()}>{conteudo}</dialog>
    </main>
  )
}
type Ctx = Dados & { avisar: (t: string) => void; abrir: (n: React.ReactNode) => void; fechar: () => void }

// ---------- Planta ----------
function estadoComodo(id: string, rotinas: Rotina[], pendencias: Pendencia[], hoje: string, comodos: Comodo[]) {
  // Cômodo em L: dois retângulos com o mesmo nome contam juntos.
  const nome = comodos.find(c => c.id === id)?.nome
  const ids = new Set(comodos.filter(c => c.nome === nome).map(c => c.id))
  const fr = rotinas.filter(r => r.comodo_id && ids.has(r.comodo_id)).map(r => frescor(r.cada, r.ultima, hoje))
  const atras = fr.filter(f => f.estado === 'atrasada').length
  const pend = pendencias.filter(x => x.comodo_id && ids.has(x.comodo_id) && x.status !== 'feito').length
  return { n: atras + pend, acende: atras + pend > 0, morno: fr.some(f => f.estado === 'quase'), ids }
}

function Planta({ comodos, rotinas, pendencias, hoje, sel, tocar }: { comodos: Comodo[]; rotinas: Rotina[]; pendencias: Pendencia[]; hoje: string; sel: string | null; tocar: (id: string) => void }) {
  const cols = Math.max(4, ...comodos.map(c => c.x + c.w)), rows = Math.max(3, ...comodos.map(c => c.y + c.h))
  const selNome = comodos.find(c => c.id === sel)?.nome
  return (
    <div className="planta" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, aspectRatio: `${cols} / ${rows}` }}>
      {comodos.map(c => {
        const s = estadoComodo(c.id, rotinas, pendencias, hoje, comodos), I = ICONES[c.icone] ?? DoorOpen
        return <button key={c.id} className={`comodo${s.acende ? ' acende' : s.morno ? ' morno' : ''}${selNome === c.nome ? ' sel' : ''}`} onClick={() => tocar(c.id)}
          style={{ gridColumn: `${c.x + 1} / span ${c.w}`, gridRow: `${c.y + 1} / span ${c.h}` }}>
          <span className="c-nome"><I size={14} />{c.nome}</span>{s.n > 0 && <span className="c-n">{s.n}</span>}</button>
      })}
    </div>
  )
}

function PlantaELista(p: Ctx & { editar: () => void }) {
  const [sel, setSel] = useState<string | null>(null)
  const { hoje, comodos, rotinas, pendencias, avisar, abrir, fechar } = p
  const ids = sel ? estadoComodo(sel, rotinas, pendencias, hoje, comodos).ids : null
  const doComodo = (x: { comodo_id: string | null }) => !ids || (x.comodo_id != null && ids.has(x.comodo_id))
  const rot = rotinas.filter(doComodo).map(r => ({ r, f: frescor(r.cada, r.ultima, hoje) })).sort((a, b) => a.f.resta - b.f.resta)
  const abertas = pendencias.filter(x => x.status !== 'feito' && doComodo(x)), feitas = pendencias.filter(x => x.status === 'feito' && doComodo(x))
  const [, iniciar] = useTransition()
  const feita = (r: Rotina) => iniciar(async () => { const x = await rotinaFeita(r.id); avisar(x.erro ?? `${r.nome}: feita. Próxima em ${r.cada} dias`) })
  const abrirRotina = (r?: Rotina) => abrir(<DialogoRotina rotina={r} {...p} comodoInicial={sel} />)
  const abrirPend = (x?: Pendencia) => abrir(<DialogoPendencia inicial={x} comodos={comodos} avisar={avisar} fechar={fechar} comodoInicial={sel} />)
  const nomeComodo = (id: string | null) => comodos.find(c => c.id === id)?.nome ?? 'Casa toda'

  return (
    <div className="casa-a">
      <div className="papel">
        {comodos.length ? <>
          <Planta comodos={comodos} rotinas={rotinas} pendencias={pendencias} hoje={hoje} sel={sel} tocar={id => setSel(s => s && comodos.find(c => c.id === s)?.nome === comodos.find(c => c.id === id)?.nome ? null : id)} />
          <div className="legenda"><span><i />em dia</span><span><i className="l2" />vence logo</span><span><i className="l3" />atrasada ou pendência</span></div>
        </> : <div className="planta-vazia"><PencilRuler size={36} /><b>Desenhe a planta da casa</b><span className="dica">Cômodos são retângulos numa grade de 50 cm. Melhor fazer no computador.</span>
            <button className="botao" onClick={p.editar}>Desenhar</button></div>}
      </div>
      <div className="lista-a">
        {sel && <h2 className="titulo comodo-tit">{nomeComodo(sel)}<button className="btn-ic" onClick={() => setSel(null)} aria-label="Ver a casa toda"><X size={18} /></button></h2>}
        <section>
          <h3>Rotinas<span>{rot.filter(x => x.f.estado === 'atrasada').length} atrasadas</span></h3>
          {rot.map(({ r, f }) => (
            <div key={r.id} className={`linha-a ${f.estado}`}>
              <button className="corpo-l" onClick={() => abrirRotina(r)}>
                <b>{r.nome}</b><small>{nomeComodo(r.comodo_id)} · {f.texto}</small>
                <span className={`frescor ${f.estado}`}><i style={{ width: `${f.cheio * 100}%` }} /></span></button>
              <button className="feita-btn" onClick={() => feita(r)}><Check size={15} />Feita</button>
            </div>))}
          {!rot.length && <p className="dica">Nenhuma rotina {sel ? 'neste cômodo' : 'ainda'}.</p>}
          <button className="add-l" onClick={() => abrirRotina()}><Plus size={16} />Nova rotina</button>
        </section>
        <section>
          <h3>Pendências<span>{abertas.length}</span></h3>
          {abertas.map(x => (
            <button key={x.id} className={`linha-a pend ${x.status}`} onClick={() => abrirPend(x)}>
              <span className="corpo-l"><b>{x.nome}</b><small>{[nomeComodo(x.comodo_id), x.quem, x.obs, x.prazo && `até ${dm(x.prazo)}`].filter(Boolean).join(' · ')}</small></span>
              <span className={`etq ${x.status}`}>{STATUS[x.status]}</span></button>))}
          {!abertas.length && <p className="dica">Nada pendente{sel ? ' aqui' : ''}.</p>}
          <button className="add-l" onClick={() => abrirPend()}><Plus size={16} />Nova pendência</button>
          {feitas.length > 0 && <details className="feitas"><summary>Feitas nos últimos 30 dias ({feitas.length})</summary>
            {feitas.map(x => <div key={x.id} className="linha-a pend feito"><span className="corpo-l"><b>{x.nome}</b><small>{nomeComodo(x.comodo_id)}{x.feito_em ? ` · ${dm(x.feito_em)}` : ''}</small></span>
              <button className="feita-btn" onClick={() => iniciar(async () => { const r = await statusPendencia(x.id, 'afazer'); if (r.erro) avisar(r.erro) })}>Reabrir</button></div>)}</details>}
        </section>
      </div>
    </div>
  )
}

function DialogoRotina({ rotina, comodos, feitas, hoje, avisar, fechar, comodoInicial }: Ctx & { rotina?: Rotina; comodoInicial: string | null }) {
  const [nome, setNome] = useState(rotina?.nome ?? ''), [cada, setCada] = useState(String(rotina?.cada ?? 7)), [comodo, setComodo] = useState(rotina?.comodo_id ?? comodoInicial ?? '')
  const [outroDia, setOutroDia] = useState('')
  const [ocupado, iniciar] = useTransition()
  const f = rotina ? frescor(rotina.cada, rotina.ultima, hoje) : null
  const rodar = (acao: () => Promise<{ erro?: string }>, msg: string) => iniciar(async () => { const r = await acao(); if (r.erro) return avisar(r.erro); avisar(msg); fechar() })
  const hist = rotina ? feitas.filter(x => x.rotina_id === rotina.id).slice(0, 8) : []
  return (
    <form className="item-form" style={{ '--cor': 'var(--casa)' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); rodar(() => salvarRotina({ id: rotina?.id, nome, cada: Number(cada), comodo_id: comodo || null }), 'Rotina salva') }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Rotina{f && <span className={`etq ${f.estado}`}>{f.texto}</span>}</span>
        <button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <input className="nl-grande" autoFocus={!rotina} placeholder="Ex.: lavar roupa" value={nome} onChange={e => setNome(e.target.value)} aria-label="Nome" />
      {f && <span className={`frescor grande-f ${f.estado}`}><i style={{ width: `${f.cheio * 100}%` }} /></span>}
      <div className="campos">
        <label className="campo"><span className="rot">A cada</span><span className="val"><input type="number" min={1} max={730} value={cada} onChange={e => setCada(e.target.value)} style={{ width: 80 }} /> dias, contando da última vez</span></label>
        <label className="campo"><span className="rot">Cômodo</span><span className="val"><select value={comodo} onChange={e => setComodo(e.target.value)}>
          <option value="">Casa toda</option>{[...new Map(comodos.map(c => [c.nome, c])).values()].map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></span></label>
        {rotina && <div className="campo"><span className="rot">Última vez</span><span className="val">{rotina.ultima ? `${dm(rotina.ultima)} (${quando(diasEntre(hoje, rotina.ultima))})` : 'nunca'}</span></div>}
      </div>
      {hist.length > 0 && <div className="hist"><span className="dica">Histórico</span>{hist.map((h, i) => <span key={i} className="pt-h">{dm(h.feita_em)}</span>)}</div>}
      {rotina && <div className="outro-dia"><span className="dica">Fiz em outro dia:</span><input type="date" max={hoje} value={outroDia} onChange={e => setOutroDia(e.target.value)} />
        <button type="button" className="botao secundario" disabled={!outroDia || ocupado} onClick={() => rodar(() => rotinaFeita(rotina.id, outroDia), `${rotina.nome}: feita em ${dm(outroDia)}`)}>Marcar</button></div>}
      <div className="dlg-rodape">
        {rotina && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarRotina(rotina.id), 'Rotina apagada')}><Trash2 size={17} />Apagar</button>}
        {rotina && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => rotinaFeita(rotina.id), `${rotina.nome}: feita hoje`)}><Check size={17} />Feita hoje</button>}
        <button className="botao" disabled={ocupado}>{rotina ? 'Salvar' : 'Criar'}</button>
      </div>
    </form>
  )
}

// ---------- Editor de cômodos ----------
const COLS = 24, ROWS = 18 // 12 × 9 metros
const ICONES_LISTA = Object.keys(ICONES)
type ComodoEd = DadosComodo & { chave: string }

function Editor({ comodos, avisar, sair }: { comodos: Comodo[]; avisar: (t: string) => void; sair: () => void }) {
  const [lista, setLista] = useState<ComodoEd[]>(() => comodos.map(c => ({ ...c, chave: c.id })))
  const [sel, setSel] = useState<string | null>(lista[0]?.chave ?? null)
  const grade = useRef<HTMLDivElement>(null)
  const [ocupado, iniciar] = useTransition()
  const c = lista.find(x => x.chave === sel)
  const mudar = (chave: string, m: Partial<ComodoEd>) => setLista(l => l.map(x => x.chave === chave ? { ...x, ...m } : x))
  const novo = (base?: ComodoEd) => {
    const n: ComodoEd = base ? { ...base, id: undefined, chave: crypto.randomUUID(), x: Math.min(COLS - base.w, base.x + base.w) } : { chave: crypto.randomUUID(), nome: 'Cômodo', x: 0, y: 0, w: 6, h: 5, icone: 'door-open' }
    setLista(l => [...l, n]); setSel(n.chave)
  }
  // Arrastar move; puxar a alça muda o tamanho. Tudo encaixa na grade.
  const arrastar = (e: React.PointerEvent, item: ComodoEd, redimensionar: boolean) => {
    e.preventDefault(); e.stopPropagation(); setSel(item.chave)
    const cel = grade.current!.getBoundingClientRect().width / COLS, x0 = e.clientX, y0 = e.clientY, ini = { ...item }
    const mover = (ev: PointerEvent) => {
      const dx = Math.round((ev.clientX - x0) / cel), dy = Math.round((ev.clientY - y0) / cel)
      mudar(item.chave, redimensionar
        ? { w: Math.max(1, Math.min(COLS - ini.x, ini.w + dx)), h: Math.max(1, Math.min(ROWS - ini.y, ini.h + dy)) }
        : { x: Math.max(0, Math.min(COLS - ini.w, ini.x + dx)), y: Math.max(0, Math.min(ROWS - ini.h, ini.y + dy)) })
    }
    addEventListener('pointermove', mover)
    addEventListener('pointerup', () => removeEventListener('pointermove', mover), { once: true })
  }
  const salvar = () => iniciar(async () => {
    const r = await salvarPlanta(lista.map(({ chave: _, ...x }) => x))
    if (r.erro) return avisar(r.erro)
    avisar('Planta salva'); sair()
  })
  const I = (n: string) => ICONES[n] ?? DoorOpen

  return (
    <div className="editor">
      <header className="ed-topo">
        <div><h1 className="titulo ed-tit">Editar planta</h1><p className="dica">Arraste para mover; puxe o canto âmbar para o tamanho. Cada quadrado tem 50 cm. Cômodo em L: duplique e encoste, com o mesmo nome.</p></div>
        <div className="cab-acoes"><button className="botao secundario" onClick={() => novo()}><Plus size={17} />Cômodo</button>
          <button className="botao secundario" onClick={sair}>Cancelar</button><button className="botao" disabled={ocupado} onClick={salvar}>{ocupado ? 'Salvando…' : 'Salvar planta'}</button></div>
      </header>
      <div className="ed-corpo">
        <div className="ed-grade"><div className="planta edit" ref={grade} style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)`, aspectRatio: `${COLS} / ${ROWS}`, backgroundSize: `calc(100% / ${COLS}) calc(100% / ${ROWS})` }}
          onPointerDown={() => setSel(null)}>
          {lista.map(x => { const Ic = I(x.icone); return (
            <div key={x.chave} className={`comodo${sel === x.chave ? ' sel' : ''}`} style={{ gridColumn: `${x.x + 1} / span ${x.w}`, gridRow: `${x.y + 1} / span ${x.h}` }}
              onPointerDown={e => arrastar(e, x, false)}>
              <span className="c-nome"><Ic size={14} />{x.nome}</span><span className="c-med">{x.w / 2} × {x.h / 2} m</span>
              <span className="alca" onPointerDown={e => arrastar(e, x, true)} /></div>) })}
        </div></div>
        <aside className="ed-lado caixa-c">
          {c ? <>
            <label className="ed-campo">Nome<input value={c.nome} onChange={e => mudar(c.chave, { nome: e.target.value })} /></label>
            <div className="ed-med"><span>Largura <b>{c.w / 2} m</b></span><span>Fundo <b>{c.h / 2} m</b></span></div>
            <span className="ed-campo">Ícone</span>
            <div className="ed-icones">{ICONES_LISTA.map(n => { const Ic = I(n); return <button key={n} aria-pressed={c.icone === n} onClick={() => mudar(c.chave, { icone: n })} aria-label={n}><Ic size={18} /></button> })}</div>
            <button className="botao secundario" onClick={() => novo(c)}><Copy size={17} />Duplicar (para fazer L)</button>
            <button className="botao secundario" onClick={() => { setLista(l => l.filter(x => x.chave !== c.chave)); setSel(null) }}><Trash2 size={17} />Apagar</button>
            <p className="dica">Rotinas e pendências de um cômodo apagado ficam como "Casa toda".</p>
          </> : <p className="dica">Toque num cômodo para mudar nome e ícone, ou crie um novo.</p>}
        </aside>
      </div>
    </div>
  )
}

// ---------- Mercado (abre e marca sem internet) ----------
const SNAP = 'nucleus-mercado', FILA = 'nucleus-mercado-fila'
type Op = { id: string; feito: boolean }
const ler = <T,>(k: string, padrao: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T } catch { return padrao } }

function Mercado(p: Ctx) {
  const router = useRouter()
  const [itens, setItens] = useState(p.mercado)
  const [online, setOnline] = useState(true)
  const [fila, setFila] = useState(0)

  const enviar = useCallback(async () => {
    const ops = ler<Op[]>(FILA, [])
    if (!ops.length || !navigator.onLine) return setFila(ops.length)
    try {
      const r = await fetch('/api/mercado', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }) })
      if (!r.ok || r.redirected) throw new Error() // sessão vencida: o proxy manda para /entrar; a fila fica
      const resto = ler<Op[]>(FILA, []).slice(ops.length) // o que foi marcado enquanto enviava fica para a próxima
      localStorage.setItem(FILA, JSON.stringify(resto)); setFila(resto.length)
      if (!resto.length) router.refresh()
    } catch { setFila(ler<Op[]>(FILA, []).length) }
  }, [router])

  // Dados: os do servidor, a não ser que a cópia do aparelho seja mais nova (página antiga em cache, sem internet). A fila por cima.
  useEffect(() => {
    const snap = ler<{ gerado: number; itens: ItemMercado[] } | null>(SNAP, null)
    const base = snap && snap.gerado > p.gerado ? snap.itens : p.mercado
    if (base === p.mercado) localStorage.setItem(SNAP, JSON.stringify({ gerado: p.gerado, itens: p.mercado }))
    const ops = ler<Op[]>(FILA, [])
    setItens(base.map(i => { const o = ops.findLast(x => x.id === i.id); return o ? { ...i, feito: o.feito } : i }))
    setFila(ops.length)
  }, [p.mercado, p.gerado])
  useEffect(() => {
    const on = () => { setOnline(true); enviar() }, off = () => setOnline(false)
    setOnline(navigator.onLine); enviar()
    addEventListener('online', on); addEventListener('offline', off)
    return () => { removeEventListener('online', on); removeEventListener('offline', off) }
  }, [enviar])

  const marcar = (i: ItemMercado) => {
    const novos = itens.map(x => x.id === i.id ? { ...x, feito: !x.feito } : x)
    setItens(novos)
    localStorage.setItem(SNAP, JSON.stringify({ gerado: Date.now(), itens: novos }))
    const ops = [...ler<Op[]>(FILA, []), { id: i.id, feito: !i.feito }]
    localStorage.setItem(FILA, JSON.stringify(ops)); setFila(ops.length)
    enviar()
  }
  const corredores = [...p.corredores, ...new Set(itens.map(i => i.corredor).filter(c => !p.corredores.includes(c)))]
  const noCarrinho = itens.filter(i => i.feito)

  return (
    <>
      <div className={`offline-bar${online ? '' : ' off'}`}>
        {online ? <CloudCheck size={18} /> : <WifiOff size={18} />}
        <span>{online ? (fila ? `Enviando ${fila} marcações…` : 'Guardada no aparelho: abre e marca sem internet') : `Sem internet · funciona igual${fila ? ` · ${fila} marcações esperando` : ''}`}</span>
        <button onClick={() => p.abrir(<DialogoCorredores corredores={p.corredores} avisar={p.avisar} fechar={p.fechar} />)}>Corredores</button>
      </div>
      {itens.length === 0 && <p className="livre">Lista vazia. Toque em Adicionar, ou marque algo como &quot;acabando&quot; no Estoque.</p>}
      <div className="mercado-a">
        {corredores.filter(c => itens.some(i => i.corredor === c)).map(c => (
          <section key={c} className="corr"><h3>{c}</h3>
            {itens.filter(i => i.corredor === c).map(i => (
              <div key={i.id} className={`mk${i.feito ? ' feito' : ''}`}>
                <button className="mk-marca" onClick={() => marcar(i)} aria-pressed={i.feito}>
                  <span className="bx">{i.feito && <Check size={14} strokeWidth={3} />}</span>
                  <span><b>{i.nome}</b>{i.origem && <small>{i.origem}</small>}</span>
                  <span className="dica">{i.quantidade}</span></button>
                <button className="mk-ed" disabled={!online} onClick={() => p.abrir(<DialogoItem item={i} corredores={corredores} avisar={p.avisar} fechar={p.fechar} />)} aria-label={`Editar ${i.nome}`}><Pencil size={14} /></button>
              </div>))}
          </section>))}
      </div>
      {noCarrinho.length > 0 && <div className="carrinho"><ShoppingBasket size={20} />{noCarrinho.length} no carrinho
        <button className="botao" disabled={!online} onClick={() => p.abrir(<DialogoGuardar itens={noCarrinho} hoje={p.hoje} avisar={p.avisar} fechar={p.fechar} />)}>Guardar no estoque</button></div>}
    </>
  )
}

function DialogoItem({ item, corredores, avisar, fechar }: { item: ItemMercado; corredores: string[]; avisar: (t: string) => void; fechar: () => void }) {
  const [nome, setNome] = useState(item.nome), [qtd, setQtd] = useState(item.quantidade ?? ''), [corredor, setCorredor] = useState(item.corredor)
  const [ocupado, iniciar] = useTransition()
  const rodar = (f: () => Promise<{ erro?: string }>, msg: string) => iniciar(async () => { const r = await f(); if (r.erro) return avisar(r.erro); avisar(msg); fechar() })
  return (
    <form className="item-form" onSubmit={e => { e.preventDefault(); rodar(() => editarItemMercado(item.id, { nome, quantidade: qtd, corredor }), corredor !== item.corredor ? `Anotado: ${nome} fica em ${corredor}` : 'Item salvo') }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Item do mercado</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <div className="campos">
        <label className="campo"><span className="rot">Item</span><span className="val"><input value={nome} onChange={e => setNome(e.target.value)} /></span></label>
        <label className="campo"><span className="rot">Quantidade</span><span className="val"><input value={qtd} onChange={e => setQtd(e.target.value)} placeholder="Ex.: 2 L" /></span></label>
        <label className="campo"><span className="rot">Corredor</span><span className="val"><select value={corredor} onChange={e => setCorredor(e.target.value)}>{corredores.map(c => <option key={c}>{c}</option>)}</select></span></label>
      </div>
      <div className="dlg-rodape">
        <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarItemMercado(item.id), 'Item tirado da lista')}><Trash2 size={17} />Tirar da lista</button>
        <button className="botao" disabled={ocupado}>Salvar</button></div>
    </form>
  )
}

function DialogoCorredores({ corredores, avisar, fechar }: { corredores: string[]; avisar: (t: string) => void; fechar: () => void }) {
  const [texto, setTexto] = useState(corredores.join('\n'))
  const [ocupado, iniciar] = useTransition()
  return (
    <form className="item-form" onSubmit={e => { e.preventDefault(); iniciar(async () => { const r = await salvarCorredores(texto.split('\n')); if (r.erro) return avisar(r.erro); avisar('Corredores salvos'); fechar() }) }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Corredores, na ordem do seu mercado</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <textarea className="area-texto" rows={11} value={texto} onChange={e => setTexto(e.target.value)} />
      <p className="dica">Um por linha. A lista segue esta ordem.</p>
      <div className="dlg-rodape"><button className="botao" disabled={ocupado}>Salvar</button></div>
    </form>
  )
}

/** "2 L" → 2 e "l"; "1 maço" → 1 e "maço"; vazio → 1 un. */
function lerQtd(t: string | null): [number, string] {
  const m = (t ?? '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/)
  return m ? [Number(m[1].replace(',', '.')), (m[2] || 'un').toLowerCase()] : [1, 'un']
}

function DialogoGuardar({ itens, hoje, avisar, fechar }: { itens: ItemMercado[]; hoje: string; avisar: (t: string) => void; fechar: () => void }) {
  const [linhas, setLinhas] = useState<Guardar[]>(() => itens.map(i => {
    const [quantidade, unidade] = lerQtd(i.quantidade), fora = i.corredor === 'Limpeza' || i.corredor === 'Higiene'
    const lugar: Lugar | 'fora' = fora ? 'fora' : lugarSugerido(i.nome)
    return { id: i.id, nome: i.nome, quantidade, unidade, lugar, validade: lugar === 'fora' ? null : validadeSugerida(i.nome, lugar, hoje) }
  }))
  const [ocupado, iniciar] = useTransition()
  const mudar = (k: number, m: Partial<Guardar>) => setLinhas(l => l.map((x, i) => i !== k ? x : { ...x, ...m,
    ...(m.lugar ? { validade: m.lugar === 'fora' ? null : validadeSugerida(x.nome, m.lugar, hoje) } : {}) }))
  return (
    <form className="item-form" onSubmit={e => { e.preventDefault(); iniciar(async () => { const r = await guardarCompras(linhas); if (r.erro) return avisar(r.erro); avisar(`${linhas.filter(l => l.lugar !== 'fora').length} itens no estoque`); fechar() }) }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Guardar as compras</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <p className="dica">O que você marcou entra no estoque e sai da lista. A validade vem sugerida: confira na embalagem.</p>
      <div className="guardar">{linhas.map((l, k) => (
        <div key={l.id} className="g-item">
          <b>{l.nome}</b>
          <span className="g-qtd"><input type="number" min={0} step="any" value={l.quantidade} onChange={e => mudar(k, { quantidade: Number(e.target.value) })} aria-label="Quantidade" />
            <input value={l.unidade} onChange={e => mudar(k, { unidade: e.target.value })} aria-label="Unidade" /></span>
          <span className="segmentos mini">{(['geladeira', 'congelador', 'armario', 'fora'] as const).map(g => (
            <button type="button" key={g} aria-pressed={l.lugar === g} onClick={() => mudar(k, { lugar: g })}>{g === 'fora' ? 'Não guardar' : LUGARES[g]}</button>))}</span>
          {l.lugar !== 'fora' && <label className="val-in">Vence<input type="date" value={l.validade ?? ''} onChange={e => mudar(k, { validade: e.target.value || null })} /></label>}
        </div>))}</div>
      <div className="dlg-rodape"><button type="button" className="botao secundario" onClick={fechar}>Depois</button><button className="botao" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button></div>
    </form>
  )
}

// ---------- Estoque: armário e geladeira abertos ----------
function Estoque(p: Ctx) {
  const { estoque, hoje, avisar, abrir, fechar } = p
  const [sel, setSel] = useState<string | null>(null)
  const [, iniciar] = useTransition()
  const item = estoque.find(e => e.id === sel)
  const dias = (e: ItemEstoque) => e.validade ? diasEntre(hoje, e.validade) : 999
  const vencendo = estoque.filter(e => e.quantidade > 0 && dias(e) <= 3).sort((a, b) => dias(a) - dias(b))
  const pote = (e: ItemEstoque) => (
    <button key={e.id} className={`pote${e.quantidade > 0 && dias(e) <= 2 ? ' vence' : ''}${e.estado !== 'ok' ? ` ${e.estado}` : ''}${sel === e.id ? ' sel' : ''}`} onClick={() => setSel(sel === e.id ? null : e.id)}>
      {e.nome}<small>{fmtQtd(e.quantidade, e.unidade)}</small></button>)
  const de = (l: Lugar) => estoque.filter(e => e.lugar === l)
  const prateleiras = (lista: ItemEstoque[], n: number) => Array.from({ length: n }, (_, k) => lista.slice(Math.ceil(lista.length / n) * k, Math.ceil(lista.length / n) * (k + 1)))
  const rodar = (f: () => Promise<{ erro?: string }>, msg?: string) => iniciar(async () => { const r = await f(); if (r.erro) avisar(r.erro); else if (msg) avisar(msg) })
  const passo = (e: ItemEstoque) => /^(g|ml)$/.test(e.unidade) ? 100 : 1
  const mudarQtd = (e: ItemEstoque, d: number) => rodar(() => salvarEstoque({ ...e, quantidade: Math.max(0, e.quantidade + d) }))
  const novo = () => abrir(<DialogoEstoque hoje={hoje} avisar={avisar} fechar={fechar} />)

  return (
    <div className="estoque-a">
      <section className="movel"><h3><Refrigerator size={18} />Geladeira</h3><div className="caixa-m">
        <div className="prat cong"><span className="cap">Congelador</span>{de('congelador').map(pote)}</div>
        {prateleiras(de('geladeira'), 2).map((l, k) => <div key={k} className="prat">{l.map(pote)}</div>)}</div></section>
      <section className="movel"><h3><Archive size={18} />Armário</h3><div className="caixa-m armario"><span className="porta e" /><span className="porta d" />
        {prateleiras(de('armario'), 3).map((l, k) => <div key={k} className="prat">{l.map(pote)}</div>)}</div></section>
      <aside className="detalhe-a">
        {item ? <div className="caixa-c">
          <div className="rot-c"><span>{LUGARES[item.lugar]}</span><span>{item.validade ? `vence ${dm(item.validade)} (${quando(dias(item))})` : 'sem validade'}</span></div>
          <b className="nome-e">{item.nome}</b>
          <div className="qtd"><button onClick={() => mudarQtd(item, -passo(item))} aria-label="Menos"><Minus size={18} /></button><b>{fmtQtd(item.quantidade)}</b><span className="dica">{item.unidade}</span>
            <button onClick={() => mudarQtd(item, passo(item))} aria-label="Mais"><Plus size={18} /></button></div>
          <div className="acoes-e">
            <button aria-pressed={item.estado === 'acabando'} onClick={() => rodar(() => estadoEstoque(item.id, 'acabando'), `${item.nome} foi para a lista do mercado`)}>Acabando</button>
            <button aria-pressed={item.estado === 'acabou'} onClick={() => rodar(() => estadoEstoque(item.id, 'acabou'), `${item.nome} foi para a lista do mercado`)}>Acabou</button>
            {item.estado !== 'ok' && <button onClick={() => rodar(() => estadoEstoque(item.id, 'ok'))}>Tem</button>}
            <button onClick={() => abrir(<DialogoEstoque item={item} hoje={hoje} avisar={avisar} fechar={fechar} />)}><Pencil size={14} />Editar</button>
          </div>
          <p className="dica">Acabando ou acabou manda para a lista do mercado.</p>
        </div> : <div className="caixa-c"><p className="dica">Toque num item para mudar a quantidade ou avisar que está acabando.</p>
          <button className="botao" onClick={novo}><Plus size={17} />Item no estoque</button></div>}
        <div className="caixa-c"><div className="rot-c"><span>Vencendo</span><span>até 3 dias</span></div>
          {vencendo.length ? <div className="venc-l">{vencendo.map(e => <button key={e.id} onClick={() => setSel(e.id)}><span>{e.nome}</span><span className="dica">{quando(dias(e))}</span></button>)}</div>
            : <p className="dica">Nada vencendo.</p>}
          {vencendo.length > 0 && <Link className="botao secundario" href="/receitas?dapra=1">O que fazer com eles</Link>}</div>
      </aside>
    </div>
  )
}

function DialogoEstoque({ item, hoje, avisar, fechar }: { item?: ItemEstoque; hoje: string; avisar: (t: string) => void; fechar: () => void }) {
  const [f, setF] = useState({ nome: item?.nome ?? '', quantidade: String(item?.quantidade ?? 1), unidade: item?.unidade ?? 'un', lugar: item?.lugar ?? 'armario' as Lugar, validade: item?.validade ?? '' })
  const [tocouValidade, setTocou] = useState(Boolean(item))
  const [ocupado, iniciar] = useTransition()
  const sugerida = useMemo(() => f.nome.trim() ? validadeSugerida(f.nome, f.lugar, hoje) : null, [f.nome, f.lugar, hoje])
  const validade = tocouValidade ? f.validade : sugerida ?? ''
  const rodar = (acao: () => Promise<{ erro?: string }>, msg: string) => iniciar(async () => { const r = await acao(); if (r.erro) return avisar(r.erro); avisar(msg); fechar() })
  const linha = (rot: string, filho: React.ReactNode) => <label className="campo"><span className="rot">{rot}</span><span className="val">{filho}</span></label>
  return (
    <form className="item-form" style={{ '--cor': 'var(--casa)' } as React.CSSProperties}
      onSubmit={e => { e.preventDefault(); rodar(() => salvarEstoque({ id: item?.id, nome: f.nome, quantidade: Number(f.quantidade.replace(',', '.')), unidade: f.unidade, lugar: f.lugar, validade: validade || null }), item ? 'Item salvo' : `${f.nome} no estoque`) }}>
      <div className="dlg-topo"><span className="tipo-rotulo">{item ? 'Item do estoque' : 'Novo no estoque'}</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <input className="nl-grande" autoFocus={!item} placeholder="Ex.: arroz" value={f.nome} onChange={e => setF({ ...f, nome: e.target.value, lugar: item ? f.lugar : lugarSugerido(e.target.value) })} aria-label="Nome" />
      <div className="campos">
        {linha('Quantidade', <span className="g-qtd"><input inputMode="decimal" value={f.quantidade} onChange={e => setF({ ...f, quantidade: e.target.value })} /><input value={f.unidade} onChange={e => setF({ ...f, unidade: e.target.value })} aria-label="Unidade" placeholder="un, g, kg, L" /></span>)}
        {linha('Lugar', <span className="segmentos mini">{(Object.keys(LUGARES) as Lugar[]).map(l => <button type="button" key={l} aria-pressed={f.lugar === l} onClick={() => setF({ ...f, lugar: l })}>{LUGARES[l]}</button>)}</span>)}
        {linha('Validade', <span className="quando"><input type="date" value={validade} onChange={e => { setTocou(true); setF({ ...f, validade: e.target.value }) }} />{!tocouValidade && sugerida && <span className="dica">sugerida</span>}</span>)}
      </div>
      <div className="dlg-rodape">
        {item && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarEstoque(item.id), 'Item apagado')}><Trash2 size={17} />Apagar</button>}
        <button className="botao" disabled={ocupado}>{item ? 'Salvar' : 'Guardar'}</button></div>
    </form>
  )
}
