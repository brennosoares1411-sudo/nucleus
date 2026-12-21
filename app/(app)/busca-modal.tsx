'use client'
// Busca em modal no meio da tela (Cultura): primeiro o que já está na sua lista, depois o que dá para adicionar.
// Busca enquanto digita e carrega mais ao rolar até o fim.
import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { useAoDigitar } from './ao-digitar'
import './busca-modal.css'

/** A moldura: um diálogo central com título e o conteúdo da busca. */
export function ModalCentral({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: React.ReactNode }) {
  const dlg = useRef<HTMLDialogElement>(null)
  useEffect(() => { dlg.current?.showModal() }, [])
  return (
    <dialog className="bm" ref={dlg} onClose={fechar} onClick={e => e.target === dlg.current && dlg.current?.close()} aria-label={titulo}>
      <button type="button" className="bm-x" onClick={() => dlg.current?.close()} aria-label="Fechar"><X size={20} /></button>
      {children}
    </dialog>
  )
}

/** O que já é seu e bate com a busca (sem acento nem maiúscula). */
export type Meu = { id: string; titulo: string; sub: string; capa: React.ReactNode }
const simples = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function NaLista({ q, meus, abrir }: { q: string; meus: Meu[]; abrir: (id: string) => void }) {
  const b = simples(q.trim())
  const achei = b.length < 2 ? [] : meus.filter(m => simples(`${m.titulo} ${m.sub}`).includes(b)).slice(0, 6)
  if (!achei.length) return null
  return <><h3 className="bm-sec">Na sua lista</h3>
    {achei.map(m => <button key={m.id} type="button" className="bm-item bm-res bm-meu" onClick={() => abrir(m.id)}>{m.capa}<span className="t"><b>{m.titulo}</b><small>{m.sub}</small></span><span className="bm-abrir">Abrir</span></button>)}
    <h3 className="bm-sec">Adicionar</h3></>
}

type Resposta<T> = { erro?: string; achados?: T[]; mais?: boolean }

export function BuscaModal<T>({ titulo, placeholder, fechar, buscar, chave, linha, filtros, rodape, dica, meus, abrir }: {
  titulo: string; placeholder: string; fechar: () => void
  buscar: (q: string, pagina: number, filtro: string) => Promise<Resposta<T>>
  chave: (x: T) => string; linha: (x: T) => React.ReactNode
  filtros?: [string, string][]; rodape?: React.ReactNode; dica?: string
  meus: Meu[]; abrir: (id: string) => void
}) {
  const [texto, setTexto] = useState('')
  const [filtro, setFiltro] = useState(filtros?.[0][0] ?? '')
  const [itens, setItens] = useState<T[]>([])
  const [pagina, setPagina] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const [q, setQ] = useState('')
  const versao = useRef(0), carregando = useRef(false)
  const fim = useRef<HTMLDivElement>(null)

  const carregar = async (busca: string, f: string, p: number) => {
    if (carregando.current) return
    carregando.current = true
    const v = versao.current
    const r = await buscar(busca, p, f).catch(() => ({ erro: 'Sem conexão.' }) as Resposta<T>)
    carregando.current = false
    if (v !== versao.current) return
    if (r.erro) { setErro(r.erro); setPagina(null); return }
    const novos = r.achados ?? []
    setItens(xs => {
      const vistos = new Set(p === 1 ? [] : xs.map(chave))
      return [...(p === 1 ? [] : xs), ...novos.filter(x => !vistos.has(chave(x)))]
    })
    setPagina(r.mais && novos.length ? p + 1 : null)
  }
  const nova = (busca: string, f: string) => {
    if (busca.trim().length < 2) return
    versao.current++; carregando.current = false
    setQ(busca.trim()); setErro(''); setItens([]); setPagina(1)
    void carregar(busca.trim(), f, 1)
  }
  useAoDigitar(texto, t => nova(t, filtro), [], 2, 300)
  useEffect(() => {
    const el = fim.current; if (!el || pagina == null || pagina === 1) return
    const o = new IntersectionObserver(es => es[0].isIntersecting && void carregar(q, filtro, pagina), { rootMargin: '300px' })
    o.observe(el); return () => o.disconnect()
  }) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ModalCentral titulo={titulo} fechar={fechar}>
      <label className="bm-campo"><Search size={20} /><input autoFocus value={texto} onChange={e => setTexto(e.target.value)} placeholder={placeholder} aria-label={titulo} /></label>
      {filtros && <div className="bm-filtros" role="group" aria-label="Tipo">{filtros.map(([id, nome]) =>
        <button key={id} type="button" aria-pressed={filtro === id} onClick={() => { setFiltro(id); if (q) nova(q, id) }}>{nome}</button>)}</div>}
      <div className="bm-lista">
        {!q && <p className="bm-dica">{dica ?? 'Comece a escrever: os resultados aparecem sozinhos.'}</p>}
        <NaLista q={texto} meus={meus} abrir={abrir} />
        {itens.map(x => <div key={chave(x)} className="bm-item">{linha(x)}</div>)}
        {erro && <p className="bm-dica">{erro}</p>}
        {q && !erro && pagina != null && <div ref={fim} className="bm-carregando"><i /><i /><i /></div>}
        {q && !erro && pagina == null && !itens.length && <p className="bm-dica">Nada achado para “{q}”.</p>}
      </div>
      {rodape && <div className="bm-rodape">{rodape}</div>}
    </ModalCentral>
  )
}
