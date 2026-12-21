'use client'
// Música: o que você está ouvindo, as playlists e os álbuns do Spotify, a coleção (Para ouvir, Ouvidos) e as músicas avulsas.
// Abas Descobrir (sugestões e playlist por humor) e Trocas. O som é global (som.tsx) e os controles ficam na faixa de baixo (player.tsx).
import { useEffect, useRef, useState } from 'react'
import { Check, Disc3, ExternalLink, Headphones, Library, Link2, ListMusic, Pause, Play, Plus, Trash2, X } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
import { ModalCentral } from '../busca-modal'
import { Cartao, Destaque, Fileira, Notas, PaginaCultura, Sentinela, VerTudo, useRecado, type AcaoCapa } from '../cultura-nova'
import type { ItemMais } from '../topo-acoes'
import { useSom, type ItemSp } from './som'
import type { AlbumSp } from '@/lib/spotify'
import { itemSp } from '@/lib/spotify-itens'
import { Dialogo, useRodar } from '../mundo-comum'
import { Capa, Estados, nomeDe, type PessoaMin } from '../cultura-comum'
import { Bloco, BotaoEstado, Comentario, Fim, Linha, Painel, Pessoas, recentesDe } from '../painel'
import { faixasDoAlbum, type FaixaAlbum } from '../sugestoes-acoes'
import { TrocasDono, type RecDono } from './trocas-dono'
import type { Amigo, Comentario as ComentarioTroca } from '@/lib/trocas'
import { BuscaMusica } from './busca'
import { adicionarAlbum, adicionarFaixa, alterarAlbum, apagarMusica, importarBiblioteca, lerBiblioteca } from './acoes'

export type Album = { id: string; spotify_id: string | null; titulo: string; artista: string; ano: number | null; capa: string | null; servico: 'spotify' | 'ytmusic'; link: string | null; estado: 'ouvir' | 'ouvindo' | 'ouvi'; nota: number | null; indicou_id: string | null; indicado_para: string[]; ouvido_em?: string | null; comentario?: string | null }
export type Faixa = { id: string; spotify_id?: string | null; titulo: string; artista: string; capa: string | null; servico: 'spotify' | 'ytmusic'; link: string | null }
type Sp = { chave: boolean; conectado: boolean; dias: number | null; retorno: string | null }
type Aba = 'minha' | 'descobrir' | 'trocas'
const ESTADOS: [Album['estado'], string, string][] = [['ouvir', 'Para ouvir', '#5b8cff'], ['ouvindo', 'Ouvindo', '#d38bff'], ['ouvi', 'Ouvi', '#34d27f']]
const NOME_SERVICO = { spotify: 'Spotify', ytmusic: 'YouTube Music' }
export const linkMusica = (x: { servico: 'spotify' | 'ytmusic'; link: string | null; titulo: string; artista: string }) =>
  x.link ?? (x.servico === 'ytmusic' ? `https://music.youtube.com/search?q=${encodeURIComponent(`${x.titulo} ${x.artista}`)}` : `https://open.spotify.com/search/${encodeURIComponent(`${x.titulo} ${x.artista}`)}`)
const uriDe = (x: Album) => x.servico === 'spotify' && x.spotify_id ? `spotify:album:${x.spotify_id}` : null
const arteDe = (a: Album) => ({ titulo: a.titulo, capa: a.capa, foto: null })
const conectarDeNovo = () => { location.href = '/api/spotify/conectar' }

export function TelaMusica({ abrir, novo, albuns, faixas, pessoas, spotify, trocas, abaInicial }: { abrir: string | null; novo: boolean; albuns: Album[]; faixas: Faixa[]; pessoas: PessoaMin[]; spotify: Sp; trocas: { amigos: Amigo[]; recs: RecDono[]; comentarios: ComentarioTroca[] }; abaInicial: Aba }) {
  const som = useSom()
  const { rodar } = useRodar()
  const { recado, dizer } = useRecado()
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [tudo, setTudo] = useState<Album['estado'] | null>(null)
  const [aberto, setAberto] = useState(abrir)
  const [buscando, setBuscando] = useState(novo), [manual, setManual] = useState(false), [biblioteca, setBiblioteca] = useState(false)

  const por = (e: Album['estado']) => albuns.filter(x => x.estado === e)
  const ordenado = (e: Album['estado']) => e === 'ouvi' ? por('ouvi').sort((a, b) => (b.ouvido_em ?? '').localeCompare(a.ouvido_em ?? '')) : por(e)
  const ouvindo = por('ouvindo'), ouvir = por('ouvir'), ouvidos = ordenado('ouvi')
  const novas = trocas.recs.filter(r => !r.de_mim && !r.ouvida_em).length + trocas.comentarios.filter(c => !c.de_mim && !c.lido_em).length
  const ano = new Date().getFullYear()
  const ouvidosAno = ouvidos.filter(x => x.ouvido_em?.startsWith(String(ano))).length
  const album = albuns.find(x => x.id === aberto)

  const muda = (a: Album, m: Parameters<typeof alterarAlbum>[1]) => rodar(() => alterarAlbum(a.id, m))
  const estado = (a: Album, e: Album['estado']) => rodar(() => alterarAlbum(a.id, { estado: e }), undefined, () => dizer({
    texto: `${a.titulo}: ${ESTADOS.find(x => x[0] === e)![1]}`, desfazer: () => muda(a, { estado: a.estado, nota: a.nota }),
    nota: e === 'ouvi' ? { valor: a.nota, mudar: nota => muda(a, { nota }) } : undefined }))
  const toca = (a: Album) => Boolean(spotify.conectado && uriDe(a))
  const naVez = (a: Album) => Boolean(som.tocando && uriDe(a) && som.tocando.albumUri === uriDe(a))
  const tocando = (a: Album) => naVez(a) && !som.tocando!.pausado
  const tocar = async (a: Album) => {
    if (!toca(a)) { window.open(linkMusica(a), '_blank', 'noopener'); return }
    if (naVez(a)) { void som.alternar(); return }
    if (await som.tocar(uriDe(a)!) && a.estado === 'ouvir') void rodar(() => alterarAlbum(a.id, { estado: 'ouvindo' }))
  }
  const acoesDe = (a: Album): AcaoCapa[] => [
    toca(a) ? { nome: tocando(a) ? 'Pausar' : 'Tocar', icone: tocando(a) ? Pause : Play, fn: () => void tocar(a) } : { nome: `Abrir no ${NOME_SERVICO[a.servico]}`, icone: ExternalLink, fn: () => void tocar(a) },
    ...(a.estado !== 'ouvi' ? [{ nome: 'Já ouvi', icone: Check, fn: () => void estado(a, 'ouvi') }] : [])]
  const cartao = (a: Album) => <Cartao key={a.id} forma="q" capa={<Capa img={a.capa} titulo={a.titulo} sub={a.artista} forma="q" />} titulo={a.titulo} sub={a.artista || '—'} abrir={() => setAberto(a.id)} acoes={acoesDe(a)}
    embaixo={a.estado === 'ouvi' ? <Notas nota={a.nota} nome={a.titulo} mudar={nota => muda(a, { nota })} /> : undefined} />
  // Primeiro, o que toca agora no Spotify ou a última música que você ouviu lá; depois, os álbuns em andamento.
  const t = som.tocando, doSpotify = t && { id: 'spotify', titulo: t.faixa, rotulo: t.pausado ? t.ultima ? 'A última que você ouviu' : 'Pausada' : 'Tocando agora', arte: { titulo: t.album || t.faixa, capa: t.capa, foto: null }, capa: <Capa img={t.capa} titulo={t.faixa} sub={t.artista} forma="q" />,
    sub: [t.artista, t.album !== t.faixa && t.album, !t.pausado && t.aparelho].filter(Boolean).join(' · '),
    acoes: <><button className="ct-bt" onClick={() => void som.alternar()}>{t.pausado ? <><Play size={17} />Continuar</> : <><Pause size={17} />Pausar</>}</button>
      {t.albumUri && !albuns.some(a => uriDe(a) === t.albumUri) && <button className="ct-bt v" onClick={() => void rodar(() => adicionarAlbum({ spotify_id: t.albumUri.split(':')[2], titulo: t.album, artista: t.artista, ano: null, capa: t.capa, link: `https://open.spotify.com/album/${t.albumUri.split(':')[2]}`, servico: 'spotify', estado: 'ouvindo' }), `${t.album} entrou na coleção.`)}><Plus size={17} />Guardar álbum</button>}</> }
  const daLista = (doSpotify ? ouvindo.filter(a => uriDe(a) !== t.albumUri) : ouvindo.length ? ouvindo : ouvir.slice(0, 1)).map(a => ({
    id: a.id, titulo: a.titulo, rotulo: a.estado === 'ouvindo' ? 'Ouvindo' : 'Que tal ouvir este?', arte: arteDe(a), capa: <Capa img={a.capa} titulo={a.titulo} sub={a.artista} forma="q" />,
    sub: [a.artista, a.ano, nomeDe(pessoas, a.indicou_id) && `indicado por ${nomeDe(pessoas, a.indicou_id)}`].filter(Boolean).join(' · '),
    acoes: <><button className="ct-bt" onClick={() => void tocar(a)}>{!toca(a) ? <><ExternalLink size={17} />Abrir no {NOME_SERVICO[a.servico]}</> : tocando(a) ? <><Pause size={17} />Pausar</> : <><Play size={17} />Tocar</>}</button>
      <button className="ct-bt v" onClick={() => void estado(a, 'ouvi')}><Check size={17} />Já ouvi</button></>,
  }))
  const menu: ItemMais[] = [{ nome: 'Cadastrar à mão', icone: Disc3, onClick: () => setManual(true) },
    ...(spotify.conectado ? [{ nome: 'Trazer álbuns salvos do Spotify', icone: Library, onClick: () => setBiblioteca(true) }, { nome: 'Conectar o Spotify de novo', icone: Link2, onClick: conectarDeNovo }] : [])]

  return (
    <PaginaCultura titulo="Música" busca="Buscar ou adicionar" aoBuscar={() => setBuscando(true)} menu={menu} aba={aba} mudar={a => { setAba(a); setTudo(null) }}
      numeros={ouvidosAno > 0 && <><b>{ouvidosAno}</b> {ouvidosAno === 1 ? 'álbum ouvido' : 'álbuns ouvidos'} em {ano}</>}
      abas={[{ id: 'minha', nome: 'Minha música' }, { id: 'descobrir', nome: 'Descobrir' }, { id: 'trocas', nome: 'Trocas', n: novas }]}>
      {spotify.retorno === 'ok' && <p className="ct-nota">Spotify conectado.</p>}
      {spotify.retorno === 'erro' && <p className="ct-nota">O Spotify não liberou o acesso. Tente de novo.</p>}
      {spotify.conectado && (spotify.dias ?? 0) > 150 && <p className="ct-nota">A conexão com o Spotify vale 6 meses e está acabando. <a href="/api/spotify/conectar">Conectar de novo</a></p>}
      {som.erro && <p className="ct-nota" role="alert">{som.erro.texto} {som.erro.reconectar && <a href="/api/spotify/conectar">Conectar de novo</a>} <button onClick={som.limparErro}>Fechar</button></p>}

      {aba === 'descobrir' ? <Sugestoes tipo="musica" />
        : aba === 'trocas' ? <TrocasDono amigos={trocas.amigos} recs={trocas.recs} comentarios={trocas.comentarios} />
        : tudo ? <VerTudo forma="q" itens={ordenado(tudo)} estados={ESTADOS.map(([id, n]) => [id, n])} estado={tudo} mudarEstado={e => setTudo(e as Album['estado'])} voltar={() => setTudo(null)} cartao={cartao} />
        : <>
          <Destaque itens={[...(doSpotify ? [doSpotify] : []), ...daLista]} abrir={id => { if (id !== 'spotify') return setAberto(id)
            const a = albuns.find(x => uriDe(x) === t!.albumUri); if (a) setAberto(a.id); else if (t!.albumUri) window.open(`https://open.spotify.com/album/${t!.albumUri.split(':')[2]}`, '_blank', 'noopener') }} />
          {!spotify.conectado && <div className="ct-vazio"><b>Conecte o Spotify</b> para ver suas playlists e álbuns e tocar daqui (no PC, com o Premium; no iPhone, o Nucleus controla o app do Spotify).
            {spotify.chave ? <p><a className="ct-bt" href="/api/spotify/conectar"><Link2 size={17} />Conectar</a></p> : <p>O Spotify ainda não está ligado no servidor.</p>}</div>}
          {spotify.conectado && <>
            {som.playlists ? <FileiraSp titulo="Playlists" caminho="/me/playlists" tipo="playlist" /> : <p className="ct-nota">Para ver as playlists, o Spotify precisa de uma permissão nova. <a href="/api/spotify/conectar">Conectar de novo</a></p>}
            <FileiraSp titulo="Salvos no Spotify" caminho="/me/albums" tipo="album" colecao={albuns} />
          </>}
          {ouvir.length > 0 && <Fileira titulo="Para ouvir" n={ouvir.length} classe="q" verTudo={() => setTudo('ouvir')}>{ouvir.slice(0, 24).map(cartao)}</Fileira>}
          {ouvidos.length > 0 && <Fileira titulo="Ouvidos" n={ouvidos.length} classe="q" verTudo={() => setTudo('ouvi')}>{ouvidos.slice(0, 24).map(cartao)}</Fileira>}
          {!albuns.length && <p className="ct-vazio"><b>Sua coleção está vazia.</b> Busque um álbum no alto{spotify.conectado ? ' ou traga os salvos do Spotify pelo menu “…”' : ''}.</p>}
          {faixas.length > 0 && <Fileira titulo="Músicas avulsas" n={faixas.length} classe="faixas">{faixas.map(f => <FaixaAvulsa key={f.id} f={f} />)}</Fileira>}
        </>}

      {buscando && <ModalCentral titulo="Buscar música" fechar={() => setBuscando(false)}><div className="bm-lista"><BuscaMusica albuns={albuns} conectado={spotify.conectado} chave={spotify.chave} abrir={id => { setBuscando(false); setAberto(id) }} /></div></ModalCentral>}
      {album && <DetalheAlbum key={album.id} a={album} pessoas={pessoas} recentes={recentesDe(albuns)} naVez={naVez(album)} fechar={() => setAberto(null)} tocar={toca(album) ? () => void tocar(album) : undefined} tocando={tocando(album)} />}
      {manual && <Adicionar fechar={() => setManual(false)} />}
      {biblioteca && <Biblioteca fechar={() => setBiblioteca(false)} />}
      {recado}
    </PaginaCultura>
  )
}

/** Playlists ou álbuns salvos do Spotify, 50 por vez, carregando mais ao chegar no fim da fileira. Tocar toca no aparelho certo. */
function FileiraSp({ titulo, caminho, tipo, colecao }: { titulo: string; caminho: string; tipo: 'playlist' | 'album'; colecao?: Album[] }) {
  const som = useSom()
  const { rodar } = useRodar()
  const [itens, setItens] = useState<ItemSp[]>([])
  const [prox, setProx] = useState<number | null>(0)
  const [erro, setErro] = useState('')
  const carregando = useRef(false)
  const tenho = new Set((colecao ?? []).map(x => x.spotify_id))
  const mais = async () => {
    if (carregando.current || prox == null) return
    carregando.current = true
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const j = await som.api<{ items: any[]; next: string | null }>(`${caminho}?limit=50&offset=${prox}`)
      const novos = (j?.items ?? []).filter(Boolean).map(x => x.album ? { ...x.album } : x).map(x => ({ ...x, type: x.type ?? tipo }))
      setItens(v => { const ja = new Set(v.map(x => x.uri)); return [...v, ...novos.map(itemSp).filter((x): x is ItemSp => Boolean(x) && !ja.has(x!.uri))] })
      setProx(j?.next ? prox + 50 : null)
    } catch (e) { setErro((e as Error).message); setProx(null) } finally { carregando.current = false }
  }
  useEffect(() => { void mais() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (erro && !itens.length) return <p className="ct-nota">{titulo}: {erro}</p>
  if (prox == null && !itens.length) return null
  return <Fileira titulo={titulo} classe="q">
    {itens.map(x => { const daVez = som.tocando?.contexto === x.uri || som.tocando?.albumUri === x.uri, tocando = daVez && !som.tocando!.pausado, naColecao = tenho.has(x.id)
      const tocar = () => void (daVez ? som.alternar() : som.tocar(x.uri))
      return <Cartao key={x.uri} forma="q" capa={<Capa img={x.capa} titulo={x.nome} forma="q" />} titulo={x.nome} sub={x.sub} abrir={tocar}
        acoes={[{ nome: tocando ? 'Pausar' : 'Tocar', icone: tocando ? Pause : x.tipo === 'playlist' ? ListMusic : Play, fn: tocar },
          ...(x.tipo === 'album' && !naColecao ? [{ nome: 'Pôr na coleção', icone: Plus, fn: () => void rodar(() => adicionarAlbum({ spotify_id: x.id, titulo: x.nome, artista: x.artista ?? x.sub, ano: x.ano ?? null, capa: x.capa, link: x.link, servico: 'spotify', estado: 'ouvi' }), `${x.nome} entrou na coleção.`) }] : [])]} /> })}
    {itens.length > 0 && prox != null && <Sentinela chave={itens.length} aoVer={() => void mais()} />}
    {!itens.length && <p className="ct-carrega">Carregando…</p>}
  </Fileira>
}

function FaixaAvulsa({ f }: { f: Faixa }) {
  const som = useSom()
  const { rodar } = useRodar()
  const uri = som.conectado && f.servico === 'spotify' && f.spotify_id ? `spotify:track:${f.spotify_id}` : null
  return <div className="ct-fx">
    <button className="t" onClick={() => uri ? void som.tocar(uri) : window.open(linkMusica(f), '_blank', 'noopener')} aria-label={`${uri ? 'Tocar' : 'Abrir'} ${f.titulo}`}>
      <span className="cp">{f.capa ? <img src={f.capa} alt="" loading="lazy" /> : <Headphones size={20} />}</span><span className="n"><b>{f.titulo}</b><small>{f.artista}</small></span></button>
    <button className="x" aria-label={`Tirar ${f.titulo}`} title="Tirar" onClick={() => rodar(() => apagarMusica('faixas', f.id), 'Tirada.')}><X size={16} /></button>
  </div>
}

const minutos = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
function DetalheAlbum({ a, pessoas, recentes, fechar, tocar, tocando, naVez }: { a: Album; pessoas: PessoaMin[]; recentes: string[]; fechar: () => void; tocar?: () => void; tocando: boolean; naVez: boolean }) {
  const { rodar } = useRodar()
  const som = useSom()
  const [faixas, setFaixas] = useState<FaixaAlbum[] | null>(null), [fim, setFim] = useState(false)
  const uri = uriDe(a)
  useEffect(() => { if (uri) void faixasDoAlbum(a.spotify_id!).then(r => setFaixas(r.faixas ?? []), () => {}) }, [uri, a.spotify_id])
  const muda = (m: Parameters<typeof alterarAlbum>[1]) => rodar(() => alterarAlbum(a.id, m))
  const estado = (e: Album['estado']) => { muda({ estado: e }); setFim(e === 'ouvi') }
  const faixa = (f: FaixaAlbum) => { if (!tocar) return void window.open(f.uri.replace(/^spotify:track:/, 'https://open.spotify.com/track/'), '_blank', 'noopener')
    if (som.tocando?.uri === f.uri) return void som.alternar()
    void som.tocar(uri!, f.uri).then(r => { if (r && a.estado === 'ouvir') muda({ estado: 'ouvindo' }) }) }
  return (
    <Painel titulo={a.titulo} sub={[a.artista, a.ano].filter(Boolean).join(' · ')} arte={arteDe(a)} quadrada capa={<Capa img={a.capa} titulo={a.titulo} sub={a.artista} forma="q" />} fechar={fechar}
      menu={[...(tocar ? [{ nome: `Abrir no ${NOME_SERVICO[a.servico]}`, icone: ExternalLink, onClick: () => { window.open(linkMusica(a), '_blank', 'noopener') } }] : []),
        { nome: 'Apagar', icone: Trash2, onClick: () => { if (confirm(`Tirar "${a.titulo}" da coleção?`)) rodar(() => apagarMusica('albuns', a.id), 'Tirado.', fechar) } }]}>
      <Linha><BotaoEstado opcoes={ESTADOS} valor={a.estado} mudar={estado} /><Notas nota={a.nota} nome={a.titulo} mudar={nota => muda({ nota })} /></Linha>
      {fim && a.estado === 'ouvi' && <Fim titulo="Que nota ele leva?" nota={a.nota} nomeNota={a.titulo} darNota={nota => muda({ nota })} fechar={() => setFim(false)} />}
      <Bloco>
        {tocar ? <button className="ct-bt" onClick={tocar}>{tocando ? <><Pause size={17} />Pausar</> : <><Play size={17} />{naVez ? 'Continuar' : 'Tocar álbum'}</>}</button>
          : <a className="ct-bt" href={linkMusica(a)} target="_blank" rel="noreferrer"><ExternalLink size={17} />Abrir no {NOME_SERVICO[a.servico]}</a>}
        {(faixas?.length ?? 0) > 0 && <div>{faixas!.map((f, i) => { const on = som.tocando?.uri === f.uri; return <button key={f.uri} className={`pn-fx${on ? ' on' : ''}`} onClick={() => faixa(f)} aria-label={`${on && !som.tocando!.pausado ? 'Pausar' : 'Tocar'} ${f.nome}`}><span>{i + 1}</span><span>{f.nome}</span><span>{minutos(f.ms)}</span></button> })}</div>}
      </Bloco>
      <Pessoas pessoas={pessoas} recentes={recentes} indicou={a.indicou_id} para={a.indicado_para} mudar={v => muda({ indicou_id: v.indicou, indicado_para: v.para })} />
      <Comentario valor={a.comentario} salvar={comentario => muda({ comentario })} />
    </Painel>
  )
}

function Adicionar({ fechar }: { fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [m, setM] = useState({ titulo: '', artista: '', servico: 'spotify' as 'spotify' | 'ytmusic', tipo: 'album' as 'album' | 'faixa' })
  return (
    <Dialogo titulo="Cadastrar à mão" fechar={fechar}>
      <div className="mu-chips">{([['album', 'Álbum'], ['faixa', 'Música avulsa']] as const).map(([id, n]) => <button key={id} className="mu-chip" aria-pressed={m.tipo === id} onClick={() => setM({ ...m, tipo: id })}>{n}</button>)}</div>
      <label className="mu-campo"><span>Título</span><input value={m.titulo} onChange={e => setM({ ...m, titulo: e.target.value })} /></label>
      <label className="mu-campo"><span>Artista</span><input value={m.artista} onChange={e => setM({ ...m, artista: e.target.value })} /></label>
      <div className="mu-chips" style={{ marginTop: 10 }}>{(['spotify', 'ytmusic'] as const).map(s => <button key={s} className="mu-chip" aria-pressed={m.servico === s} onClick={() => setM({ ...m, servico: s })}>{NOME_SERVICO[s]}</button>)}</div>
      <div className="mu-acoes"><button className="botao" disabled={ocupado || !m.titulo.trim()} onClick={() => rodar(() => m.tipo === 'album'
        ? adicionarAlbum({ spotify_id: null, titulo: m.titulo, artista: m.artista, ano: null, capa: null, link: null, servico: m.servico, estado: 'ouvir' })
        : adicionarFaixa({ spotify_id: null, titulo: m.titulo, artista: m.artista, capa: null, link: null, servico: m.servico }), 'Guardado.', fechar)}>Salvar</button></div>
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
