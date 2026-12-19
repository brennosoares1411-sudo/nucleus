'use client'
// Busca da Música (fase 12): tipos no alto, Melhor resultado com as Músicas ao lado, "Na sua coleção" e Todos os resultados
// em lista, carregando mais ao rolar. Usa a busca do Spotify pelo servidor (não precisa estar conectado para buscar).
import { useEffect, useRef, useState } from 'react'
import { useAoDigitar } from '../ao-digitar'
import { Check, Disc3, ExternalLink, Play, Plus, Search } from 'lucide-react'
import { Capa } from '../cultura-comum'
import { useRodar } from '../mundo-comum'
import { useSom, mmss, type ItemSp } from './som'
import { adicionarAlbum, adicionarFaixa, buscarNoSpotify } from './acoes'
import type { Album } from './tela'

type Tipo = 'tudo' | ItemSp['tipo']
const TIPOS: [Tipo, string][] = [['tudo', 'Tudo'], ['album', 'Álbuns'], ['track', 'Músicas'], ['artist', 'Artistas'], ['playlist', 'Playlists']]
const NOME_TIPO: Record<ItemSp['tipo'], string> = { album: 'Álbum', track: 'Música', artist: 'Artista', playlist: 'Playlist' }
const igual = (a: string, b: string) => a.localeCompare(b, 'pt', { sensitivity: 'base' }) === 0

export function BuscaMusica({ albuns, conectado, chave }: { albuns: Album[]; conectado: boolean; chave: boolean }) {
  const [texto, setTexto] = useState('')
  const pularAuto = useRef<string | null>(null)
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState<Tipo>('tudo')
  const [itens, setItens] = useState<ItemSp[]>([])
  const [topo, setTopo] = useState<{ melhor: ItemSp | null; faixas: ItemSp[] } | null>(null)
  const [offset, setOffset] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const carregando = useRef(false)
  const versao = useRef(0)
  const fim = useRef<HTMLDivElement>(null)
  const [guardados, setGuardados] = useState<Set<string>>(() => new Set(albuns.map(a => a.spotify_id).filter(Boolean) as string[]))

  const pagina = async (busca: string, t: Tipo, de: number) => {
    if (carregando.current) return
    carregando.current = true
    const v = versao.current
    const tipos: ItemSp['tipo'][] = t === 'tudo' ? ['album', 'track', 'artist', 'playlist'] : [t]
    const r = await buscarNoSpotify(busca, tipos, de).catch(() => ({ erro: 'Sem conexão.' } as { erro: string }))
    carregando.current = false
    if (v !== versao.current) return
    if ('erro' in r && r.erro) { setErro(r.erro); setOffset(null); return }
    const d = r as Exclude<Awaited<ReturnType<typeof buscarNoSpotify>>, { erro: string }>
    const al = d.albuns ?? [], fx = d.faixas ?? [], ar = d.artistas ?? [], pl = d.playlists ?? []
    // Tudo: intercala os tipos, para a lista não ser só de álbuns no começo.
    const juntos: ItemSp[] = []
    for (let i = 0; i < 10; i++) for (const l of [al, fx, ar, pl]) if (l[i]) juntos.push(l[i])
    if (de === 0 && t === 'tudo') {
      const melhor = ar.find(x => igual(x.nome, busca)) ?? al.find(x => igual(x.nome, busca)) ?? fx.find(x => igual(x.nome, busca)) ?? ar[0] ?? al[0] ?? fx[0] ?? null
      setTopo({ melhor, faixas: fx.slice(0, 4) })
    }
    setItens(v0 => de === 0 ? juntos : [...v0, ...juntos])
    setOffset(d.mais && juntos.length ? de + 10 : null)
  }
  const buscar = (busca: string, t: Tipo) => {
    if (busca.trim().length < 2) return
    versao.current++; carregando.current = false
    setQ(busca); setTipo(t); setErro(''); setItens([]); setTopo(null); setOffset(0)
    void pagina(busca, t, 0)
  }
  useEffect(() => {
    const el = fim.current; if (!el || offset == null || offset === 0) return
    const o = new IntersectionObserver(es => es[0].isIntersecting && void pagina(q, tipo, offset), { rootMargin: '300px' })
    o.observe(el); return () => o.disconnect()
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const naColecao = q ? albuns.filter(a => `${a.titulo} ${a.artista}`.toLowerCase().includes(q.replace(/^artist:"?|"$/g, '').toLowerCase())).slice(0, 6) : []
  const verArtista = (nome: string) => { pularAuto.current = nome; setTexto(nome); buscar(`artist:"${nome}"`, 'album') }
  useAoDigitar(texto, t => { if (pularAuto.current === t) return; pularAuto.current = null; buscar(t, tipo) })

  return (
    <div className="mb">
      <form className="mb-pedido" onSubmit={e => { e.preventDefault(); buscar(texto, tipo) }}>
        <Search size={18} /><input value={texto} onChange={e => setTexto(e.target.value)} placeholder="Artista, álbum, música ou playlist" aria-label="Buscar música" autoFocus />
        <button className="ms-btn ms-cor" disabled={texto.trim().length < 2}>Buscar</button>
      </form>
      <div className="ms-abas mb-tipos">{TIPOS.map(([id, n]) => <button key={id} aria-pressed={tipo === id} onClick={() => q ? buscar(q, id) : setTipo(id)}>{n}</button>)}</div>
      {!chave && <p className="ms-suave">A busca do Spotify ainda não está ligada no servidor. Use "+ Álbum ou música" para cadastrar à mão.</p>}
      {!q && chave && <p className="ms-suave mb-vazio"><Disc3 size={32} />Busque um artista, um disco ou uma música. Dá para tocar{conectado ? '' : ' (depois de conectar o Spotify)'}, guardar na coleção ou abrir no Spotify.</p>}

      {q && tipo === 'tudo' && topo && (topo.melhor || naColecao.length > 0) && <div className="mb-topo">
        {topo.melhor && <div className="mb-melhor">
          <h3 className="mb-sec">Melhor resultado</h3>
          <div className={`mb-card ${topo.melhor.tipo}`}>
            <span className="cp">{topo.melhor.capa ? <img src={topo.melhor.capa} alt="" /> : <Disc3 size={40} />}</span>
            <b>{topo.melhor.nome}</b><small><em>{NOME_TIPO[topo.melhor.tipo]}</em> {topo.melhor.tipo !== 'artist' && topo.melhor.sub}</small>
            <Acoes x={topo.melhor} conectado={conectado} guardados={guardados} guardou={id => setGuardados(s => new Set(s).add(id))} verArtista={verArtista} grande />
          </div>
        </div>}
        <div className="mb-lado">
          {topo.faixas.length > 0 && <><h3 className="mb-sec">Músicas</h3>
            {topo.faixas.map(x => <Linha key={x.uri} x={x} conectado={conectado} guardados={guardados} guardou={id => setGuardados(s => new Set(s).add(id))} verArtista={verArtista} curta />)}</>}
          {naColecao.length > 0 && <><h3 className="mb-sec">Na sua coleção</h3>
            <div className="mb-col">{naColecao.map(a => <span key={a.id} title={`${a.titulo} · ${a.artista}`}><Capa img={a.capa} titulo={a.titulo} sub={a.artista} forma="q" /></span>)}</div></>}
        </div>
      </div>}

      {q && <h3 className="mb-sec">Todos os resultados <small>Spotify</small></h3>}
      <div className="mb-lista">{itens.map(x => <Linha key={x.uri} x={x} conectado={conectado} guardados={guardados} guardou={id => setGuardados(s => new Set(s).add(id))} verArtista={verArtista} />)}</div>
      {erro && <p className="ms-suave">{erro}</p>}
      {q && !erro && offset != null && <div ref={fim} className="ms-carreg"><i /><i /><i /> carregando mais</div>}
      {q && !erro && offset == null && itens.length > 0 && <p className="ms-suave mb-fim">Fim dos resultados.</p>}
      {q && !erro && offset == null && !itens.length && <p className="ms-suave">Nada achado para "{q}".</p>}
    </div>
  )
}

type PropsLinha = { x: ItemSp; conectado: boolean; guardados: Set<string>; guardou: (id: string) => void; verArtista: (n: string) => void; curta?: boolean; grande?: boolean }
function Linha({ x, curta, ...p }: PropsLinha) {
  const som = useSom()
  const tocando = som.tocando?.uri === x.uri || som.tocando?.contexto === x.uri
  return (
    <div className={`mb-l ${x.tipo}${curta ? ' curta' : ''}${tocando ? ' on' : ''}`}>
      <button className="cp" onClick={() => x.tipo === 'artist' ? p.verArtista(x.nome) : p.conectado ? void som.tocar(x.uri) : window.open(x.link, '_blank', 'noopener')} aria-label={x.tipo === 'artist' ? `Álbuns de ${x.nome}` : `Tocar ${x.nome}`}>
        {x.capa ? <img src={x.capa} alt="" loading="lazy" /> : <Disc3 />}{x.tipo !== 'artist' && <i><Play size={14} /></i>}</button>
      <span className="ms-tx"><b>{x.nome}</b><small>{!curta && <em>{NOME_TIPO[x.tipo]}</em>}{x.tipo !== 'artist' || !curta ? ` ${x.sub}` : ''}{x.ano ? ` · ${x.ano}` : ''}</small></span>
      {curta && x.dur ? <small className="dur">{mmss(x.dur)}</small> : null}
      <Acoes x={x} {...p} />
    </div>
  )
}

function Acoes({ x, conectado, guardados, guardou, verArtista, grande }: Omit<PropsLinha, 'curta'>) {
  const som = useSom()
  const { rodar, ocupado } = useRodar()
  const ja = guardados.has(x.id)
  const guardar = () => rodar(async () => {
    const r = x.tipo === 'album'
      ? await adicionarAlbum({ spotify_id: x.id, titulo: x.nome, artista: x.artista ?? x.sub, ano: x.ano ?? null, capa: x.capa, link: x.link, servico: 'spotify', estado: 'ouvir' })
      : await adicionarFaixa({ spotify_id: x.id, titulo: x.nome, artista: x.artista ?? x.sub, capa: x.capa, link: x.link, servico: 'spotify' })
    if (!r.erro) guardou(x.id)
    return r
  }, x.tipo === 'album' ? `${x.nome} entrou em "Quero ouvir".` : `${x.nome} guardada.`)
  return (
    <span className={`mb-ac${grande ? ' grande' : ''}`}>
      {conectado && x.tipo !== 'artist' && grande && <button className="ms-btn ms-cor" onClick={() => void som.tocar(x.uri)}><Play size={15} />Tocar</button>}
      {x.tipo === 'artist' && <button className="ms-btn" onClick={() => verArtista(x.nome)}>Ver álbuns</button>}
      {(x.tipo === 'album' || x.tipo === 'track') && <button className={`ms-btn${ja ? ' ok' : ''}`} disabled={ocupado || ja} onClick={guardar}>{ja ? <><Check size={15} />Guardado</> : <><Plus size={15} />{x.tipo === 'album' ? 'Quero ouvir' : 'Guardar'}</>}</button>}
      {conectado && x.tipo === 'track' && !grande && <button className="ms-btn so-ic" title="Pôr na fila" onClick={() => void som.porNaFila(x.uri)}>+ fila</button>}
      <a className="ms-btn so-ic" href={x.link} target="_blank" rel="noreferrer" title="Abrir no Spotify"><ExternalLink size={15} /></a>
    </span>
  )
}
