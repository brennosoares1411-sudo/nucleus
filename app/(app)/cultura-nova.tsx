'use client'
// A cara das quatro páginas da Cultura (Filmes, Livros, Jogos, Música): cabeçalho com busca e abas, destaque do que está em andamento,
// fileiras de capas, "ver tudo", janela de detalhe com imagem no alto e o aviso com "Desfazer". A cor vem das capas; o resto é o tema do app.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Search, Star, X, type LucideIcon } from 'lucide-react'
import { MenuMais, type ItemMais } from './topo-acoes'
import { useCorDe, type Artes } from './cor-capa'
import './cultura-nova.css'

/** Avisa quando aparece na tela (carregar mais ao rolar). Refaz a cada `chave`, então continua chamando enquanto estiver à vista. */
export function Sentinela({ aoVer, chave }: { aoVer: () => void; chave: string | number }) {
  const el = useRef<HTMLSpanElement>(null)
  const f = useRef(aoVer); f.current = aoVer
  useEffect(() => {
    const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) f.current() }, { rootMargin: '400px' })
    o.observe(el.current!); return () => o.disconnect()
  }, [chave])
  return <span ref={el} className="ct-fim" aria-hidden />
}

// ---------- Página ----------
export function PaginaCultura<A extends string>({ titulo, numeros, busca, aoBuscar, menu, abas, aba, mudar, children }: {
  titulo: string; numeros?: React.ReactNode; busca: string; aoBuscar: () => void; menu: ItemMais[]
  abas: { id: A; nome: string; n?: number }[]; aba: A; mudar: (a: A) => void; children: React.ReactNode
}) {
  const buscar = useRef(aoBuscar); buscar.current = aoBuscar
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return
      e.preventDefault(); buscar.current()
    }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  return (
    <main className="ct" style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
      <header className="ct-cab">
        <div className="ct-l1">
          <h1 className="titulo">{titulo}</h1>
          {numeros ? <p className="ct-ano">{numeros}</p> : <span />}
          <button className="ct-busca" onClick={aoBuscar}><Search size={19} /><span>{busca}</span><kbd>/</kbd></button>
          <MenuMais itens={menu} />
        </div>
        <nav className="ct-abas" aria-label="Abas">{abas.map(a => <button key={a.id} aria-current={aba === a.id ? 'page' : undefined} onClick={() => mudar(a.id)}>{a.nome}{a.n ? <small>{a.n}</small> : null}</button>)}</nav>
      </header>
      {children}
    </main>
  )
}

// ---------- Destaque ----------
export type EmDestaque = { id: string; titulo: string; rotulo: string; sub: React.ReactNode; arte: Artes; larga?: string | null; capa: React.ReactNode; prog?: number | null; acoes: React.ReactNode }
export function Destaque({ itens, abrir }: { itens: EmDestaque[]; abrir: (id: string) => void }) {
  const [sel, setSel] = useState<string | null>(null)
  const x = itens.find(i => i.id === sel) ?? itens[0]
  const cor = useCorDe(x?.arte ?? null)
  if (!x) return null
  return (
    <section className="ct-dest" style={cor} aria-label={x.rotulo}>
      <button key={x.id} className={`ct-arte${x.larga ? ' larga' : ''}`} onClick={() => abrir(x.id)} tabIndex={-1} aria-label={`Abrir ${x.titulo}`}>{x.larga ? <img src={x.larga} alt="" /> : x.capa}</button>
      <div className="ct-txt">
        <span className="ct-rot">{x.rotulo}</span>
        <h2 className="titulo"><button onClick={() => abrir(x.id)}>{x.titulo}</button></h2>
        <p>{x.sub}</p>
        {x.prog != null && <span className="ct-prog" role="progressbar" aria-valuenow={Math.round(x.prog)} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso"><i style={{ width: `${x.prog}%` }} /></span>}
        <div className="ct-ac" key={x.id}>{x.acoes}</div>
      </div>
      {itens.length > 1 && <div className="ct-outros" role="group" aria-label="Em andamento">{itens.slice(0, 8).map(i => <button key={i.id} aria-pressed={i.id === x.id} onClick={() => setSel(i.id)} aria-label={i.titulo} title={i.titulo}>{i.capa}</button>)}</div>}
    </section>
  )
}

// ---------- Fileiras ----------
/** Uma fileira que rola de lado. No PC, setas; no iPhone, o dedo. */
export function Fileira({ titulo, n, verTudo, classe = '', children }: { titulo: string; n?: React.ReactNode; verTudo?: () => void; classe?: string; children: React.ReactNode }) {
  const tr = useRef<HTMLDivElement>(null)
  const [pontas, setPontas] = useState({ ini: true, fim: true })
  const medir = useCallback(() => { const e = tr.current; if (e) setPontas(p => { const ini = e.scrollLeft < 8, fim = e.scrollLeft + e.clientWidth > e.scrollWidth - 8; return p.ini === ini && p.fim === fim ? p : { ini, fim } }) }, [])
  useEffect(() => { medir(); const o = new ResizeObserver(medir); o.observe(tr.current!); return () => o.disconnect() }, [medir, children])
  const andar = (d: number) => tr.current?.scrollBy({ left: d * tr.current.clientWidth * .85, behavior: 'smooth' })
  return (
    <section className="ct-fil">
      <header><h3>{titulo}{n != null && n !== '' && <small>{n}</small>}</h3>
        <div className="ct-fil-fim">
          {!(pontas.ini && pontas.fim) && <><button className="ct-seta" disabled={pontas.ini} onClick={() => andar(-1)} aria-label={`${titulo}: voltar`}><ChevronLeft size={20} /></button>
            <button className="ct-seta" disabled={pontas.fim} onClick={() => andar(1)} aria-label={`${titulo}: avançar`}><ChevronRight size={20} /></button></>}
          {verTudo && <button className="ct-vt" onClick={verTudo}>Ver tudo</button>}
        </div></header>
      <div className={`ct-trilho ${classe}`} ref={tr} onScroll={medir}>{children}</div>
    </section>
  )
}

export type AcaoCapa = { nome: string; icone: LucideIcon; fn: () => void; feito?: boolean }
/** Capa com o que dá para fazer sem abrir: botões sobre a capa (mouse) ou um botão no canto (toque). `sempre`: o canto aparece nos dois. */
export function Cartao({ capa, titulo, sub, forma = 'p', abrir, acoes = [], sempre, embaixo }: { capa: React.ReactNode; titulo: string; sub?: React.ReactNode; forma?: 'p' | 'q'; abrir: () => void; acoes?: AcaoCapa[]; sempre?: boolean; embaixo?: React.ReactNode }) {
  const p = acoes[0]
  return (
    <div className={`ct-card ${forma}`}>
      <div className="ct-moldura">
        <button className="ct-capa" onClick={abrir} aria-label={`Abrir ${titulo}`}>{capa}</button>
        {!sempre && acoes.length > 0 && <div className="ct-sobre">{acoes.map(a => <button key={a.nome} onClick={a.fn}>{a.nome}</button>)}</div>}
        {p && <button className={`ct-canto${sempre ? ' sempre' : ''}${p.feito ? ' ok' : ''}`} disabled={p.feito} onClick={p.fn} aria-label={`${p.nome}: ${titulo}`} title={p.nome}><p.icone size={19} strokeWidth={2.4} /></button>}
      </div>
      <button className="ct-nome" onClick={abrir} tabIndex={-1}><b title={titulo}>{titulo}</b>{sub != null && <small>{sub}</small>}</button>
      {embaixo}
    </div>
  )
}

/** Estrelas pequenas, que se tocam direto na capa. */
export function Notas({ nota, mudar, nome }: { nota: number | null; mudar: (n: number | null) => void; nome: string }) {
  return <div className="ct-est" role="group" aria-label={`Nota de ${nome}`}>{[1, 2, 3, 4, 5].map(n => <button key={n} className={n <= (nota ?? 0) ? 'on' : ''} aria-label={`${n} de 5`} aria-pressed={nota === n} onClick={() => mudar(nota === n ? null : n)}><Star size={17} fill="currentColor" strokeWidth={0} /></button>)}</div>
}

/** Parte recolhida no fim da página (Abandonei). */
export function Recolhido({ titulo, n, children }: { titulo: string; n: number; children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false)
  if (!n) return null
  return <section className={`ct-recolhe${aberto ? ' aberto' : ''}`}><button aria-expanded={aberto} onClick={() => setAberto(!aberto)}><ChevronDown size={18} />{titulo} <small>{n}</small></button>{aberto && <div className="ct-grade">{children}</div>}</section>
}

// ---------- Ver tudo ----------
type Ordem = 'recentes' | 'nota' | 'az'
export function VerTudo<T extends { id: string; titulo: string; nota: number | null }>({ estados, estado, mudarEstado, itens, filtros, cartao, voltar, forma = 'p' }: {
  estados: [string, string][]; estado: string; mudarEstado: (e: string) => void; itens: T[]; filtros?: { rotulo: string; opcoes: [string, string][]; serve: (x: T, f: string) => boolean }
  cartao: (x: T) => React.ReactNode; voltar: () => void; forma?: 'p' | 'q'
}) {
  const [filtro, setFiltro] = useState(''), [ordem, setOrdem] = useState<Ordem>('recentes'), [ate, setAte] = useState(60)
  useEffect(() => { scrollTo(0, 0) }, [])
  useEffect(() => setAte(60), [estado, filtro, ordem])
  const lista = itens.filter(x => !filtro || !filtros || filtros.serve(x, filtro))
  if (ordem === 'nota') lista.sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0))
  if (ordem === 'az') lista.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt'))
  return (
    <section className="ct-tudo">
      <div className="ct-vtcab">
        <button className="ct-bt v" onClick={voltar}><ArrowLeft size={18} />Voltar</button>
        <div className="ct-seg" role="group" aria-label="Estado">{estados.map(([id, nome]) => <button key={id} aria-pressed={estado === id} onClick={() => mudarEstado(id)}>{nome}</button>)}</div>
        {filtros && filtros.opcoes.length > 1 && <select className="ct-sel" value={filtro} onChange={e => setFiltro(e.target.value)} aria-label={filtros.rotulo}><option value="">{filtros.rotulo}</option>{filtros.opcoes.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>}
        <select className="ct-sel" value={ordem} onChange={e => setOrdem(e.target.value as Ordem)} aria-label="Ordem"><option value="recentes">Mais recentes</option><option value="nota">Maior nota</option><option value="az">A a Z</option></select>
        <span className="ct-quantos">{lista.length}</span>
      </div>
      {lista.length ? <div className={`ct-grade ${forma}`}>{lista.slice(0, ate).map(cartao)}</div> : <p className="ct-vazio">Nada aqui.</p>}
      {ate < lista.length && <Sentinela chave={ate} aoVer={() => setAte(n => n + 60)} />}
    </section>
  )
}

// ---------- Janela de detalhe ----------
/** Janela grande com imagem no alto; no iPhone ocupa a tela toda. `larga` é uma imagem deitada; sem ela, a capa. */
export function Janela({ titulo, sub, arte, larga, capa, fechar, children }: { titulo: string; sub?: React.ReactNode; arte: Artes; larga?: string | null; capa: React.ReactNode; fechar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const cor = useCorDe(arte)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className="mu-dlg ct-jan" style={cor} aria-label={titulo} onClose={e => e.target === ref.current && fechar()} onClick={e => e.target === ref.current && fechar()}>
      <div className="ct-x"><button type="button" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <div className={`ct-alto${larga ? ' larga' : ''}`}>
        {larga ? <img src={larga} alt="" /> : <span className="ct-alto-capa">{capa}</span>}
        <div><h2 className="titulo">{titulo}</h2>{sub && <p>{sub}</p>}</div>
      </div>
      <div className="ct-cp">{children}</div>
    </dialog>
  )
}

// ---------- Aviso com desfazer ----------
type Recado = { texto: string; desfazer?: () => void; nota?: { valor: number | null; mudar: (n: number | null) => void } }
/** Depois de um toque que muda o estado: mostra o que mudou, deixa dar a nota ali mesmo e desfazer. */
export function useRecado() {
  const [r, setR] = useState<Recado | null>(null)
  useEffect(() => { if (!r) return; const t = setTimeout(() => setR(null), 7000); return () => clearTimeout(t) }, [r])
  const recado = r && <div className="ct-aviso" role="status"><span>{r.texto}</span>
    {r.nota && <Notas nome={r.texto} nota={r.nota.valor} mudar={n => { r.nota!.mudar(n); setR({ ...r, nota: { ...r.nota!, valor: n } }) }} />}
    {r.desfazer && <button onClick={() => { r.desfazer!(); setR(null) }}>Desfazer</button>}</div>
  return { recado, dizer: setR }
}
