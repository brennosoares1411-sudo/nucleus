'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Book, BookOpen, GraduationCap, Clapperboard, Dumbbell, Music, CalendarDays, ChefHat, Gift, LayoutGrid, MapPin, Users, ListChecks, PanelLeftClose, Plus, Search, Settings, ShoppingCart, Shirt, SlidersVertical, Ticket, Wallet, Wrench, X } from 'lucide-react'
import { AREAS, type Modulo } from '@/lib/areas'
import { itemDeTarefa, type Agenda, type Lista } from '@/lib/agenda'
import { buscarRegistros, type Achado } from './acoes-busca'
import { pendenciasAgora } from './acoes-push'
import type { Categoria, Conta } from '@/lib/financas-banco'
import type { Comodo } from './casa/dialogos'
import { ProvedorItens, useItens } from './itens'
import { ProvedorSom } from './musica/som'
import './musica/som.css'
import { ProvedorRadio } from './radio/player'

type Usuario = { nome: string; foto?: string }
/** Atalhos de teclado: "g" e depois a letra (ou "?" para ver a lista). */
const IR_PARA: Record<string, string> = { i: '/', a: '/agenda', t: '/tarefas', f: '/financas', c: '/casa', k: '/compras', r: '/receitas', d: '/diario', p: '/pessoas',
  l: '/lugares', w: '/wishlist', g: '/guarda-roupa', e: '/treino', m: '/musica', o: '/radio', n: '/banca', h: '/bilheteria', x: '/passaporte', v: '/filmes', b: '/livros', j: '/jogos', u: '/estudos', q: '/estudio', z: '/teclado', y: '/mural', s: '/ajustes' }
const NOME_ATALHO: Record<string, string> = { i: 'Início', a: 'Agenda', t: 'Tarefas', f: 'Finanças', c: 'Casa', k: 'Compras', r: 'Receitas', d: 'Diário', p: 'Pessoas',
  l: 'Lugares', w: 'Wishlist', g: 'Guarda-roupa', e: 'Treino', m: 'Música', o: 'Rádio', n: 'Banca', h: 'Bilheteria', x: 'Passaporte', v: 'Filmes e séries', b: 'Livros', j: 'Jogos', u: 'Estudos', q: 'Estúdio', z: 'Teclado', s: 'Ajustes' }
const cor = (id: string) => ({ '--cor': `var(--${id})` }) as React.CSSProperties

type Base = { listas: Lista[]; agendas: Agenda[]; googleAgenda: boolean; contas: Conta[]; categorias: Categoria[]; comodos: Comodo[]; spotify: boolean
  ingressoHoje?: { id: string; titulo: string; hora: string | null; temIngresso: boolean } | null }

export function Casco({ usuario, recolhidaInicial, base, children }: { usuario: Usuario; recolhidaInicial: boolean; base: Base; children: React.ReactNode }) {
  const caminho = usePathname()
  const [recolhida, setRecolhida] = useState(recolhidaInicial)
  const [tudo, setTudo] = useState(false)
  const [aviso, setAviso] = useState('')
  const busca = useRef<HTMLDialogElement>(null)
  const ajuda = useRef<HTMLDialogElement>(null)
  const router = useRouter()

  useEffect(() => setTudo(false), [caminho])
  useEffect(() => { navigator.serviceWorker?.register('/sw.js').catch(() => null) }, [])
  useEffect(() => { guardarParaOffline().catch(() => null) }, [])
  // Número no ícone do app (iPhone com o app instalado): pendências de agora, ao abrir, ao voltar para o app e ao trocar de página.
  useEffect(() => {
    if (!('setAppBadge' in navigator)) return
    const atualizar = () => { if (document.visibilityState === 'visible') pendenciasAgora().then(n => n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => null) }
    atualizar()
    document.addEventListener('visibilitychange', atualizar)
    return () => document.removeEventListener('visibilitychange', atualizar)
  }, [caminho])
  useEffect(() => {
    let esperaG = 0
    const atalho = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); busca.current?.showModal() }
      const alvo = e.target as HTMLElement
      if (e.ctrlKey || e.metaKey || e.altKey || alvo.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return
      if (e.key === '?') { ajuda.current?.showModal(); return }
      if (e.key.toLowerCase() === 'g') { esperaG = Date.now(); return }
      if (Date.now() - esperaG < 1200) { const r = IR_PARA[e.key.toLowerCase()]; esperaG = 0; if (r) { e.preventDefault(); router.push(r) } }
    }
    addEventListener('keydown', atalho)
    return () => removeEventListener('keydown', atalho)
  }, [])
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(''), 2600)
    return () => clearTimeout(t)
  }, [aviso])

  const emBreve = (nome: string) => {
    busca.current?.close(); setTudo(false)
    setAviso(`${nome} chega numa próxima fase`)
  }
  const alternarMenu = () => {
    document.cookie = `menu=${recolhida ? 'aberto' : 'recolhido'}; path=/; max-age=31536000; samesite=lax`
    setRecolhida(!recolhida)
  }

  const linkModulo = (m: Modulo) => {
    const conteudo = <><m.icone size={20} strokeWidth={2.25} /><span className="ocultavel">{m.nome}</span>{!m.pronto && <small className="breve">em breve</small>}</>
    return m.pronto
      ? <Link href={m.href} prefetch className={`item${ativoNo(caminho, m.href) ? ' ativo' : ''}`} title={m.nome}>{conteudo}</Link>
      : <button className="item" title={m.nome} onClick={() => emBreve(m.nome)}>{conteudo}</button>
  }

  return (
    <ProvedorItens {...base} avisar={setAviso}>
    <ProvedorSom conectado={base.spotify}>
    <ProvedorRadio>
    <dialog className="busca ajuda-teclas" ref={ajuda} onClick={e => e.target === ajuda.current && ajuda.current?.close()}>
      <h2 className="titulo">Atalhos do teclado</h2>
      <p><kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> busca em tudo · <kbd>?</kbd> esta lista</p>
      <p>Aperte <kbd>g</kbd> e depois:</p>
      <ul>{Object.entries(NOME_ATALHO).map(([k, n]) => <li key={k}><kbd>{k}</kbd> {n}</li>)}</ul>
      <button className="botao secundario" onClick={() => ajuda.current?.close()}>Fechar</button>
    </dialog>
    <div className={`app${recolhida ? ' recolhida' : ''}${tudo ? ' tudo-aberto' : ''}`}>
      <aside className="lateral">
        <div className="topo-lateral">
          <span className="marca titulo">Nucleus</span><span className="marca-curta marca titulo">N</span>
          <button className="btn-icone btn-recolher" onClick={alternarMenu} aria-label={recolhida ? 'Abrir menu' : 'Recolher menu'}>
            <PanelLeftClose size={20} />
          </button>
        </div>
        <button className="campo-busca" onClick={() => busca.current?.showModal()}>
          <Search size={20} /><span className="ocultavel">Buscar</span><kbd className="ocultavel">Ctrl K</kbd>
        </button>
        <nav className="nav-areas">
          {AREAS.map(a => (
            <div className="area" key={a.id} style={cor(a.id)}>
              <h3 className="area-nome"><span className="area-ponto" /><span className="ocultavel">{a.nome}</span></h3>
              <ul>{a.modulos.map(m => <li key={m.href} style={cor(a.id)}>{linkModulo(m)}</li>)}</ul>
            </div>
          ))}
        </nav>
        <Link href="/ajustes" className="perfil" title="Ajustes">
          <span className="avatar titulo">{usuario.foto ? <img src={usuario.foto} alt="" /> : usuario.nome[0]}</span>
          <span className="ocultavel">{usuario.nome}</span>
          <Settings size={18} className="ocultavel" style={{ marginLeft: 'auto' }} />
        </Link>
      </aside>

      {children}
      <IngressoHoje i={base.ingressoHoje ?? null} caminho={caminho} />

      <nav className="barra-inferior" aria-label="Navegação">
        <Link href="/compras" prefetch className={caminho.startsWith('/compras') ? 'ativo' : ''}><ShoppingCart size={22} />Compras</Link>
        <Link href="/" prefetch className={caminho === '/' ? 'ativo' : ''}><CalendarDays size={22} />Agenda</Link>
        <BotaoCriar />
        <Link href="/financas" prefetch className={caminho.startsWith('/financas') ? 'ativo' : ''}><Wallet size={22} />Finanças</Link>
        <BotaoTudo tocar={() => setTudo(!tudo)} ir={h => router.push(h)} />
      </nav>

      <Busca dialogo={busca} emBreve={emBreve} />

      <div className={`aviso${aviso ? ' visivel' : ''}`} role="status">{aviso}</div>
    </div>
    </ProvedorRadio>
    </ProvedorSom>
    </ProvedorItens>
  )
}

/** Guarda o Diário (página e arquivos do app) para abrirem sem internet, mesmo sem terem sido visitados. Uma vez por hora. */
async function guardarParaOffline() {
  if (!('caches' in window) || !navigator.onLine || Date.now() - Number(localStorage.getItem('nucleus-offline') ?? 0) < 3600_000) return
  const cache = await caches.open('nucleus-v1')
  for (const pagina of ['/diario']) {
    const r = await fetch(pagina)
    if (!r.ok || r.redirected) return
    const html = await r.clone().text()
    await cache.put(pagina, r)
    for (const arquivo of new Set(html.match(/\/_next\/static\/[^"'\\\s)]+\.(js|css|woff2)(\?[^"'\\\s)]*)?/g) ?? []))
      if (!await cache.match(arquivo)) await cache.add(arquivo).catch(() => null)
  }
  localStorage.setItem('nucleus-offline', String(Date.now()))
}

// "Tudo" no polegar: tocar abre a grade; segurar (ou arrastar para cima) abre a roda das áreas.
// Deslize até uma área para ver os módulos dela; solte num módulo para ir a ele, ou na área para abrir o primeiro. Soltar no meio fecha.
const R_AREA = 96, R_MOD = 168
type Roda = { cx: number; cy: number; area: number | null; mod: number | null }
const angArea = (i: number) => (98 + i * (78 / (AREAS.length - 1))) * Math.PI / 180 // de quase reto para cima até a esquerda
const angMod = (i: number, n: number, base: number) => base + (i - (n - 1) / 2) * .3
const pos = (cx: number, cy: number, a: number, r: number) => ({ left: cx + Math.cos(a) * r, top: cy - Math.sin(a) * r })

function BotaoTudo({ tocar, ir }: { tocar: () => void; ir: (href: string) => void }) {
  const [roda, setRodaEst] = useState<Roda | null>(null)
  const atual = useRef<Roda | null>(null)
  const setRoda = (r: Roda | null) => { atual.current = r; setRodaEst(r) }
  const g = useRef<{ x: number; y: number; t: number; aberta: boolean; cx: number; cy: number } | null>(null)
  const abrir = () => { const x = g.current; if (!x || x.aberta) return; x.aberta = true; setRoda({ cx: x.cx, cy: x.cy, area: null, mod: null }) }
  const mirar = (e: React.PointerEvent) => {
    const x = g.current!; const dx = e.clientX - x.cx, dy = x.cy - e.clientY, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx)
    const r = atual.current; if (!r) return
    setRoda((() => {
      if (d < R_AREA * .55) return { ...r, area: null, mod: null }
      let area = r.area, mod: number | null = null
      if (d < (R_AREA + R_MOD) / 2 || area == null) {
        let melhor = Infinity
        AREAS.forEach((_, i) => { const dif = Math.abs(angArea(i) - a); if (dif < melhor) { melhor = dif; area = i } })
        if (melhor > .4) area = null
      }
      if (area != null && d >= (R_AREA + R_MOD) / 2) {
        const ms = AREAS[area].modulos.filter(m => m.pronto); let melhor = .2
        ms.forEach((_, i) => { const dif = Math.abs(angMod(i, ms.length, angArea(area!)) - a); if (dif < melhor) { melhor = dif; mod = i } })
      }
      return { ...r, area, mod }
    })())
  }
  useEffect(() => () => { if (g.current) clearTimeout(g.current.t) }, [])
  return <>
    <button className="btn-tudo"
      onPointerDown={e => {
        const b = e.currentTarget.getBoundingClientRect(); e.currentTarget.setPointerCapture(e.pointerId)
        g.current = { x: e.clientX, y: e.clientY, aberta: false, cx: b.left + b.width / 2, cy: b.top + b.height / 2, t: window.setTimeout(abrir, 280) }
      }}
      onPointerMove={e => { const x = g.current; if (!x) return; if (!x.aberta && x.y - e.clientY > 14) abrir(); if (x.aberta) mirar(e) }}
      onPointerUp={() => {
        const x = g.current; g.current = null; if (!x) return; clearTimeout(x.t)
        if (!x.aberta) { tocar(); return }
        const r = atual.current; setRoda(null)
        if (r?.area != null) { const ms = AREAS[r.area].modulos.filter(m => m.pronto); const m = r.mod != null ? ms[r.mod] : ms[0]; if (m) ir(m.href) }
      }}
      onPointerCancel={() => { if (g.current) clearTimeout(g.current.t); g.current = null; setRoda(null) }}
      onContextMenu={e => e.preventDefault()}><LayoutGrid size={22} />Tudo</button>
    {roda && <div className="roda" aria-hidden>
      <span className="roda-miolo" style={{ left: roda.cx, top: roda.cy }} />
      {roda.area != null && <b className="roda-tit titulo" style={cor(AREAS[roda.area].id)}>{roda.mod != null ? AREAS[roda.area].modulos.filter(m => m.pronto)[roda.mod]?.nome : AREAS[roda.area].nome}</b>}
      {AREAS.map((a, i) => <span key={a.id} className={`roda-area${roda.area === i ? ' sel' : ''}`} style={{ ...cor(a.id), ...pos(roda.cx, roda.cy, angArea(i), R_AREA) }}>{a.nome}</span>)}
      {roda.area != null && AREAS[roda.area].modulos.filter(m => m.pronto).map((m, i, ms) =>
        <span key={m.href} className={`roda-mod${roda.mod === i ? ' sel' : ''}`} style={{ ...cor(AREAS[roda.area!].id), ...pos(roda.cx, roda.cy, angMod(i, ms.length, angArea(roda.area!)), R_MOD) }}><m.icone size={20} strokeWidth={2.25} /><small>{m.nome}</small></span>)}
    </div>}
  </>
}

// O "+" abre a criação rápida em linguagem natural (evento ou tarefa) e os outros módulos.
function BotaoCriar() {
  const { abrir } = useItens()
  const caminho = usePathname()
  return <button className="mais" onClick={() => abrir(caminho === '/diario' ? { tipo: 'diario' } : {})} aria-label="Criar"><Plus strokeWidth={3} /></button>
}

// A busca encontra módulos e ajustes; com 2+ letras, também tarefas, eventos, transações, receitas, pendências, peças e looks.
const TODOS = [
  ...AREAS.flatMap(a => a.modulos.map(m => ({ ...m, area: a.id, rotulo: m.pronto ? a.nome : 'em breve' }))),
  { nome: 'Ajustes', href: '/ajustes', icone: Settings, pronto: true, area: 'hoje', rotulo: 'Tema, backup, sair' },
  { nome: 'Programas (Lyra, Trilha)', href: '/programas', icone: Settings, pronto: true, area: 'hoje', rotulo: 'Atalhos do PC' },
  { nome: 'Roteiro de testes', href: '/testes', icone: Settings, pronto: true, area: 'hoje', rotulo: 'Temporário' },
]

type Resultado = { chave: string; nome: string; rotulo: string; icone: React.ComponentType<{ size?: number }>; area: string; href?: string; acao?: () => void }
const sem = (x: string) => x.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
const dmCurto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

function Busca({ dialogo, emBreve }: { dialogo: React.RefObject<HTMLDialogElement | null>; emBreve: (n: string) => void }) {
  const { abrir, listas } = useItens()
  const router = useRouter()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const [registros, setRegistros] = useState<Achado[]>([])
  const termo = sem(q.trim())
  useEffect(() => {
    if (termo.length < 2) { setRegistros([]); return }
    let vale = true
    const t = setTimeout(() => buscarRegistros(q).then(r => vale && setRegistros(r)).catch(() => null), 200)
    return () => { vale = false; clearTimeout(t) }
  }, [q, termo])
  const fechar = () => { dialogo.current?.close(); setQ(''); setSel(0) }
  const modulos: Resultado[] = TODOS.filter(i => !termo || sem(`${i.nome} ${i.rotulo}`).includes(termo))
    .map(i => ({ chave: i.href, nome: i.nome, rotulo: i.rotulo, icone: i.icone, area: i.area, href: i.pronto ? i.href : undefined, acao: i.pronto ? undefined : () => emBreve(i.nome) }))
  const achados: Resultado[] = [...modulos, ...registros.map((r, n): Resultado =>
    r.tipo === 'tarefa' ? { chave: `t${n}`, nome: r.tarefa.titulo, rotulo: r.tarefa.concluida_em ? 'Tarefa concluída' : `Tarefa${r.tarefa.data ? ` · ${dmCurto(r.tarefa.data)}` : ''}`, icone: ListChecks, area: 'hoje', acao: () => abrir({ item: itemDeTarefa(r.tarefa, listas) }) }
    : r.tipo === 'evento' ? { chave: `e${n}`, nome: r.titulo, rotulo: `Evento · ${dmCurto(r.data)}`, icone: CalendarDays, area: 'hoje', href: `/?d=${r.data}&v=dia` }
    : r.tipo === 'receita' ? { chave: `r${n}`, nome: r.nome, rotulo: `Receita${r.colecao ? ` · ${r.colecao}` : ''}`, icone: ChefHat, area: 'casa', href: `/receitas?r=${r.id}` }
    : r.tipo === 'peca' ? { chave: `g${n}`, nome: r.nome, rotulo: `Peça${r.cor ? ` · ${r.cor}` : ''}`, icone: Shirt, area: 'casa', href: `/guarda-roupa?peca=${r.id}` }
    : r.tipo === 'look' ? { chave: `l${n}`, nome: r.nome, rotulo: `Look${r.ocasiao ? ` · ${r.ocasiao}` : ''}`, icone: Shirt, area: 'casa', href: '/guarda-roupa?aba=looks' }
    : r.tipo === 'pendencia' ? { chave: `p${n}`, nome: r.nome, rotulo: `Pendência · ${{ afazer: 'a fazer', aguardando: 'aguardando', feito: 'feita' }[r.status] ?? ''}`, icone: Wrench, area: 'casa', href: `/casa?p=${r.id}` }
    : r.tipo === 'mundo' ? { chave: `m${n}`, nome: r.nome, rotulo: [{ pessoas: 'Pessoa', lugares: 'Lugar', wishlist: 'Wishlist' }[r.modulo], r.detalhe].filter(Boolean).join(' · '),
      icone: { pessoas: Users, lugares: MapPin, wishlist: Gift }[r.modulo], area: r.modulo === 'wishlist' ? 'dinheiro' : 'mundo', href: `/${r.modulo}?${{ pessoas: 'p', lugares: 'l', wishlist: 'i' }[r.modulo]}=${r.id}` }
    : r.tipo === 'cultura' ? (r.modulo === 'exercicio'
      ? { chave: `c${n}`, nome: r.nome, rotulo: 'Exercício · Treino', icone: Dumbbell, area: 'eu', href: `/treino?ex=${encodeURIComponent(r.id.slice(3))}` }
      : { chave: `c${n}`, nome: r.nome, rotulo: [{ filmes: 'Filmes e séries', musica: 'Álbum', livros: 'Livro' }[r.modulo], r.detalhe].filter(Boolean).join(' · '),
        icone: { filmes: Clapperboard, musica: Music, livros: Book }[r.modulo], area: 'cultura', href: `/${r.modulo}?${{ filmes: 't', musica: 'a', livros: 'l' }[r.modulo]}=${r.id}` })
    : r.tipo === 'estudio' ? { chave: `u${n}`, nome: r.nome, rotulo: r.detalhe, icone: SlidersVertical, area: 'estudio', href: r.href }
    : r.tipo === 'estudo' ? { chave: `s${n}`, nome: r.nome, rotulo: r.detalhe, icone: GraduationCap, area: 'estudos', href: r.href }
    : r.tipo === 'diario' ? { chave: `d${n}`, nome: r.trecho, rotulo: `Diário · ${dmCurto(r.data)}`, icone: BookOpen, area: 'eu', href: `/diario?d=${r.data}` }
    : { chave: `x${n}`, nome: r.descricao, rotulo: `${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(r.valor)} · ${dmCurto(r.data)}`, icone: Wallet, area: 'dinheiro', href: `/financas?m=${r.mes}` })]
  const ir = (i: Resultado) => { fechar(); if (i.href) router.push(i.href); else i.acao?.() }

  return (
    <dialog className="busca" ref={dialogo} onClick={e => e.target === dialogo.current && fechar()} onClose={() => { setQ(''); setSel(0) }}>
      <input
        autoFocus placeholder="Buscar no Nucleus" aria-label="Buscar" value={q}
        onChange={e => { setQ(e.target.value); setSel(0) }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, achados.length - 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(s - 1, 0)) }
          if (e.key === 'Enter' && achados[sel]) { e.preventDefault(); ir(achados[sel]) }
        }}
      />
      <ul>
        {achados.length === 0 && <li className="vazio">Nada com &quot;{q}&quot;.</li>}
        {achados.map((i, n) => (
          <li key={i.chave} style={cor(i.area)}>
            <button onClick={() => ir(i)} aria-selected={n === sel}><i.icone />{i.nome}<small>{i.rotulo}</small></button>
          </li>
        ))}
      </ul>
    </dialog>
  )
}

/** No dia do evento, o ingresso fica à mão no topo de qualquer página (dá para esconder até amanhã). */
function IngressoHoje({ i, caminho }: { i: Base['ingressoHoje']; caminho: string }) {
  const [oculto, setOculto] = useState(true)
  useEffect(() => { if (i) setOculto(sessionStorage.getItem('ingresso-oculto') === i.id) }, [i])
  if (!i || oculto || caminho.startsWith('/bilheteria')) return null
  return (
    <div className="ing-hoje" role="status">
      <Link href={`/bilheteria?e=${i.id}${i.temIngresso ? '&ingresso=1' : ''}`}><Ticket size={16} /><span>Hoje: <b>{i.titulo}</b>{i.hora ? ` · ${i.hora.replace(':', 'h')}` : ''}</span><em>{i.temIngresso ? 'Ingresso' : 'Abrir'}</em></Link>
      <button aria-label="Esconder até amanhã" onClick={() => { sessionStorage.setItem('ingresso-oculto', i.id); setOculto(true) }}><X size={14} /></button>
    </div>
  )
}

/** O módulo aceso: o de endereço mais longo que contém o caminho (/estudio/fitas acende Fitas, não Estúdio). */
const HREFS = AREAS.flatMap(a => a.modulos.map(m => m.href))
function ativoNo(caminho: string, href: string) {
  const casa = (h: string) => caminho === h || (h !== '/' && caminho.startsWith(h))
  return casa(href) && !HREFS.some(h => h.length > href.length && h.startsWith(href) && casa(h))
}
