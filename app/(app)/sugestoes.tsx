'use client'
// Aba Descobrir (Filmes, Livros, Jogos, Música): pedido em texto livre, um filtro só (tipo e gênero) e fileiras que rolam de lado, sem fim.
// Na capa, só o "+"; tocar na capa abre a janela com sinopse, onde assistir, "já vi", "mais assim" e "menos assim".
import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ExternalLink, Plus, Sparkles, ThumbsDown, ThumbsUp, X } from 'lucide-react'
import { Cartao, Fileira, Janela, Sentinela, useRecado } from './cultura-nova'
import { Capa } from './cultura-comum'
import { guardarSugestao, ondeAssistir, pedirSugestoes, sugestoes, type ItemSug, type TipoSug } from './sugestoes-acoes'
import './sugestoes.css'

const FILEIRAS: Record<TipoSug, [string, string][]> = {
  filme: [['pra-voce', 'Para você'], ['alta', 'Em alta'], ['bem', 'Bem avaliados'], ['novos', 'Estreias']],
  jogo: [['pra-voce', 'Para você'], ['alta', 'Em alta'], ['bem', 'Aclamados'], ['novos', 'Lançamentos']],
  livro: [['pra-voce', 'Para você'], ['alta', 'Em alta'], ['bem', 'Bem avaliados'], ['br', 'Em português']],
  musica: [['pra-voce', 'Dos seus artistas'], ['novos', 'Lançamentos']],
}
const FILTROS: Partial<Record<TipoSug, [string, string][]>> = { filme: [['filme', 'Só filmes'], ['serie', 'Só séries']], jogo: [['pc', 'Só PC']] }
const GENEROS: Record<TipoSug, [string, string][]> = {
  filme: [['acao', 'Ação'], ['comedia', 'Comédia'], ['drama', 'Drama'], ['suspense', 'Suspense'], ['terror', 'Terror'], ['ficcao', 'Ficção científica'], ['animacao', 'Animação'], ['romance', 'Romance']],
  jogo: [['rpg', 'RPG'], ['aventura', 'Aventura'], ['tiro', 'Tiro'], ['estrategia', 'Estratégia'], ['indie', 'Indie'], ['plataforma', 'Plataforma'], ['luta', 'Luta'], ['corrida', 'Corrida']],
  livro: [['fantasia', 'Fantasia'], ['ficcao', 'Ficção científica'], ['misterio', 'Mistério'], ['romance', 'Romance'], ['classico', 'Clássicos'], ['historia', 'História'], ['biografia', 'Biografia'], ['brasil', 'Literatura brasileira']],
  musica: [['mpb', 'MPB'], ['rock', 'Rock'], ['pop', 'Pop'], ['samba', 'Samba'], ['jazz', 'Jazz'], ['hip-hop', 'Hip-hop'], ['indie', 'Indie'], ['eletronica', 'Eletrônica']],
}
const DICA: Record<TipoSug, string> = { filme: 'Algo leve e curto para hoje', jogo: 'Curto, para jogar à noite', livro: 'Curto, que prenda desde o começo', musica: 'Jazz calmo para trabalhar' }
const GUARDADO: Record<TipoSug, string> = { filme: 'Quero ver', jogo: 'Quero jogar', livro: 'Quero ler', musica: 'Para ouvir' }
const JA: Record<TipoSug, [estado: string, nome: string]> = { filme: ['vi', 'Já vi'], jogo: ['zerei', 'Já zerei'], livro: ['lido', 'Já li'], musica: ['ouvi', 'Já ouvi'] }

const lerSet = (k: string) => { try { return new Set(JSON.parse(localStorage.getItem(k) ?? '[]') as string[]) } catch { return new Set<string>() } }
const capaDe = (i: ItemSug, tipo: TipoSug) => <Capa img={i.img} titulo={i.titulo} sub={i.sub} forma={tipo === 'musica' ? 'q' : tipo === 'livro' ? 'l' : 'p'} />

export function Sugestoes({ tipo, children }: { tipo: TipoSug; children?: React.ReactNode }) {
  const [filtro, setFiltro] = useState('') // "t:serie" (tipo) ou "g:drama" (gênero)
  const [texto, setTexto] = useState('')
  const [pedido, setPedido] = useState<{ texto: string; titulo: string; itens: ItemSug[] | null; erro?: string } | null>(null)
  const [aberto, setAberto] = useState<ItemSug | null>(null)
  const [guardados, setGuardados] = useState<Set<string>>(new Set())
  const [fora, setFora] = useState<Set<string>>(new Set()), [menos, setMenos] = useState<Set<string>>(new Set())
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
    if (i.porque && /^(Parecido com|Mais de)/.test(i.porque)) { const n = new Set(menos).add(i.porque); setMenos(n); localStorage.setItem(chaveMenos, JSON.stringify([...n].slice(-200))) }
    setAberto(null)
    dizer({ texto: 'Menos sugestões assim', desfazer: () => { setFora(fora); setMenos(menos); localStorage.setItem(chaveFora, JSON.stringify([...fora])); localStorage.setItem(chaveMenos, JSON.stringify([...menos])) } })
  }
  const vez = useRef(0)
  const pedir = async (t: string, titulo = `“${t}”`) => {
    const v = ++vez.current
    setPedido({ texto: t, titulo, itens: null }); scrollTo({ top: 0, behavior: 'smooth' })
    const r = await pedirSugestoes(tipo, t).catch(() => ({ erro: 'Sem conexão.', itens: undefined }))
    if (v === vez.current) setPedido({ texto: t, titulo, itens: r.itens ?? [], erro: r.erro })
  }
  const limpar = () => { vez.current++; setPedido(null); setTexto('') }
  const cartao = (i: ItemSug) => { const ja = guardados.has(i.chave)
    return <Cartao key={i.chave} forma={tipo === 'musica' ? 'q' : 'p'} capa={capaDe(i, tipo)} titulo={i.titulo} sub={i.sub} abrir={() => setAberto(i)} sempre
      acoes={[{ nome: ja ? 'Na sua lista' : `Guardar em ${GUARDADO[tipo]}`, icone: ja ? Check : Plus, feito: ja, fn: () => void guardar(i) }]} /> }

  const fileiras: [string, string][] = tipo === 'musica' && genero ? [['genero', GENEROS.musica.find(g => g[0] === genero)?.[1] ?? 'Gênero']] : FILEIRAS[tipo]
  return (
    <section className="sg" aria-label="Descobrir">
      <div className="sg-pedir">
        <form onSubmit={e => { e.preventDefault(); if (texto.trim()) void pedir(texto.trim()) }}>
          <Sparkles size={20} />
          <input value={texto} onChange={e => setTexto(e.target.value)} placeholder={DICA[tipo]} aria-label="Peça do seu jeito" maxLength={200} />
          <button className="ct-bt" disabled={!texto.trim() || pedido?.itens === null}>{pedido?.itens === null ? 'Buscando…' : 'Pedir'}</button>
        </form>
        <select className="ct-sel" value={filtro} onChange={e => { setFiltro(e.target.value); limpar() }} aria-label="Filtrar por tipo ou gênero">
          <option value="">Todos os gêneros</option>
          {FILTROS[tipo] && <optgroup label="Tipo">{FILTROS[tipo]!.map(([id, n]) => <option key={id} value={`t:${id}`}>{n}</option>)}</optgroup>}
          <optgroup label="Gênero">{GENEROS[tipo].map(([id, n]) => <option key={id} value={`g:${id}`}>{n}</option>)}</optgroup>
        </select>
      </div>
      {children}
      {pedido ? <section className="ct-fil">
        <header><h3>{pedido.titulo}</h3><button className="ct-vt ct-fil-fim" onClick={limpar}><X size={16} />Limpar pedido</button></header>
        {pedido.itens === null ? <Esqueleto forma={tipo === 'musica' ? 'q' : 'p'} />
          : pedido.erro ? <p className="ct-vazio" role="alert">{pedido.erro}</p>
          : pedido.itens.filter(serve).length ? <div className={`ct-grade ${tipo === 'musica' ? 'q' : 'p'}`}>{pedido.itens.filter(serve).map(cartao)}</div>
          : <p className="ct-vazio">Nada para esse pedido. Tente com outras palavras.</p>}
      </section>
        : fileiras.map(([id, nome]) => <FileiraSug key={`${id}|${filtro}`} tipo={tipo} id={id} nome={nome} filtro={meio} genero={genero} serve={serve} cartao={cartao} />)}
      {aberto && <DetalheSug key={aberto.chave} i={aberto} tipo={tipo} ja={guardados.has(aberto.chave)} fechar={() => setAberto(null)} guardar={e => { void guardar(aberto, e); setAberto(null) }}
        mais={() => { setAberto(null); setTexto(''); void pedir(`Mais parecido com ${aberto.titulo}${aberto.sub ? ` (${aberto.sub})` : ''}`, `Parecidos com ${aberto.titulo}`) }} menos={() => menosAssim(aberto)} />}
      {recado}
    </section>
  )
}

const Esqueleto = ({ forma }: { forma: 'p' | 'q' }) => <div className={`ct-trilho ${forma}`} aria-label="Buscando">{Array.from({ length: 9 }, (_, i) => <span key={i} className={`sg-osso ${forma}`} />)}</div>

/** Uma fileira: busca a primeira página quando chega perto da tela e as seguintes quando a rolagem de lado chega ao fim. */
function FileiraSug({ tipo, id, nome, filtro, genero, serve, cartao }: { tipo: TipoSug; id: string; nome: string; filtro: string; genero: string; serve: (i: ItemSug) => boolean; cartao: (i: ItemSug) => React.ReactNode }) {
  const [itens, setItens] = useState<ItemSug[]>([])
  const [pagina, setPagina] = useState(0)
  const [mais, setMais] = useState(true), [erro, setErro] = useState('')
  const [voltas, setVoltas] = useState(0) // a cada página pedida, a sentinela olha de novo
  const ocupado = useRef(false)
  const carregar = async () => {
    if (ocupado.current || !mais) return
    ocupado.current = true
    const r = await sugestoes(tipo, id, pagina, filtro, genero).catch(() => ({ erro: 'Sem conexão.' }) as Awaited<ReturnType<typeof sugestoes>>)
    ocupado.current = false
    if (r.erro) { setErro(r.erro); setMais(false); return }
    setItens(l => { const ja = new Set(l.map(x => x.chave)); return [...l, ...(r.itens ?? []).filter(x => !ja.has(x.chave))] })
    setPagina(p => p + 1); setMais(Boolean(r.mais)); setVoltas(v => v + 1)
  }
  const vis = itens.filter(serve)
  if (!mais && !erro && !vis.length) return id === 'pra-voce' ? <p className="ct-vazio">Dê nota a algumas coisas da sua lista: a fileira “{nome}” sai disso.</p> : null
  const forma = tipo === 'musica' ? 'q' : 'p'
  return (
    <Fileira titulo={nome} classe={forma}>
      {vis.map(cartao)}
      {erro ? <p className="sg-erro" role="alert">{erro} <button onClick={() => { setErro(''); setMais(true); setVoltas(v => v + 1) }}>Tentar de novo</button></p>
        : mais && <>{!vis.length && Array.from({ length: 9 }, (_, i) => <span key={i} className={`sg-osso ${forma}`} />)}<span className={vis.length ? `sg-osso ${forma}` : 'sg-olho'}><Sentinela chave={voltas} aoVer={() => void carregar()} /></span></>}
    </Fileira>
  )
}

function DetalheSug({ i, tipo, ja, fechar, guardar, mais, menos }: { i: ItemSug; tipo: TipoSug; ja: boolean; fechar: () => void; guardar: (estado?: string) => void; mais: () => void; menos: () => void }) {
  const [onde, setOnde] = useState<string[]>([])
  const fundo = tipo === 'filme' ? i.salvar?.fundo : null
  useEffect(() => { if (tipo === 'filme' && i.salvar?.tmdb_id) void ondeAssistir(i.salvar.midia ?? 'filme', i.salvar.tmdb_id).then(r => setOnde(r.onde ?? []), () => {}) }, [i, tipo])
  const nota = i.nota != null ? `★ ${String(i.nota).replace('.', ',')}` : null
  return (
    <Janela titulo={i.titulo} sub={[i.sub, nota, i.extra].filter(Boolean).join(' · ')} arte={{ titulo: i.titulo, capa: i.img, foto: null }} larga={fundo ? `https://image.tmdb.org/t/p/w1280${fundo}` : null} capa={capaDe(i, tipo)} fechar={fechar}>
      <div className="mu-acoes">
        <button className="botao" disabled={ja} onClick={() => guardar()}>{ja ? <><Check size={16} />Na sua lista</> : <><Plus size={16} />{GUARDADO[tipo]}</>}</button>
        {!ja && <button className="botao secundario" onClick={() => guardar(JA[tipo][0])}>{JA[tipo][1]}</button>}
        <button className="botao secundario" onClick={mais}><ThumbsUp size={16} />Mais assim</button>
        <button className="botao secundario" onClick={menos}><ThumbsDown size={16} />Menos assim</button>
        {i.link && <a className="botao secundario" href={i.link} target="_blank" rel="noreferrer"><ExternalLink size={16} />Ver página</a>}
      </div>
      {i.porque && <p className="sg-porque"><Sparkles size={15} />{i.porque}</p>}
      {i.sinopse && <p className="sg-sinopse">{i.sinopse}</p>}
      {onde.length > 0 && <><div className="cu-rot">Onde assistir</div><p>{onde.join(', ')}</p></>}
    </Janela>
  )
}
