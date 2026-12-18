'use client'
// Música (fase 12): a sala é o fundo da página inteira e as funções ficam por cima, em painéis de vidro.
// No PC, a cena 3D (vitrola, prateleiras); no iPhone, a mesma sala desenhada em 2D.
// Modos: Sala (Spotify: playlists, álbuns, fila e aparelhos; tocando agora; minha coleção; por humor), Trocas e Buscar.
// O Spotify toca pelo som global (som.tsx): a música continua quando você sai da página.
import { useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { Disc3, ExternalLink, Library, Link2, ListMusic, Music, Pause, Play, Plus, Repeat2, Search, SkipBack, Sparkles, SkipForward, Smartphone, Speaker, Laptop, Volume2 } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
import { BotaoNovo, MenuMais } from '../topo'
import { useSom, useRelogio, mmss, posAgora, type Aparelho, type ItemSp } from './som'
import type { AlbumSp, FaixaSp } from '@/lib/spotify'
import { itemSp } from '@/lib/spotify-itens'
import { Dialogo, useRodar } from '../mundo-comum'
import { Capa, Estados, Estrelas, Indicacao, nomeDe, type PessoaMin } from '../cultura-comum'
import { PlaylistPorHumor } from '../cultura-ia'
import { TrocasDono, type RecDono } from './trocas-dono'
import type { Amigo, Comentario } from '@/lib/trocas'
import { BuscaMusica } from './busca'
import { adicionarAlbum, adicionarFaixa, alterarAlbum, apagarMusica, importarBiblioteca, lerBiblioteca, procurarMusica } from './acoes'
import './sala.css'

const Vitrola3D = dynamic(() => import('./vitrola3d'), { ssr: false, loading: () => <div className="mv-3d carregando">Montando a sala…</div> })

export type Album = { id: string; spotify_id: string | null; titulo: string; artista: string; ano: number | null; capa: string | null; servico: 'spotify' | 'ytmusic'; link: string | null; estado: 'ouvir' | 'ouvindo' | 'ouvi'; nota: number | null; indicou_id: string | null; indicado_para: string[]; ouvido_em?: string | null }
export type Faixa = { id: string; spotify_id?: string | null; titulo: string; artista: string; capa: string | null; servico: 'spotify' | 'ytmusic'; link: string | null }
type Sp = { chave: boolean; conectado: boolean; dias: number | null; retorno: string | null }
type Modo = 'sala' | 'sug' | 'trocas' | 'busca'
const ESTADOS: [Album['estado'], string, string][] = [['ouvir', 'Para ouvir', '#5b8cff'], ['ouvindo', 'Ouvindo', '#d38bff'], ['ouvi', 'Ouvi', '#34d27f']]
const NOME_SERVICO = { spotify: 'Spotify', ytmusic: 'YouTube Music' }
export const linkMusica = (x: { servico: 'spotify' | 'ytmusic'; link: string | null; titulo: string; artista: string }) =>
  x.link ?? (x.servico === 'ytmusic' ? `https://music.youtube.com/search?q=${encodeURIComponent(`${x.titulo} ${x.artista}`)}` : `https://open.spotify.com/search/${encodeURIComponent(`${x.titulo} ${x.artista}`)}`)
const uriDe = (x: Album) => x.servico === 'spotify' && x.spotify_id ? `spotify:album:${x.spotify_id}` : null

export function TelaMusica({ abrir, novo, albuns, faixas, pessoas, spotify, trocas, abaInicial }: { abrir: string | null; novo: boolean; albuns: Album[]; faixas: Faixa[]; pessoas: PessoaMin[]; spotify: Sp; trocas: { amigos: Amigo[]; recs: RecDono[]; comentarios: Comentario[] }; abaInicial: Modo }) {
  const som = useSom()
  const { rodar } = useRodar()
  const [modo, setModo] = useState<Modo>(abaInicial)
  const [sel, setSel] = useState<string | null>(abrir ?? albuns.find(a => a.estado === 'ouvindo')?.id ?? albuns[0]?.id ?? null)
  const [detalhe, setDetalhe] = useState<string | null>(abrir)
  const [criando, setCriando] = useState(novo)
  const [biblioteca, setBiblioteca] = useState(false)
  const [tresD, setTresD] = useState(false)
  useEffect(() => { const m = matchMedia('(pointer: fine) and (min-width: 900px)'); const f = () => setTresD(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])

  const a = albuns.find(x => x.id === sel)
  const novas = trocas.recs.filter(r => !r.de_mim && !r.ouvida_em).length + trocas.comentarios.filter(c => !c.de_mim && !c.lido_em).length
  const ano = new Date().getFullYear()
  const ouvidosAno = albuns.filter(x => x.estado === 'ouvi' && x.ouvido_em?.startsWith(String(ano))).length
  const quero = albuns.filter(x => x.estado === 'ouvir').length
  const discos = useMemo(() => [...albuns].sort((x, y) => ['ouvindo', 'ouvir', 'ouvi'].indexOf(x.estado) - ['ouvindo', 'ouvir', 'ouvi'].indexOf(y.estado) || (y.nota ?? 0) - (x.nota ?? 0)), [albuns])
  const vencendo = spotify.conectado && (spotify.dias ?? 0) > 150
  const tocandoEste = Boolean(a && som.tocando && som.tocando.albumUri === uriDe(a))
  const girando = Boolean(som.tocando && !som.tocando.pausado)

  const tocarAlbum = async (x: Album) => {
    const uri = uriDe(x)
    if (!uri || !spotify.conectado) { window.open(linkMusica(x), '_blank', 'noopener'); return }
    if (som.tocando && som.tocando.albumUri === uri) { void som.alternar(); return }
    if (await som.tocar(uri) && x.estado === 'ouvir') rodar(() => alterarAlbum(x.id, { estado: 'ouvindo' }))
  }
  // A música que toca em qualquer aparelho vira o disco da vitrola, se o álbum estiver na coleção.
  const tocandoUri = som.tocando?.albumUri
  useEffect(() => { const x = albuns.find(y => uriDe(y) === tocandoUri); if (x) setSel(x.id) }, [tocandoUri]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className={`ms ms-${modo}`} style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
      <div className="ms-fundo" aria-hidden={!tresD}>
        {tresD ? <Vitrola3D discos={discos.map(x => ({ id: x.id, titulo: x.titulo, artista: x.artista, capa: x.capa }))} sel={a ? { id: a.id, titulo: a.titulo, artista: a.artista, capa: a.capa } : null}
          girando={girando && tocandoEste} escolher={setSel} alternar={() => a && void tocarAlbum(a)}
          progresso={() => som.tocando && tocandoEste && som.tocando.dur ? posAgora(som.tocando) / som.tocando.dur : 0}
          ir={pr => { if (som.tocando?.dur) void som.ir(pr * som.tocando.dur) }}
          tocarDisco={id => { const x = albuns.find(y => y.id === id); setSel(id); if (x) void tocarAlbum(x) }} />
          : <Sala2D discos={discos} girando={girando} capa={som.tocando?.capa ?? a?.capa ?? null} />}
        <div className={`ms-sombra${modo === 'sala' ? '' : ' forte'}`} />
      </div>

      <div className="ms-cima">
        <header className="ms-cab">
          <div>
            <h1 className="titulo ms-tit">Música</h1>
            <nav className="ms-modos" aria-label="Modos">
              {([['sala', 'Sala', Disc3], ['sug', 'Sugestões', Sparkles], ['trocas', 'Trocas', Repeat2], ['busca', 'Buscar', Search]] as const).map(([id, nome, I]) =>
                <button key={id} aria-pressed={modo === id} onClick={() => setModo(id)}><I size={17} />{nome}{id === 'trocas' && novas > 0 && <em>{novas}</em>}</button>)}
            </nav>
          </div>
          <div className="ms-placar">
            <span><b>{albuns.length}</b>álbuns</span>
            <span><b>{ouvidosAno}</b>ouvidos em {ano}</span>
            <span><b>{quero}</b>quero ouvir</span>
          </div>
          <div className="ms-acoes">
            {spotify.conectado && <MenuMais itens={[{ nome: 'Trazer álbuns salvos do Spotify', icone: Library, onClick: () => setBiblioteca(true) }, { nome: 'Conectar o Spotify de novo', icone: Link2, onClick: () => { location.href = '/api/spotify/conectar' } }]} />}
            <BotaoNovo nome="Álbum ou música" onClick={() => setCriando(true)} />
          </div>
        </header>

        {spotify.retorno === 'ok' && <p className="ms-aviso">Spotify conectado. Suas playlists e álbuns já aparecem no painel da esquerda.</p>}
        {spotify.retorno === 'erro' && <p className="ms-aviso">O Spotify não liberou o acesso. Tente de novo.</p>}
        {vencendo && <p className="ms-aviso">A conexão com o Spotify vale 6 meses e está acabando. <a href="/api/spotify/conectar"><b>Conectar de novo</b></a></p>}
        {som.erro && <p className="ms-aviso">{som.erro.texto}{som.erro.reconectar && <> <a href="/api/spotify/conectar"><b>Conectar de novo</b></a></>} <button onClick={som.limparErro}>ok</button></p>}

        {modo === 'sala' && <div className="ms-grade">
          <section className="ms-vidro ms-esq">
            {spotify.conectado ? <PainelSpotify colecao={albuns} />
              : <div className="ms-conectar"><Music size={28} /><b>Conecte o Spotify</b><p>Para ver suas playlists, álbuns, fila e aparelhos, e tocar daqui (no PC, com Premium) ou controlar o app no iPhone.</p>
                {spotify.chave ? <a className="botao" href="/api/spotify/conectar"><Link2 size={16} /> Conectar</a> : <small>O Spotify ainda não está ligado no servidor.</small>}</div>}
          </section>

          <div className="ms-meio">
            {a && <div className="ms-vidro ms-prato">
              <Capa img={a.capa} titulo={a.titulo} sub={a.artista} forma="q" />
              <span className="ms-pt"><small>Na vitrola · {ESTADOS.find(e => e[0] === a.estado)![1]}</small><b>{a.titulo}</b><small>{a.artista}{a.ano ? ` · ${a.ano}` : ''}{nomeDe(pessoas, a.indicou_id) ? ` · de ${nomeDe(pessoas, a.indicou_id)}` : ''}</small></span>
              <span className="ms-pb">
                {uriDe(a) && spotify.conectado ? <button className="ms-btn ms-cor" onClick={() => void tocarAlbum(a)}>{tocandoEste && girando ? <><Pause size={15} /> Pausar</> : <><Play size={15} /> {tocandoEste ? 'Continuar' : 'Tocar'}</>}</button>
                  : <a className="ms-btn ms-cor" href={linkMusica(a)} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Abrir</a>}
                <button className="ms-btn" onClick={() => setDetalhe(a.id)}>Nota</button>
              </span>
            </div>}
            {som.tocando ? <Agora /> : spotify.conectado && <div className="ms-vidro ms-agora vazio"><Disc3 size={22} /><span>Nada tocando agora. Escolha uma playlist ou um disco.</span></div>}
          </div>

          <div className="ms-dir">
            <Colecao albuns={albuns} faixas={faixas} sel={sel} escolher={id => setSel(id)} abrir={setDetalhe} />
            <div className="ms-vidro ms-humor"><PlaylistPorHumor /></div>
          </div>
        </div>}

        {modo === 'sug' && <section className="ms-vidro ms-central"><Sugestoes tipo="musica" /></section>}
        {modo === 'trocas' && <section className="ms-vidro ms-central"><TrocasDono amigos={trocas.amigos} recs={trocas.recs} comentarios={trocas.comentarios} /></section>}
        {modo === 'busca' && <section className="ms-vidro ms-central"><BuscaMusica albuns={albuns} conectado={spotify.conectado} chave={spotify.chave} /></section>}
      </div>

      {detalhe && albuns.find(x => x.id === detalhe) && <DetalheAlbum a={albuns.find(x => x.id === detalhe)!} pessoas={pessoas} fechar={() => setDetalhe(null)} tocar={spotify.conectado ? x => void tocarAlbum(x) : undefined} />}
      {criando && <Adicionar temSp={spotify.chave} fechar={() => setCriando(false)} />}
      {biblioteca && <Biblioteca fechar={() => setBiblioteca(false)} />}
    </main>
  )
}

/** A sala do iPhone (e do PC sem 3D): parede verde, capas na parede, aparador e a vitrola. */
function Sala2D({ discos, girando, capa }: { discos: Album[]; girando: boolean; capa: string | null }) {
  return (
    <div className="ms-2d">
      <div className="parede" /><div className="chao" />
      <div className="discos">{Array.from({ length: 12 }, (_, i) => { const d = discos[i]
        return <span key={i} style={{ '--h': d ? [...d.titulo].reduce((t, c) => t + c.charCodeAt(0), 0) % 360 : i * 30 } as React.CSSProperties}>{d?.capa && <img src={d.capa} alt="" loading="lazy" />}</span> })}</div>
      <div className="aparador" />
      <div className="vitrola"><div className={`prato${girando ? ' gira' : ''}`}><span>{capa && <img src={capa} alt="" />}</span></div><i className="braco" /></div>
      <div className="luz" />
    </div>
  )
}

/** Tocando agora: faixa, tempo e controles (no aparelho que estiver tocando). */
function Agora() {
  const som = useSom()
  const t = som.tocando!
  const pos = useRelogio(t)
  const [fila, setFila] = useState(false)
  return (
    <div className="ms-vidro ms-agora">
      <span className="cp">{t.capa ? <img src={t.capa} alt="" /> : <Disc3 />}</span>
      <div className="meio">
        <b>{t.faixa}</b><small>{t.artista}{t.album ? ` · ${t.album}` : ''} · <em>{t.aparelho}</em></small>
        <div className="tempo"><small>{mmss(pos)}</small>
          <input type="range" min={0} max={t.dur} value={pos} onChange={e => void som.ir(Number(e.target.value))} aria-label="Posição na música" style={{ '--p': `${t.dur ? pos / t.dur * 100 : 0}%` } as React.CSSProperties} />
          <small>{mmss(t.dur)}</small></div>
        <div className="ctl">
          <button onClick={() => void som.anterior()} aria-label="Anterior"><SkipBack size={18} /></button>
          <button className="g" onClick={() => void som.alternar()} aria-label={t.pausado ? 'Tocar' : 'Pausar'}>{t.pausado ? <Play size={20} /> : <Pause size={20} />}</button>
          <button onClick={() => void som.proxima()} aria-label="Próxima"><SkipForward size={18} /></button>
          <button onClick={() => setFila(f => !f)} aria-pressed={fila} aria-label="Fila"><ListMusic size={18} /></button>
          {t.aqui && <label className="vol"><Volume2 size={16} /><input type="range" min={0} max={1} step={.05} defaultValue={.7} onChange={e => void som.volume(Number(e.target.value))} aria-label="Volume" /></label>}
        </div>
        {fila && <div className="fila-curta"><Fila curta /></div>}
      </div>
    </div>
  )
}

type AbaSp = 'playlists' | 'albuns' | 'fila' | 'aparelhos'
function PainelSpotify({ colecao }: { colecao: Album[] }) {
  const som = useSom()
  const [aba, setAba] = useState<AbaSp>('playlists')
  return <>
    <div className="ms-abas">{([['playlists', 'Playlists'], ['albuns', 'Álbuns'], ['fila', 'Fila'], ['aparelhos', 'Aparelhos']] as const).map(([id, n]) =>
      <button key={id} aria-pressed={aba === id} onClick={() => setAba(id)}>{n}</button>)}</div>
    <div className="ms-rolar">
      {aba === 'playlists' && (som.playlists ? <ListaSp caminho="/me/playlists" chave="playlists" /> : <p className="ms-suave">Para ver as playlists, o Spotify precisa de uma permissão nova. <a href="/api/spotify/conectar"><b>Conectar de novo</b></a></p>)}
      {aba === 'albuns' && <ListaSp caminho="/me/albums" chave="albuns" colecao={colecao} />}
      {aba === 'fila' && <Fila />}
      {aba === 'aparelhos' && <Aparelhos />}
    </div>
  </>
}

/** Playlists ou álbuns salvos do Spotify, 50 por vez, carregando mais ao chegar no fim. Tocar toca no aparelho certo. */
function ListaSp({ caminho, chave, colecao }: { caminho: string; chave: string; colecao?: Album[] }) {
  const som = useSom()
  const { rodar, ocupado } = useRodar()
  const [itens, setItens] = useState<ItemSp[]>([])
  const [prox, setProx] = useState<number | null>(0)
  const [erro, setErro] = useState('')
  const carregando = useRef(false)
  const fim = useRef<HTMLDivElement>(null)
  const tenho = new Set((colecao ?? []).map(x => x.spotify_id))
  const mais = async () => {
    if (carregando.current || prox == null) return
    carregando.current = true
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const j = await som.api<{ items: any[]; next: string | null }>(`${caminho}?limit=50&offset=${prox}`)
      const novos = (j?.items ?? []).map(x => (x.album ? { ...x.album } : x)).map(x => ({ ...x, type: x.type ?? (chave === 'albuns' ? 'album' : 'playlist') }))
      setItens(v => { const ja = new Set(v.map(x => x.uri)); return [...v, ...novos.map(itemSp).filter((x): x is ItemSp => Boolean(x) && !ja.has(x!.uri))] })
      setProx(j?.next ? prox + 50 : null)
    } catch (e) { setErro((e as Error).message); setProx(null) } finally { carregando.current = false }
  }
  useEffect(() => { void mais() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = fim.current; if (!el) return
    const o = new IntersectionObserver(es => es[0].isIntersecting && void mais(), { rootMargin: '200px' })
    o.observe(el); return () => o.disconnect()
  })
  return <>
    {itens.map(x => { const naColecao = tenho.has(x.id), tocando = som.tocando?.contexto === x.uri || som.tocando?.albumUri === x.uri
      return <div key={x.uri} className={`ms-it${tocando ? ' on' : ''}`}>
        <button className="cp" onClick={() => void som.tocar(x.uri)} aria-label={`Tocar ${x.nome}`}>{x.capa ? <img src={x.capa} alt="" loading="lazy" /> : <Disc3 />}<i><Play size={14} /></i></button>
        <span className="ms-tx"><b>{x.nome}</b><small>{x.sub}</small></span>
        {x.tipo === 'album' && !naColecao && <button className="ms-mini" title="Pôr na coleção" disabled={ocupado} onClick={() => rodar(() => adicionarAlbum({ spotify_id: x.id, titulo: x.nome, artista: x.artista ?? x.sub, ano: x.ano ?? null, capa: x.capa, link: x.link, servico: 'spotify', estado: 'ouvi' }), `${x.nome} entrou na coleção.`)}><Plus size={14} /></button>}
      </div> })}
    {erro && <p className="ms-suave">{erro}</p>}
    {!erro && prox != null && <div ref={fim} className="ms-carreg"><i /><i /><i /></div>}
    {!erro && prox == null && !itens.length && <p className="ms-suave">Nada por aqui ainda.</p>}
  </>
}

function Fila({ curta }: { curta?: boolean }) {
  const som = useSom()
  const [fila, setFila] = useState<ItemSp[] | null>(null)
  const [erro, setErro] = useState('')
  const uri = som.tocando?.uri
  useEffect(() => { som.fila().then(f => { setFila(f); setErro('') }).catch(e => setErro((e as Error).message)) }, [uri]) // eslint-disable-line react-hooks/exhaustive-deps
  if (erro) return <p className="ms-suave">{erro}</p>
  if (!fila) return <div className="ms-carreg"><i /><i /><i /></div>
  if (!som.tocando) return <p className="ms-suave">A fila aparece quando algo está tocando.</p>
  return <>{(curta ? fila.slice(0, 5) : fila).map((x, i) => <div key={`${x.uri}${i}`} className="ms-it"><span className="cp">{x.capa ? <img src={x.capa} alt="" loading="lazy" /> : <Disc3 />}</span><span className="ms-tx"><b>{x.nome}</b><small>{x.sub}</small></span><small className="n">{i + 1}</small></div>)}
    {!fila.length && <p className="ms-suave">Fila vazia: depois desta, o Spotify segue o álbum ou a playlist.</p>}</>
}

const ICONE_AP: Record<string, typeof Laptop> = { Computer: Laptop, Smartphone, Speaker }
function Aparelhos() {
  const som = useSom()
  const [lista, setLista] = useState<Aparelho[] | null>(null)
  const [erro, setErro] = useState('')
  const ler = () => som.aparelhos().then(l => { setLista(l); setErro('') }).catch(e => setErro((e as Error).message))
  useEffect(() => { void ler() }, [som.tocando?.aparelho]) // eslint-disable-line react-hooks/exhaustive-deps
  if (erro) return <p className="ms-suave">{erro}</p>
  if (!lista) return <div className="ms-carreg"><i /><i /><i /></div>
  const temAqui = lista.some(d => d.name === 'Nucleus')
  return <>
    {som.pc && !temAqui && <button className="ms-it ap" onClick={() => void som.transferir('aqui').then(() => ler())}><span className="cp"><Laptop size={18} /></span><span className="ms-tx"><b>Este PC (Nucleus)</b><small>tocar aqui no navegador · Premium</small></span></button>}
    {lista.map(d => { const I = ICONE_AP[d.type] ?? Speaker
      return <button key={d.id} className={`ms-it ap${d.is_active ? ' on' : ''}`} onClick={() => !d.is_active && void som.transferir(d.id).then(() => ler())}>
        <span className="cp"><I size={18} /></span><span className="ms-tx"><b>{d.name === 'Nucleus' ? 'Este PC (Nucleus)' : d.name}</b><small>{d.is_active ? 'tocando aqui' : 'tocar neste aparelho'}</small></span></button> })}
    {!lista.length && !som.pc && <p className="ms-suave">Nenhum aparelho aberto. Abra o Spotify no iPhone e ele aparece aqui.</p>}
    <p className="ms-suave">No iPhone, o Nucleus controla o app do Spotify; tocar dentro do navegador só funciona no PC.</p>
  </>
}

type AbaCol = 'todos' | 'ouvir' | 'ouvindo' | 'fav' | 'musicas'
function Colecao({ albuns, faixas, sel, escolher, abrir }: { albuns: Album[]; faixas: Faixa[]; sel: string | null; escolher: (id: string) => void; abrir: (id: string) => void }) {
  const som = useSom()
  const [aba, setAba] = useState<AbaCol>('todos')
  const [q, setQ] = useState('')
  const filtra = (x: { titulo: string; artista: string }) => !q || `${x.titulo} ${x.artista}`.toLowerCase().includes(q.toLowerCase())
  const lista = albuns.filter(x => (aba === 'todos' || (aba === 'fav' ? (x.nota ?? 0) >= 4 : x.estado === aba)) && filtra(x))
  return (
    <section className="ms-vidro ms-col">
      <div className="ms-col-cab"><h2 className="titulo">Minha coleção</h2><label className="ms-q"><Search size={14} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar na coleção" /></label></div>
      <div className="ms-abas">{([['todos', 'Todos'], ['ouvir', 'Quero ouvir'], ['ouvindo', 'Ouvindo'], ['fav', 'Favoritos'], ['musicas', 'Músicas']] as const).map(([id, n]) =>
        <button key={id} aria-pressed={aba === id} onClick={() => setAba(id)}>{n}</button>)}</div>
      <div className="ms-rolar">
        {aba !== 'musicas' ? <div className="ms-capas">{lista.map(x => <button key={x.id} className={x.id === sel ? 'sel' : ''} onClick={() => x.id === sel ? abrir(x.id) : escolher(x.id)} title={`${x.titulo} · ${x.artista}`}>
          <Capa img={x.capa} titulo={x.titulo} sub={x.artista} forma="q" />{x.estado === 'ouvir' && <em>quero</em>}{x.nota ? <small>{'★'.repeat(x.nota)}</small> : null}</button>)}
          {!lista.length && <p className="ms-suave">{albuns.length ? 'Nada aqui.' : 'Coleção vazia. Busque um álbum ou traga os salvos do Spotify.'}</p>}</div>
          : <>{faixas.filter(filtra).map(f => <FaixaLinha key={f.id} f={f} tocar={som.conectado && f.servico === 'spotify' && f.spotify_id ? () => void som.tocar(`spotify:track:${f.spotify_id}`) : undefined} />)}
            {!faixas.length && <p className="ms-suave">Nenhuma música avulsa. Na busca, "Guardar" numa música.</p>}</>}
      </div>
    </section>
  )
}

function FaixaLinha({ f, tocar }: { f: Faixa; tocar?: () => void }) {
  const { rodar } = useRodar()
  return <div className="ms-it">
    <button className="cp" onClick={tocar ?? (() => window.open(linkMusica(f), '_blank', 'noopener'))} aria-label={`Tocar ${f.titulo}`}>{f.capa ? <img src={f.capa} alt="" loading="lazy" /> : <Disc3 />}<i><Play size={14} /></i></button>
    <span className="ms-tx"><b>{f.titulo}</b><small>{f.artista} · {NOME_SERVICO[f.servico]}</small></span>
    <button className="ms-mini" title="Tirar" onClick={() => rodar(() => apagarMusica('faixas', f.id))}>×</button>
  </div>
}

function DetalheAlbum({ a, pessoas, fechar, tocar }: { a: Album; pessoas: PessoaMin[]; fechar: () => void; tocar?: (a: Album) => void }) {
  const { rodar } = useRodar()
  const muda = (m: Parameters<typeof alterarAlbum>[1]) => rodar(() => alterarAlbum(a.id, m))
  return (
    <Dialogo titulo={a.titulo} fechar={fechar}>
      <div className="cu-det"><Capa img={a.capa} titulo={a.titulo} sub={a.artista} forma="q" />
        <div><h3>{a.titulo}</h3><p>{a.artista}{a.ano ? ` · ${a.ano}` : ''}</p><div className="cu-rot">Estado</div><Estados opcoes={ESTADOS} valor={a.estado} aoMudar={estado => muda({ estado })} /><div className="cu-rot">Nota</div><Estrelas nota={a.nota} aoMudar={nota => muda({ nota })} /></div></div>
      <div className="mu-bloco"><Indicacao pessoas={pessoas} indicou={a.indicou_id} para={a.indicado_para} aoMudar={v => muda({ indicou_id: v.indicou, indicado_para: v.para })} /></div>
      <div className="mu-acoes">
        {tocar && uriDe(a) && <button className="botao" onClick={() => { tocar(a); fechar() }}><Play size={16} /> Tocar</button>}
        <a className={`botao${tocar && uriDe(a) ? ' secundario' : ''}`} href={linkMusica(a)} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Abrir no {NOME_SERVICO[a.servico]}</a>
        <button className="botao secundario" onClick={() => confirm(`Tirar "${a.titulo}" da coleção?`) && rodar(() => apagarMusica('albuns', a.id), 'Tirado.', fechar)}>Apagar</button></div>
    </Dialogo>
  )
}

function Adicionar({ temSp, fechar }: { temSp: boolean; fechar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [q, setQ] = useState('')
  const [achou, setAchou] = useState<{ albuns: AlbumSp[]; faixas: FaixaSp[] } | null>(null)
  const [manual, setManual] = useState(!temSp)
  const [m, setM] = useState({ titulo: '', artista: '', servico: 'spotify' as 'spotify' | 'ytmusic', tipo: 'album' as 'album' | 'faixa' })
  const procurar = async () => { const r = await procurarMusica(q); if (r.erro) { avisar(r.erro); setManual(true) } else setAchou({ albuns: r.albuns ?? [], faixas: r.faixas ?? [] }) }
  return (
    <Dialogo titulo="Adicionar música" fechar={fechar}>
      {!manual ? <>
        <form onSubmit={e => { e.preventDefault(); void procurar() }} style={{ display: 'flex', gap: 8 }}><label className="cu-busca" style={{ flex: 1 }}><Search size={16} /><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar no Spotify" aria-label="Buscar no Spotify" /></label><button className="botao">Buscar</button></form>
        {achou && <div className="mu-bloco">
          {achou.albuns.map(x => <div key={x.spotify_id} className="cu-res"><Capa img={x.capa} titulo={x.titulo} forma="q" /><span><b>{x.titulo}</b><small>{x.artista} · {x.ano ?? '—'} · álbum</small></span>
            <span className="mu-chips">{([['ouvir', 'Para ouvir'], ['ouvi', 'Ouvi']] as const).map(([e, n]) => <button key={e} className="mu-chip" disabled={ocupado} onClick={() => rodar(() => adicionarAlbum({ ...x, servico: 'spotify', estado: e }), `${x.titulo} entrou na coleção.`)}>{n}</button>)}</span></div>)}
          {achou.faixas.map(x => <div key={x.spotify_id} className="cu-res"><Capa img={x.capa} titulo={x.titulo} forma="q" /><span><b>{x.titulo}</b><small>{x.artista} · música</small></span>
            <button className="mu-chip" disabled={ocupado} onClick={() => rodar(() => adicionarFaixa({ ...x, servico: 'spotify' }), `${x.titulo} guardada.`)}>Guardar</button></div>)}
          {!achou.albuns.length && !achou.faixas.length && <p className="mu-suave">Nada achado.</p>}
        </div>}
      </> : <div className="mu-bloco">
        <div className="mu-chips">{([['album', 'Álbum'], ['faixa', 'Música avulsa']] as const).map(([id, n]) => <button key={id} className="mu-chip" aria-pressed={m.tipo === id} onClick={() => setM({ ...m, tipo: id })}>{n}</button>)}</div>
        <label className="mu-campo"><span>Título</span><input value={m.titulo} onChange={e => setM({ ...m, titulo: e.target.value })} /></label>
        <label className="mu-campo"><span>Artista</span><input value={m.artista} onChange={e => setM({ ...m, artista: e.target.value })} /></label>
        <div className="mu-chips" style={{ marginTop: 10 }}>{(['spotify', 'ytmusic'] as const).map(s => <button key={s} className="mu-chip" aria-pressed={m.servico === s} onClick={() => setM({ ...m, servico: s })}>{NOME_SERVICO[s]}</button>)}</div>
        <div className="mu-acoes"><button className="botao" disabled={ocupado || !m.titulo.trim()} onClick={() => rodar(() => m.tipo === 'album'
          ? adicionarAlbum({ spotify_id: null, titulo: m.titulo, artista: m.artista, ano: null, capa: null, link: null, servico: m.servico, estado: 'ouvir' })
          : adicionarFaixa({ spotify_id: null, titulo: m.titulo, artista: m.artista, capa: null, link: null, servico: m.servico }), 'Guardado.', fechar)}>Salvar</button></div>
      </div>}
      <div className="mu-acoes"><button className="botao secundario" onClick={() => setManual(!manual)}>{manual && temSp ? 'Buscar no Spotify' : 'Cadastrar à mão'}</button></div>
      {!temSp && <p className="mu-suave">A busca do Spotify ainda não está ligada. Por enquanto, cadastre à mão; "Abrir" procura o título no serviço.</p>}
    </Dialogo>
  )
}

function Biblioteca({ fechar }: { fechar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [lista, setLista] = useState<AlbumSp[] | null>(null)
  const [marcados, setMarcados] = useState<Set<string>>(new Set())
  const [estado, setEstado] = useState<Album['estado']>('ouvi')
  const carregar = async () => { const r = await lerBiblioteca(); if (r.erro) avisar(r.erro); else { setLista(r.albuns ?? []); setMarcados(new Set((r.albuns ?? []).map(a => a.spotify_id))) } }
  return (
    <Dialogo titulo="Biblioteca do Spotify" fechar={fechar}>
      {!lista ? <button className="botao" onClick={() => void carregar()}>Buscar meus álbuns salvos</button> : <>
        <p className="mu-suave">{lista.length} álbuns ainda fora do Nucleus. Desmarque os que não quiser.</p>
        <div className="cu-rot">Entram como</div><Estados opcoes={ESTADOS} valor={estado} aoMudar={setEstado} />
        <div className="mu-bloco" style={{ maxHeight: 320, overflow: 'auto' }}>{lista.map(a => <label key={a.spotify_id} className="mu-linha"><input type="checkbox" checked={marcados.has(a.spotify_id)} onChange={() => setMarcados(s => { const n = new Set(s); n.has(a.spotify_id) ? n.delete(a.spotify_id) : n.add(a.spotify_id); return n })} /><span className="meio"><b>{a.titulo}</b><small>{a.artista}</small></span></label>)}</div>
        <div className="mu-acoes"><button className="botao" disabled={ocupado || !marcados.size} onClick={() => rodar(() => importarBiblioteca(lista.filter(a => marcados.has(a.spotify_id)), estado), 'Álbuns importados.', fechar)}>Importar {marcados.size}</button></div>
      </>}
    </Dialogo>
  )
}
