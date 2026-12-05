'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { CalendarDays, LayoutGrid, PanelLeftClose, Plus, Search, Settings, House, Wallet } from 'lucide-react'
import { AREAS, type Modulo } from '@/lib/areas'
import type { Agenda, Lista } from '@/lib/agenda'
import { ProvedorItens, useItens } from './itens'

type Usuario = { nome: string; foto?: string }
const cor = (id: string) => ({ '--cor': `var(--${id})` }) as React.CSSProperties

type Base = { listas: Lista[]; agendas: Agenda[]; googleAgenda: boolean }

export function Casco({ usuario, recolhidaInicial, base, children }: { usuario: Usuario; recolhidaInicial: boolean; base: Base; children: React.ReactNode }) {
  const caminho = usePathname()
  const [recolhida, setRecolhida] = useState(recolhidaInicial)
  const [tudo, setTudo] = useState(false)
  const [aviso, setAviso] = useState('')
  const busca = useRef<HTMLDialogElement>(null)

  useEffect(() => setTudo(false), [caminho])
  useEffect(() => { navigator.serviceWorker?.register('/sw.js').catch(() => null) }, [])
  useEffect(() => {
    const atalho = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); busca.current?.showModal() }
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
      ? <Link href={m.href} className={`item${caminho === m.href || (m.href !== '/' && caminho.startsWith(m.href)) ? ' ativo' : ''}`} title={m.nome}>{conteudo}</Link>
      : <button className="item" title={m.nome} onClick={() => emBreve(m.nome)}>{conteudo}</button>
  }

  return (
    <ProvedorItens {...base} avisar={setAviso}>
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

      <nav className="barra-inferior" aria-label="Navegação">
        <Link href="/" className={caminho === '/' ? 'ativo' : ''}><House size={22} />Início</Link>
        <Link href="/agenda" className={caminho.startsWith('/agenda') ? 'ativo' : ''}><CalendarDays size={22} />Agenda</Link>
        <BotaoCriar />
        <button onClick={() => emBreve('Finanças')}><Wallet size={22} />Finanças</button>
        <button className="btn-tudo" onClick={() => setTudo(!tudo)}><LayoutGrid size={22} />Tudo</button>
      </nav>

      <Busca dialogo={busca} emBreve={emBreve} />

      <div className={`aviso${aviso ? ' visivel' : ''}`} role="status">{aviso}</div>
    </div>
    </ProvedorItens>
  )
}

// O "+" abre a criação rápida em linguagem natural (evento ou tarefa). Outros módulos entram nele quando chegarem.
function BotaoCriar() {
  const { abrir } = useItens()
  return <button className="mais" onClick={() => abrir()} aria-label="Criar"><Plus strokeWidth={3} /></button>
}

// Fase 0: a busca encontra módulos e ajustes. Cada módulo passa a buscar seus registros quando chegar.
const TODOS = [
  ...AREAS.flatMap(a => a.modulos.map(m => ({ ...m, area: a.id, rotulo: m.pronto ? a.nome : 'em breve' }))),
  { nome: 'Ajustes', href: '/ajustes', icone: Settings, pronto: true, area: 'hoje', rotulo: 'Tema, backup, sair' },
]

function Busca({ dialogo, emBreve }: { dialogo: React.RefObject<HTMLDialogElement | null>; emBreve: (n: string) => void }) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const termo = q.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const achados = TODOS.filter(i => !termo || `${i.nome} ${i.rotulo}`.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').includes(termo))
  const fechar = () => { dialogo.current?.close(); setQ(''); setSel(0) }
  const abrir = (i: (typeof TODOS)[number]) => i.pronto ? fechar() : emBreve(i.nome)

  return (
    <dialog className="busca" ref={dialogo} onClick={e => e.target === dialogo.current && fechar()} onClose={() => { setQ(''); setSel(0) }}>
      <input
        autoFocus placeholder="Buscar no Nucleus" aria-label="Buscar" value={q}
        onChange={e => { setQ(e.target.value); setSel(0) }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, achados.length - 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(s - 1, 0)) }
          if (e.key === 'Enter' && achados[sel]) {
            e.preventDefault()
            const i = achados[sel]
            if (i.pronto) { (dialogo.current?.querySelector(`a[href="${i.href}"]`) as HTMLAnchorElement | null)?.click() } else emBreve(i.nome)
          }
        }}
      />
      <ul>
        {achados.length === 0 && <li className="vazio">Nada com &quot;{q}&quot;. A busca passa a cobrir os registros de cada módulo quando ele chegar.</li>}
        {achados.map((i, n) => (
          <li key={i.href} style={cor(i.area)}>
            {i.pronto
              ? <Link href={i.href} onClick={() => abrir(i)} aria-selected={n === sel}><i.icone />{i.nome}<small>{i.rotulo}</small></Link>
              : <button onClick={() => abrir(i)} aria-selected={n === sel}><i.icone />{i.nome}<small>{i.rotulo}</small></button>}
          </li>
        ))}
      </ul>
    </dialog>
  )
}
