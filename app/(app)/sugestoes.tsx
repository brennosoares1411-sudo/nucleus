'use client'
// Aba Descobrir (Filmes, Livros, Jogos, Música): pedido em texto livre, um filtro só (tipo e gênero) e fileiras que rolam de lado, sem fim.
// Algumas fileiras ficam sempre; as outras se revezam a cada dia. Na capa, só o "+"; tocar nela abre o painel com o motivo,
// a sinopse, "já vi", "mais assim" e "menos assim". A IA só entra quando você pede.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ExternalLink, Pause, Play, Plus, Sparkles, ThumbsDown, ThumbsUp, X } from 'lucide-react'
import { Cartao, Sentinela, useRecado } from './cultura-nova'
import { Capa } from './cultura-comum'
import { playlistPorHumor } from './cultura-ia-acoes'
import { Bloco, Painel, Parte } from './painel'
import { imgIgdb } from '@/lib/jogos'
import { useSom, type ItemSp } from './musica/som'
import { DECADAS, EPOCAS, FORMATOS, capaSug, doDia, type Ctx } from './descobrir-fileiras'
import { acharFaixas, acharNoSpotify, faixasDoAlbum, guardarSugestao, horasDoJogo, ondeAssistir, pedirSugestoes, resumoDoLivro, sugestoes, type FaixaAlbum, type ItemSug, type Semente, type TipoSug } from './sugestoes-acoes'
import './sugestoes.css'

const FILTROS: Partial<Record<TipoSug, [string, string][]>> = { filme: [['filme', 'Só filmes'], ['serie', 'Só séries']], jogo: [['pc', 'Só PC']] }
const GENEROS: Record<TipoSug, [string, string][]> = {
  filme: [['acao', 'Ação'], ['comedia', 'Comédia'], ['drama', 'Drama'], ['suspense', 'Suspense'], ['terror', 'Terror'], ['ficcao', 'Ficção científica'], ['animacao', 'Animação'], ['romance', 'Romance']],
  jogo: [['rpg', 'RPG'], ['aventura', 'Aventura'], ['tiro', 'Tiro'], ['estrategia', 'Estratégia'], ['indie', 'Indie'], ['plataforma', 'Plataforma'], ['luta', 'Luta'], ['corrida', 'Corrida']],
  livro: [['fantasia', 'Fantasia'], ['ficcao', 'Ficção científica'], ['misterio', 'Mistério'], ['romance', 'Romance'], ['classico', 'Clássicos'], ['historia', 'História'], ['biografia', 'Biografia'], ['brasil', 'Literatura brasileira']],
  musica: [['mpb', 'MPB'], ['rock', 'Rock'], ['pop', 'Pop'], ['samba', 'Samba'], ['jazz', 'Jazz'], ['hip-hop', 'Hip-hop'], ['indie', 'Indie'], ['eletronica', 'Eletrônica']],
}
const DICA: Record<TipoSug, string> = { filme: 'Algo leve e curto para hoje', jogo: 'Curto, para jogar à noite', livro: 'Curto, que prenda desde o começo', musica: 'Jazz calmo para trabalhar' }
const PRONTOS: Record<TipoSug, string[]> = {
  filme: ['Curto para hoje', 'Para ver a dois', 'Que prenda do início ao fim', 'Para rir'], livro: ['Para ler numa viagem', 'Fino e forte', 'Para voltar a ler', 'História real'],
  jogo: ['Meia hora por dia', 'Para relaxar', 'História boa', 'Desafio de verdade'], musica: ['Domingo calmo', 'Foco para estudar', 'Treino pesado', 'Dirigir à noite'],
}
const GUARDADO: Record<TipoSug, string> = { filme: 'Quero ver', jogo: 'Quero jogar', livro: 'Quero ler', musica: 'Para ouvir' }
const JA: Record<TipoSug, [estado: string, nome: string]> = { filme: ['vi', 'Já vi'], jogo: ['zerei', 'Já zerei'], livro: ['lido', 'Já li'], musica: ['ouvi', 'Já ouvi'] }

const VAZIA_MUSICA: Record<string, string> = { voce: 'nada novo por enquanto. A fileira sai de quem você mais ouve no Spotify.', alta: 'aparece quando o Spotify está conectado com a permissão de ver o que você ouve.' }

const lerSet = (k: string) => { try { return new Set(JSON.parse(localStorage.getItem(k) ?? '[]') as string[]) } catch { return new Set<string>() } }
type Pl = { nome: string; faixas: { titulo: string; artista: string }[]; sp: (ItemSp | null)[] }
type Pedido = { texto: string; titulo: string; itens: ItemSug[] | null; playlist?: Pl; erro?: string }

export function Sugestoes({ tipo }: { tipo: TipoSug }) {
  const [filtro, setFiltro] = useState('') // "t:serie" (tipo) ou "g:drama" (gênero)
  const [texto, setTexto] = useState('')
  const [modo, setModo] = useState<'albuns' | 'playlist'>('albuns')
  const [pedido, setPedido] = useState<Pedido | null>(null)
  const [aberto, setAberto] = useState<ItemSug | null>(null)
  const [guardados, setGuardados] = useState<Set<string>>(new Set())
  const [fora, setFora] = useState<Set<string>>(new Set()), [menos, setMenos] = useState<Set<string>>(new Set())
  const [vazias, setVazias] = useState<Set<string>>(new Set())
  const { recado, dizer } = useRecado()
  const chaveFora = `nucleus-sug-fora-${tipo}`, chaveMenos = `nucleus-sug-menos-${tipo}` // ficam neste aparelho
  useEffect(() => { setFora(lerSet(chaveFora)); setMenos(lerSet(chaveMenos)) }, [chaveFora, chaveMenos])

  const meio = filtro.startsWith('t:') ? filtro.slice(2) : 'todos', genero = filtro.startsWith('g:') ? filtro.slice(2) : ''
  const serve = useCallback((i: ItemSug) => !fora.has(i.chave) && !(i.porque && menos.has(i.porque)), [fora, menos])
  const guardar = async (i: ItemSug, estado?: string) => {
    setGuardados(s => new Set(s).add(i.chave))
    const r = await guardarSugestao(tipo, i, estado).catch(() => ({ erro: 'Sem conexão.' }))
    if (r.erro) { dizer({ texto: r.erro }); if (!/já está/i.test(r.erro)) setGuardados(s => { const n = new Set(s); n.delete(i.chave); return n }) }
    else dizer({ texto: `${i.titulo}: ${estado ? `marcado como “${JA[tipo][1]}”` : `foi para ${GUARDADO[tipo]}`}` })
  }
  const menosAssim = (i: ItemSug) => {
    const f = new Set(fora).add(i.chave); setFora(f); localStorage.setItem(chaveFora, JSON.stringify([...f].slice(-800)))
    // "Menos assim" esconde tudo o que veio da mesma semente (o mesmo "porque").
    if (i.porque && /^(Parecido com|Mais de|Novo de|Lançamento de)/.test(i.porque)) { const n = new Set(menos).add(i.porque); setMenos(n); localStorage.setItem(chaveMenos, JSON.stringify([...n].slice(-200))) }
    setAberto(null)
    dizer({ texto: 'Menos sugestões assim', desfazer: () => { setFora(fora); setMenos(menos); localStorage.setItem(chaveFora, JSON.stringify([...fora])); localStorage.setItem(chaveMenos, JSON.stringify([...menos])) } })
  }
  const vez = useRef(0)
  const pedir = async (t: string, titulo = t, como = modo) => {
    const v = ++vez.current
    setAberto(null); setPedido({ texto: t, titulo, itens: null }); scrollTo({ top: 0, behavior: 'smooth' })
    if (tipo === 'musica' && como === 'playlist') {
      const r = await playlistPorHumor(t).catch(() => ({ erro: 'Sem conexão.', playlist: undefined }))
      if (v !== vez.current) return
      if (!r.playlist) return setPedido({ texto: t, titulo, itens: [], erro: r.erro })
      const pl: Pl = { nome: r.playlist.nome, faixas: r.playlist.faixas, sp: [] }
      setPedido({ texto: t, titulo, itens: [], playlist: pl })
      const a = await acharFaixas(pl.faixas).catch(() => null)
      if (v === vez.current && a?.itens) setPedido({ texto: t, titulo, itens: [], playlist: { ...pl, sp: a.itens } })
      return
    }
    const r = await pedirSugestoes(tipo, t).catch(() => ({ erro: 'Sem conexão.', itens: undefined }))
    if (v === vez.current) setPedido({ texto: t, titulo, itens: r.itens ?? [], erro: r.erro })
  }
  const limpar = () => { vez.current++; setPedido(null); setTexto('') }
  const quadrada = tipo === 'musica', pl = quadrada && modo === 'playlist', buscando = pedido?.itens === null
  const cartao = (i: ItemSug) => { const ja = guardados.has(i.chave)
    return <Cartao key={i.chave} forma={quadrada ? 'q' : 'p'} capa={capaSug(i, tipo)} titulo={i.titulo} sub={i.sub} abrir={() => setAberto(i)} sempre
      acoes={[{ nome: ja ? 'Na sua lista' : `Guardar em ${GUARDADO[tipo]}`, icone: ja ? Check : Plus, feito: ja, fn: () => void guardar(i) }]} /> }

  const { fixas, pool, porDia } = FORMATOS[tipo], som = useSom()
  const ids = quadrada && genero ? ['genero'] : [...fixas, ...doDia(pool, vazias, porDia)]
  const c: Ctx = { tipo, abrir: setAberto, guardar: i => void guardar(i), guardados, aberto: aberto?.chave ?? null, nomeGuardar: GUARDADO[tipo] }
  return (
    <section className="sg" aria-label="Descobrir">
      <div className="sg-ped">
        <form onSubmit={e => { e.preventDefault(); if (texto.trim()) void pedir(texto.trim()) }}>
          {quadrada && <div className="sg-seg" role="group" aria-label="O que você quer">{([['albuns', 'Álbuns'], ['playlist', 'Playlist']] as const).map(([v, n]) => <button key={v} type="button" aria-pressed={modo === v} onClick={() => { if (v !== modo) { setModo(v); limpar() } }}>{n}</button>)}</div>}
          <input value={texto} onChange={e => setTexto(e.target.value)} placeholder={pl ? 'Como está o seu humor?' : DICA[tipo]} aria-label="Peça do seu jeito" maxLength={pl ? 120 : 200} />
          <button className="ct-bt" disabled={!texto.trim() || buscando}><Sparkles size={17} />{buscando ? 'Buscando…' : pl ? 'Montar' : 'Pedir'}</button>
        </form>
        <div className="sg-chips">
          {PRONTOS[tipo].map(p => <button key={p} className="sg-chip" aria-pressed={pedido?.texto === p} disabled={buscando} onClick={() => { setTexto(p); void pedir(p) }}>{p}</button>)}
          {!pl && <select value={filtro} onChange={e => { setFiltro(e.target.value); setVazias(new Set()); limpar() }} aria-label="Filtrar por tipo ou gênero">
            <option value="">Todos os gêneros</option>
            {FILTROS[tipo] && <optgroup label="Tipo">{FILTROS[tipo]!.map(([id, n]) => <option key={id} value={`t:${id}`}>{n}</option>)}</optgroup>}
            <optgroup label="Gênero">{GENEROS[tipo].map(([id, n]) => <option key={id} value={`g:${id}`}>{n}</option>)}</optgroup>
          </select>}
        </div>
      </div>
      <div className="ds">
        {pedido ? <section className="ct-fil">
          <header><h3>{pedido.titulo}{pedido.playlist && <small>{pedido.playlist.nome}</small>}</h3><button className="ct-vt ct-fil-fim" onClick={limpar}><X size={16} />Limpar</button></header>
          {pedido.itens === null ? <div className={`ct-trilho ${quadrada ? 'q' : 'p'}`} aria-label="Buscando">{Array.from({ length: 9 }, (_, i) => <span key={i} className={`sg-osso ${quadrada ? 'q' : 'p'}`} />)}</div>
            : pedido.erro ? <p className="ct-vazio" role="alert">{pedido.erro}</p>
            : pedido.playlist ? <ListaPlaylist p={pedido.playlist} />
            : pedido.itens.filter(serve).length ? <div className={`ct-grade ${quadrada ? 'q' : 'p'}`}>{pedido.itens.filter(serve).map(cartao)}</div>
            : <p className="ct-vazio">Nada para esse pedido. Tente com outras palavras.</p>}
        </section> : <>
          {quadrada && som.conectado && !som.gosto && <p className="ct-nota">Para o Descobrir partir do que você ouve, o Spotify precisa de uma permissão nova. <a href="/api/spotify/conectar">Conectar de novo</a></p>}
          {ids.map(id => id === 'decada' || id === 'epoca' ? <Decada key={`${id}|${filtro}`} epoca={id === 'epoca'} c={c} genero={genero} serve={serve} /> : <FileiraSug key={`${id}|${filtro}`} c={c} id={id} filtro={meio} genero={genero} serve={serve}
            titulo={id === 'genero' ? GENEROS.musica.find(g => g[0] === genero)?.[1] : undefined} vazia={fixas.includes(id) || id === 'genero' ? undefined : () => setVazias(v => new Set(v).add(id))} />)}
        </>}
      </div>
      {aberto && <DetalheSug key={aberto.chave} i={aberto} tipo={tipo} ja={guardados.has(aberto.chave)} fechar={() => setAberto(null)} guardar={e => { void guardar(aberto, e); if (e) setAberto(null) }}
        mais={() => { setTexto(''); setModo('albuns'); void pedir(`Mais parecido com ${aberto.titulo}${aberto.sub ? ` (${aberto.sub})` : ''}`, `Parecidos com ${aberto.titulo}`, 'albuns') }} menos={() => menosAssim(aberto)} />}
      {recado}
    </section>
  )
}

/** Uma fileira: busca a primeira página quando chega perto da tela e as seguintes quando a rolagem de lado chega ao fim. Vazia, avisa e dá lugar à próxima. */
function FileiraSug({ c, id, filtro, genero, serve, titulo, formato = id, vazia, nadaAqui }: { c: Ctx; id: string; filtro: string; genero: string; serve: (i: ItemSug) => boolean; titulo?: string; formato?: string; vazia?: () => void; nadaAqui?: string }) {
  const [itens, setItens] = useState<ItemSug[]>([]), [semente, setSemente] = useState<Semente>()
  const [pagina, setPagina] = useState(0)
  const [mais, setMais] = useState(true), [erro, setErro] = useState('')
  const [voltas, setVoltas] = useState(0) // a cada página pedida, a sentinela olha de novo
  const ocupado = useRef(false)
  const carregar = async () => {
    if (ocupado.current || !mais) return
    ocupado.current = true
    const r = await sugestoes(c.tipo, id, pagina, filtro, genero).catch(() => ({ erro: 'Sem conexão.' }) as Awaited<ReturnType<typeof sugestoes>>)
    ocupado.current = false
    if (r.erro) { setErro(r.erro); setMais(false); return }
    setItens(l => { const ja = new Set(l.map(x => x.chave)); return [...l, ...(r.itens ?? []).filter(x => !ja.has(x.chave))] })
    if (r.semente) setSemente(r.semente)
    setPagina(p => p + 1); setMais(Boolean(r.mais)); setVoltas(v => v + 1)
  }
  const f = FORMATOS[c.tipo].f[formato], vis = itens.filter(serve), acabou = !mais && !erro && !vis.length
  const avisa = useRef(vazia); avisa.current = vazia
  useEffect(() => { if (acabou) avisa.current?.() }, [acabou])
  const nome = titulo ?? (typeof f.titulo === 'string' ? f.titulo : f.titulo(semente))
  if (acabou) return nadaAqui ? <p className="ct-vazio">{nadaAqui}</p> : vazia ? null : <p className="ct-vazio">{c.tipo === 'musica' ? `${nome}: ${VAZIA_MUSICA[formato] ?? 'nada por aqui agora.'}` : formato === 'voce' ? `Dê nota a algumas coisas da sua lista: a fileira “${nome}” sai disso.` : 'Nada por aqui agora.'}</p>
  const olho = mais && <span className="sg-olho"><Sentinela chave={voltas} aoVer={() => void carregar()} /></span>
  if (!vis.length) return <section className="ct-fil">{(titulo !== '') && <header><h3>{semente || typeof f.titulo === 'string' || titulo ? nome : 'Porque você gostou…'}</h3></header>}
    {erro ? <p className="sg-erro" role="alert">{erro} <button onClick={() => { setErro(''); setMais(true); setVoltas(v => v + 1) }}>Tentar de novo</button></p> : <><span className="ds-osso" aria-label="Buscando" />{olho}</>}</section>
  return <f.F titulo={nome} nota={filtro === 'serie' && formato === 'estreias' ? 'séries' : f.nota} l={vis} c={c} semente={semente} fim={olho} />
}

/** Uma época por vez: décadas nos livros, pop dos anos 80 a 2010 na música. */
function Decada({ c, genero, serve, epoca }: { c: Ctx; genero: string; serve: (i: ItemSug) => boolean; epoca: boolean }) {
  const lista = epoca ? EPOCAS : DECADAS
  const [d, setD] = useState(() => lista[new Date().getDate() % lista.length])
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => { const t = el.current, b = t?.querySelector<HTMLElement>('[aria-pressed="true"]'); if (t && b) t.scrollLeft = b.offsetLeft - t.clientWidth / 2 + b.offsetWidth / 2 }, [d])
  return <div className="ds-decada"><section className="ct-fil"><header><h3>{epoca ? 'Pop por época' : 'Uma década por vez'}</h3></header>
    <div className="ds-dec" ref={el}>{lista.map(x => <button key={x} className="ds-num" aria-pressed={x === d} onClick={() => setD(x)}>{x}</button>)}</div></section>
    <FileiraSug key={d} c={c} id={`${epoca ? 'epo' : 'dec'}${d}`} formato={epoca ? 'epoca' : 'decada'} titulo="" filtro="todos" genero={genero} serve={serve} nadaAqui={`Não achei ${epoca ? 'discos' : 'livros'} dessa época. Escolha outra.`} /></div>
}

function ListaPlaylist({ p }: { p: Pl }) {
  const som = useSom()
  const uris = p.sp.filter((x): x is ItemSp => Boolean(x)).map(x => x.uri), dela = Boolean(som.tocando && uris.includes(som.tocando.uri)), tocando = dela && !som.tocando!.pausado
  const abrir = (f: { titulo: string; artista: string }) => window.open(`https://open.spotify.com/search/${encodeURIComponent(`${f.titulo} ${f.artista}`)}`, '_blank', 'noopener')
  return <>
    {som.conectado && uris.length > 0 && <button className="ct-bt" onClick={() => void (dela ? som.alternar() : som.tocar(uris))}>{tocando ? <><Pause size={17} />Pausar</> : <><Play size={17} />{dela ? 'Continuar' : 'Tocar tudo'}</>}</button>}
    <div className="ds-lista">{p.faixas.map((f, i) => { const s = p.sp[i], on = Boolean(s && som.tocando?.uri === s.uri)
      return <div key={i} className="ds-lf ds-mini"><span>{i + 1}</span><Capa img={s?.capa ?? null} titulo={f.titulo} forma="q" /><span><b>{f.titulo}</b><small>{f.artista}</small></span>
        <button className="ds-red" onClick={() => !s || !som.conectado ? abrir(f) : void (on ? som.alternar() : som.tocar(uris, s.uri))} aria-label={`${s && som.conectado ? on && tocando ? 'Pausar' : 'Tocar' : 'Procurar no Spotify'} ${f.titulo}`}>{!s || !som.conectado ? <ExternalLink size={18} /> : on && tocando ? <Pause size={20} /> : <Play size={20} />}</button></div> })}</div>
  </>
}

function DetalheSug({ i, tipo, ja, fechar, guardar, mais, menos }: { i: ItemSug; tipo: TipoSug; ja: boolean; fechar: () => void; guardar: (estado?: string) => void; mais: () => void; menos: () => void }) {
  const som = useSom()
  const [onde, setOnde] = useState<string[]>([]), [resumo, setResumo] = useState(i.sinopse), [horas, setHoras] = useState(i.horas ?? null)
  const [faixas, setFaixas] = useState<FaixaAlbum[]>([]), [sp, setSp] = useState<string | null>(i.salvar.spotify_id ?? null)
  useEffect(() => {
    let vivo = true
    const s = i.salvar, se = <T,>(f: (x: T) => void) => (x: T) => { if (vivo) f(x) }, nada = () => {}
    if (tipo === 'filme' && s.tmdb_id) ondeAssistir(s.midia ?? 'filme', s.tmdb_id).then(se(r => setOnde(r.onde ?? [])), nada)
    if (tipo === 'livro' && !i.sinopse) resumoDoLivro(i.titulo, s.autor ?? '', i.link).then(se(r => setResumo(r.resumo ?? null)), nada)
    if (tipo === 'jogo' && s.igdb_id && !i.horas) horasDoJogo(s.igdb_id).then(se(r => setHoras(r.horas ?? null)), nada)
    if (tipo === 'musica') void (async () => {
      const id = s.spotify_id ?? (await acharNoSpotify('album', i.titulo, s.artista ?? '')).item?.id
      if (!id || !vivo) return
      setSp(id); const r = await faixasDoAlbum(id); if (vivo) setFaixas(r.faixas ?? [])
    })().catch(nada)
    return () => { vivo = false }
  }, [i, tipo])
  const larga = tipo === 'filme' && i.salvar.fundo ? `https://image.tmdb.org/t/p/w1280${i.salvar.fundo}` : tipo === 'jogo' ? imgIgdb(i.salvar.fundo, '1080p') : null
  const nota = i.nota != null ? `★ ${String(i.nota).replace('.', ',')}` : null
  const uri = sp ? `spotify:album:${sp}` : null, daVez = Boolean(uri && som.tocando?.albumUri === uri), tocando = daVez && !som.tocando!.pausado
  const tocar = (f?: string) => !som.conectado ? void window.open(`https://open.spotify.com/album/${sp}`, '_blank', 'noopener') : void (daVez && (!f || som.tocando!.uri === f) ? som.alternar() : som.tocar(uri!, f))
  return (
    <Painel titulo={i.titulo} sub={[i.sub, nota, i.extra].filter(Boolean).join(' · ')} arte={{ titulo: i.titulo, capa: i.img, foto: null }} larga={larga} quadrada={tipo === 'musica'} capa={capaSug(i, tipo)} fechar={fechar}
      menu={i.link ? [{ nome: 'Ver a página de origem', icone: ExternalLink, onClick: () => { window.open(i.link!, '_blank', 'noopener') } }] : []}>
      {(i.porque || resumo) && <section>{i.porque && <p><b>{i.porque}</b></p>}{resumo && <p>{resumo}</p>}</section>}
      <div className="pn-bar">
        <button className="ct-bt" disabled={ja} onClick={() => guardar()}>{ja ? <><Check size={17} />Na sua lista</> : <><Plus size={17} />{GUARDADO[tipo]}</>}</button>
        {!ja && <button className="ct-bt v" onClick={() => guardar(JA[tipo][0])}>{JA[tipo][1]}</button>}
      </div>
      {uri && <Bloco><button className="ct-bt" onClick={() => tocar()}>{!som.conectado ? <><ExternalLink size={17} />Abrir no Spotify</> : tocando ? <><Pause size={17} />Pausar</> : <><Play size={17} />Ouvir agora</>}</button>
        {faixas.length > 0 && <div>{faixas.map((f, n) => <button key={f.uri} className={`pn-fx${som.tocando?.uri === f.uri ? ' on' : ''}`} onClick={() => tocar(f.uri)}><span>{n + 1}</span><span>{f.nome}</span><span>{Math.floor(f.ms / 60000)}:{String(Math.floor(f.ms / 1000) % 60).padStart(2, '0')}</span></button>)}</div>}</Bloco>}
      {onde.length > 0 && <Parte titulo="Onde assistir"><p>{onde.join(', ')}</p></Parte>}
      {horas != null && <p>Quem termina leva umas {horas} horas.</p>}
      <div className="pn-bar"><button className="pn-chip" onClick={mais}><ThumbsUp size={16} style={{ display: 'inline', verticalAlign: -3, marginRight: 8 }} />Mais assim</button><button className="pn-chip" onClick={menos}><ThumbsDown size={16} style={{ display: 'inline', verticalAlign: -3, marginRight: 8 }} />Menos assim</button></div>
    </Painel>
  )
}
