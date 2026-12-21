'use client'
// O detalhe da Cultura e das Trocas: painel que entra pela direita no PC (a lista continua à vista e tocar em outra capa troca o conteúdo)
// e folha que sobe no iPhone (meia tela; puxar a alça aumenta ou fecha). Não usa o provedor de itens: a página do amigo também abre este painel.
import Link from 'next/link'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Plus, X } from 'lucide-react'
import { normal } from '@/lib/cultura'
import { MenuMais, type ItemMais } from './topo-acoes'
import { useCorDe, type Artes } from './cor-capa'
import { Notas } from './cultura-nova'
import type { PessoaMin } from './cultura-comum'
import './painel.css'

// Trocar de capa desmonta um painel e monta outro: sem isto, a animação de entrada e o foco recomeçariam a cada troca.
let montados = 0, saiuEm = 0, voltarPara: HTMLElement | null = null

/** `alto`: um topo próprio no lugar da capa e do título (Mundo). */
export function Painel({ titulo, sub, arte = null, larga, capa, quadrada, menu = [], alto, classe = '', fechar, children }: {
  titulo: string; sub?: React.ReactNode; arte?: Artes | null; larga?: string | null; capa?: React.ReactNode; quadrada?: boolean; menu?: ItemMais[]; alto?: React.ReactNode; classe?: string; fechar: () => void; children: React.ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const id = useId()
  const cor = useCorDe(arte)
  const [toda, setToda] = useState(false)
  const sair = useRef(fechar); sair.current = fechar
  // Tira o foco antes de fechar, para o comentário que estava sendo escrito ser salvo.
  const sai = () => { (document.activeElement as HTMLElement | null)?.blur?.(); sair.current() }
  const saiRef = useRef(sai); saiRef.current = sai
  useLayoutEffect(() => {
    const el = ref.current!
    if (!montados && performance.now() - saiuEm > 80) { voltarPara = document.activeElement as HTMLElement | null; el.classList.add('ent') }
    montados++; el.focus({ preventScroll: true })
    return () => { montados--; saiuEm = performance.now(); setTimeout(() => { if (!montados && voltarPara?.isConnected) voltarPara.focus({ preventScroll: true }) }, 60) }
  }, [])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open], .topo-menu, .pn-solto, .pn-esc')) saiRef.current() }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  const y0 = useRef<number | null>(null)
  const soltar = (y: number) => {
    if (y0.current == null) return
    const d = y - y0.current; y0.current = null
    // Espera o clique que vem depois do dedo sair: com a folha já no lugar novo, ele cairia em outro botão.
    setTimeout(() => { if (d > 40 && !toda) sai(); else setToda(d < -40 ? true : d > 40 ? false : !toda) }, 40)
  }
  return <>
    <div className="pn-fundo" onClick={sai} aria-hidden />
    <aside ref={ref} tabIndex={-1} role="dialog" {...(alto ? { 'aria-label': titulo } : { 'aria-labelledby': id })} className={`pn ${classe}${toda ? ' toda' : ''}`} style={alto ? undefined : cor}>
      <button className="pn-alca" aria-label={toda ? 'Diminuir' : 'Aumentar'} onPointerDown={e => { y0.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerUp={e => soltar(e.clientY)} onPointerCancel={() => { y0.current = null }}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setToda(!toda) } }} />
      <div className="pn-bts">{menu.length > 0 && <MenuMais itens={menu} />}<button className="btn-ic" onClick={sai} aria-label="Fechar"><X size={20} /></button></div>
      {alto ?? <div className={`pn-alto${larga ? ' larga' : ''}${quadrada ? ' q' : ''}`}>{larga && <img src={larga} alt="" />}<span className="pn-capa">{capa}</span></div>}
      <div className="pn-cp">
        {!alto && <div><h2 className="titulo" id={id}>{titulo}</h2>{sub && <p className="pn-meta">{sub}</p>}</div>}
        {children}
      </div>
    </aside>
  </>
}

/** Fecha o que está aberto ao tocar fora ou apertar Esc. */
function useFora(aberto: boolean, fechar: () => void) {
  const caixa = useRef<HTMLDivElement>(null)
  const f = useRef(fechar); f.current = fechar
  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) f.current() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') f.current() }
    addEventListener('pointerdown', fora); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', fora); removeEventListener('keydown', esc) }
  }, [aberto])
  return caixa
}

/** Um botão só: mostra o estado de agora e abre os outros. */
export function BotaoEstado<T extends string>({ opcoes, valor, mudar }: { opcoes: [T, string, string][]; valor: T; mudar: (v: T) => void }) {
  const [aberto, setAberto] = useState(false)
  const caixa = useFora(aberto, () => setAberto(false))
  const [, nome, cor] = opcoes.find(o => o[0] === valor) ?? opcoes[0]
  return (
    <div className="pn-rel" ref={caixa}>
      <button className="pn-eb" style={{ '--ec': cor } as React.CSSProperties} aria-expanded={aberto} aria-label={`Estado: ${nome}. Mudar`} onClick={() => setAberto(!aberto)}>{nome}<ChevronDown size={18} /></button>
      {aberto && <div className="pn-solto" role="menu">{opcoes.map(([id, n]) => <button key={id} role="menuitemradio" aria-checked={id === valor} onClick={() => { setAberto(false); if (id !== valor) mudar(id) }}><span>{n}</span>{id === valor && <Check size={18} />}</button>)}</div>}
    </div>
  )
}

/** Estado à esquerda, nota à direita. */
export const Linha = ({ children }: { children: React.ReactNode }) => <div className="pn-lin">{children}</div>
/** O bloco próprio de cada tipo (episódios, página, horas, tocar), na cor da capa. */
export const Bloco = ({ children }: { children: React.ReactNode }) => <div className="pn-bloco">{children}</div>
export const Parte = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => <section><h3>{titulo}</h3>{children}</section>
export const Dobra = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => <details className="pn-dobra"><summary>{titulo}<ChevronDown size={18} /></summary>{children}</details>

/** Terminou: pede a nota (e o que mais vier em `children`) ali mesmo. Dá para pular. */
export function Fim({ titulo, nota, nomeNota, darNota, fechar, children }: { titulo: string; nota: number | null; nomeNota: string; darNota: (n: number | null) => void; fechar: () => void; children?: React.ReactNode }) {
  return <div className="pn-fim" role="group" aria-label={titulo}><b>{titulo}</b><Notas nota={nota} nome={nomeNota} mudar={darNota} />{children}<button className="pn-lnk" onClick={fechar}>{nota ? 'Pronto' : 'Pular'}</button></div>
}

export function Comentario({ valor, salvar, dica = 'O que você achou?' }: { valor: string | null | undefined; salvar: (t: string) => void; dica?: string }) {
  const [t, setT] = useState(valor ?? '')
  return <Parte titulo="Comentário"><textarea rows={2} value={t} placeholder={dica} aria-label="Comentário" onChange={e => setT(e.target.value)} onBlur={() => { if (t.trim() !== (valor ?? '').trim()) salvar(t) }} /></Parte>
}

// ---------- Pessoas ----------
const CORES = ['#ffb4a2', '#9bd1ff', '#c9e88a', '#ffd66b', '#d8b4fe', '#7fe0cf', '#ffc2dd', '#b8c4ff'] // as mesmas da página Pessoas
/** O app não guarda foto de pessoas: a inicial num círculo, na cor da ficha dela. */
export const Inicial = ({ id, nome }: { id: string; nome: string }) => <span className="pn-pf" aria-hidden style={{ background: CORES[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % CORES.length] }}>{nome.trim()[0]?.toUpperCase()}</span>
const primeiro = (n: string) => n.trim().split(/\s+/)[0]

/** Quem você marcou por último nesta lista vem primeiro na escolha. */
export const recentesDe = (l: { com_quem?: string[]; indicou_id: string | null; indicado_para: string[] }[]) => [...new Set(l.flatMap(x => [...(x.com_quem ?? []), ...(x.indicou_id ? [x.indicou_id] : []), ...x.indicado_para]))]

type Marcas = { com?: string[]; indicou: string | null; para: string[] }
/** Só quem já está marcado, e um "+ Pessoa". `com` (vimos juntos) só existe em Filmes e séries. `abertoEm`: já abre na escolha. */
export function Pessoas({ pessoas, recentes, com, indicou, para, mudar, soCom }: Marcas & { pessoas: PessoaMin[]; recentes: string[]; mudar: (m: Marcas) => void; soCom?: boolean }) {
  const [aberto, setAberto] = useState(false), [quem, setQuem] = useState<string | null>(null), [busca, setBusca] = useState('')
  const fechar = () => { setAberto(false); setQuem(null); setBusca('') }
  const caixa = useFora(aberto, fechar)
  const de = (id: string) => pessoas.find(p => p.id === id)
  const marcadas: [string, string][] = [...(com ?? []).map(id => [id, 'viu com você'] as [string, string]), ...(soCom ? [] : [...(indicou ? [[indicou, 'indicou'] as [string, string]] : []), ...para.map(id => [id, 'você indicou'] as [string, string])])].filter(([id]) => de(id)) as [string, string][]
  const alterna = (l: string[], id: string) => l.includes(id) ? l.filter(x => x !== id) : [...l, id]
  const escolhida = quem ? de(quem) : null
  const ordem = [...recentes.map(de).filter((p): p is PessoaMin => Boolean(p)), ...pessoas.filter(p => !recentes.includes(p.id))]
  const achadas = busca.trim() ? pessoas.filter(p => normal(p.nome).includes(normal(busca))).slice(0, 8) : ordem.slice(0, 6)
  const escolher = (id: string) => { if (soCom) { mudar({ com: alterna(com ?? [], id), indicou, para }); fechar() } else setQuem(id) }
  return (
    <div ref={caixa} className="pn-pes">
      <div className="pn-pps">
        {marcadas.map(([id, papel]) => <button key={id + papel} className="pn-pp" onClick={() => { setAberto(true); if (!soCom) setQuem(id) }}><Inicial id={id} nome={de(id)!.nome} /><span>{primeiro(de(id)!.nome)}<small>{papel}</small></span></button>)}
        <button className="pn-mais" aria-expanded={aberto} onClick={() => aberto ? fechar() : setAberto(true)}><Plus size={18} />{soCom ? 'Com quem' : 'Pessoa'}</button>
      </div>
      {aberto && <div className="pn-esc">
        {!pessoas.length ? <p>Ninguém em <Link href="/pessoas">Pessoas</Link> ainda.</p>
          : escolhida ? <>
            <div className="pn-lin"><span className="pn-qm"><Inicial id={escolhida.id} nome={escolhida.nome} /><b>{escolhida.nome}</b></span><button className="pn-lnk" onClick={() => setQuem(null)}>Outra pessoa</button></div>
            <div className="pn-bar">
              {com && <button className="pn-chip" aria-pressed={com.includes(escolhida.id)} onClick={() => mudar({ com: alterna(com, escolhida.id), indicou, para })}>Vimos juntos</button>}
              <button className="pn-chip" aria-pressed={indicou === escolhida.id} onClick={() => mudar({ com, indicou: indicou === escolhida.id ? null : escolhida.id, para })}>Me indicou</button>
              <button className="pn-chip leve" aria-pressed={para.includes(escolhida.id)} onClick={() => mudar({ com, indicou, para: alterna(para, escolhida.id) })}>Indiquei para</button>
            </div>
            <Link className="pn-lnk" href={`/pessoas?p=${escolhida.id}`}>Abrir a ficha</Link></>
          : <>
            <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar pessoa" aria-label="Buscar pessoa" />
            <div className="pn-pps">{achadas.map(p => <button key={p.id} className="pn-pp" aria-pressed={soCom ? com?.includes(p.id) : undefined} onClick={() => escolher(p.id)}><Inicial id={p.id} nome={p.nome} />{busca.trim() ? p.nome : primeiro(p.nome)}</button>)}{!achadas.length && <span>Ninguém com esse nome em Pessoas.</span>}</div></>}
      </div>}
    </div>
  )
}
