'use client'
// Peças da Cultura: pedir sugestões à IA, resumo sem spoiler, capa de playlist, ingresso (filmes) e cartucho (jogos).
import { useState } from 'react'
import { Sparkles, Ticket } from 'lucide-react'
import { resumoSemSpoiler, playlistPorHumor, type Playlist, type Sugestao } from './cultura-ia-acoes'

export function PedirSugestoes({ rotulo, dica, pedir, aoEscolher }: {
  rotulo: string; dica: string; pedir: (p: string) => Promise<{ erro?: string; itens?: Sugestao[] }>; aoEscolher?: (titulo: string) => void
}) {
  const [aberto, setAberto] = useState(false)
  const [p, setP] = useState('')
  const [itens, setItens] = useState<Sugestao[]>([])
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const ir = async () => {
    setOcupado(true); setMsg('')
    const r = await pedir(p).catch(() => ({ erro: 'Sem conexão.', itens: undefined }))
    setOcupado(false)
    if (r.erro) setMsg(r.erro); else { setItens(r.itens ?? []); if (!r.itens?.length) setMsg('Nenhuma ideia nova dessa vez.') }
  }
  if (!aberto) return <button className="pill" onClick={() => setAberto(true)}><Sparkles size={15} />{rotulo}</button>
  return (
    <section className="mu-bloco ia-sug" aria-label={rotulo}>
      <div className="mu-rot">{rotulo}<small>a IA vê só os títulos e notas do que você já registrou aqui</small></div>
      <form className="mu-acoes" onSubmit={e => { e.preventDefault(); void ir() }}>
        <input value={p} onChange={e => setP(e.target.value)} placeholder={dica} aria-label="Pedido" maxLength={200} />
        <button className="botao" disabled={ocupado}><Sparkles size={15} />{ocupado ? 'Pensando…' : 'Sugerir'}</button>
      </form>
      {msg && <p className="dica" role="alert">{msg}</p>}
      {itens.map(i => (
        <div key={i.titulo} className="mu-linha"><div><b>{i.titulo}</b><small> {i.sub}</small><p>{i.motivo}</p></div>
          {aoEscolher && <button className="pill" onClick={() => aoEscolher(i.titulo)}>Procurar</button>}</div>))}
    </section>
  )
}

export function SemSpoiler({ titulo, ate }: { titulo: string; ate: string }) {
  const [txt, setTxt] = useState(''), [ocupado, setOcupado] = useState(false)
  const ir = async () => {
    setOcupado(true)
    const r = await resumoSemSpoiler(titulo, ate).catch(() => ({ erro: 'Sem conexão.', resumo: undefined }))
    setOcupado(false); setTxt(r.resumo ?? r.erro ?? '')
  }
  return <div><button className="pill" onClick={ir} disabled={ocupado}><Sparkles size={15} />{ocupado ? 'Lembrando…' : `Onde parei (resumo até ${ate})`}</button>{txt && <p className="dica">{txt}</p>}</div>
}

/** E: capa desenhada pelo app a partir do nome e das cores que a IA escolheu. */
export function CapaPlaylist({ p }: { p: Playlist }) {
  return (
    <div className="capa-pl" style={{ background: `linear-gradient(135deg, ${p.cores[0]}, ${p.cores[1]})` }} role="img" aria-label={`Capa da playlist ${p.nome}`}>
      <span>{p.nome}</span><i />
    </div>
  )
}
const HUMORES = ['Domingo calmo', 'Foco para estudar', 'Treino pesado', 'Festa', 'Noite de chuva', 'Estrada']
export function PlaylistPorHumor() {
  const [h, setH] = useState(''), [pl, setPl] = useState<Playlist | null>(null), [msg, setMsg] = useState(''), [ocupado, setOcupado] = useState(false)
  const ir = async (humor = h) => {
    setOcupado(true); setMsg(''); setH(humor)
    const r = await playlistPorHumor(humor).catch(() => ({ erro: 'Sem conexão.', playlist: undefined }))
    setOcupado(false)
    if (r.playlist) setPl(r.playlist); else setMsg(r.erro ?? '')
  }
  return (
    <section className="mu-bloco ia-sug">
      <div className="mu-rot">Playlist para o seu humor<small>só os artistas que você avaliou bem vão à IA</small></div>
      <form className="mu-acoes" onSubmit={e => { e.preventDefault(); void ir() }}>
        <input value={h} onChange={e => setH(e.target.value)} placeholder="Ex.: domingo chuvoso, foco para estudar, treino pesado" aria-label="Humor ou ocasião" maxLength={120} />
        <button className="botao" disabled={ocupado}><Sparkles size={15} />{ocupado ? 'Montando…' : 'Montar'}</button>
      </form>
      <div className="mu-chips pl-humores">{HUMORES.map(x => <button key={x} type="button" className="mu-chip" aria-pressed={h === x} disabled={ocupado} onClick={() => void ir(x)}>{x}</button>)}</div>
      {msg && <p className="dica" role="alert">{msg}</p>}
      {pl && <div className="pl-corpo"><CapaPlaylist p={pl} />
        <ol>{pl.faixas.map(f => <li key={f.titulo + f.artista}><a href={`https://open.spotify.com/search/${encodeURIComponent(`${f.titulo} ${f.artista}`)}`} target="_blank" rel="noreferrer"><b>{f.titulo}</b> · {f.artista}</a></li>)}</ol></div>}
    </section>
  )
}

/** E27: canhoto de ingresso para cada filme visto. */
export function Ingresso({ titulo, data, nota, onde, aoAbrir }: { titulo: string; data: string | null; nota: number | null; onde: string | null; aoAbrir: () => void }) {
  return (
    <button className="ingresso" onClick={aoAbrir} aria-label={`Abrir ${titulo}`}>
      <span className="ing-corpo"><small><Ticket size={12} /> {onde ?? 'Cinema'}</small><b>{titulo}</b><em>{data ? data.split('-').reverse().join('/') : 'sem data'}</em></span>
      <span className="ing-pic" aria-hidden />
      <span className="ing-canhoto">{nota ? `${nota}★` : '—'}</span>
    </button>
  )
}

/** E30: cartucho de jogo com etiqueta. */
export function Cartucho({ titulo, ano, onde, cor, aoAbrir }: { titulo: string; ano: number | null; onde: string | null; cor: string; aoAbrir: () => void }) {
  return (
    <button className="cartucho" onClick={aoAbrir} style={{ '--e': cor } as React.CSSProperties} aria-label={`Abrir ${titulo}`}>
      <span className="cart-etq"><b>{titulo}</b><small>{[ano, onde].filter(Boolean).join(' · ')}</small></span>
      <span className="cart-pinos" aria-hidden />
    </button>
  )
}
