'use client'
// Sugestões dentro da sala (fase 12): destaque grande no alto, pedido em texto livre, filtros, fileiras como abas e grade sem fim.
// Capas reais quando a fonte tem; sem capa, uma capa desenhada pelo tipo (pôster, disco com vinil, caixa de jogo, livro).
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ExternalLink, Plus, RefreshCw, Sparkles, ThumbsDown, ThumbsUp, X } from 'lucide-react'
import { guardarSugestao, ondeAssistir, pedirSugestoes, sugestoes, type ItemSug, type TipoSug } from './sugestoes-acoes'
import './sugestoes.css'

const FILEIRAS: Record<TipoSug, [string, string][]> = {
  filme: [['pra-voce', 'Para você'], ['alta', 'Em alta'], ['bem', 'Bem avaliados'], ['novos', 'Estreias']],
  jogo: [['pra-voce', 'Para você'], ['alta', 'Em alta'], ['bem', 'Aclamados'], ['novos', 'Lançamentos']],
  livro: [['pra-voce', 'Para você'], ['alta', 'Em alta'], ['bem', 'Bem avaliados'], ['br', 'Em português']],
  musica: [['pra-voce', 'Dos seus artistas'], ['novos', 'Lançamentos'], ['genero', 'Por gênero']],
}
const FILTROS: Partial<Record<TipoSug, [string, string][]>> = { filme: [['todos', 'Tudo'], ['filme', 'Filmes'], ['serie', 'Séries']], jogo: [['todos', 'Todas'], ['pc', 'Só PC']] }
const GENEROS: Record<TipoSug, [string, string][]> = {
  filme: [['acao', 'Ação'], ['comedia', 'Comédia'], ['drama', 'Drama'], ['suspense', 'Suspense'], ['terror', 'Terror'], ['ficcao', 'Ficção científica'], ['animacao', 'Animação'], ['romance', 'Romance']],
  jogo: [['rpg', 'RPG'], ['aventura', 'Aventura'], ['tiro', 'Tiro'], ['estrategia', 'Estratégia'], ['indie', 'Indie'], ['plataforma', 'Plataforma'], ['luta', 'Luta'], ['corrida', 'Corrida']],
  livro: [['fantasia', 'Fantasia'], ['ficcao', 'Ficção científica'], ['misterio', 'Mistério'], ['romance', 'Romance'], ['classico', 'Clássicos'], ['historia', 'História'], ['biografia', 'Biografia'], ['brasil', 'Literatura brasileira']],
  musica: [['mpb', 'MPB'], ['rock', 'Rock'], ['pop', 'Pop'], ['samba', 'Samba'], ['jazz', 'Jazz'], ['hip-hop', 'Hip-hop'], ['indie', 'Indie'], ['eletronica', 'Eletrônica']],
}
const DESTAQUE: Record<TipoSug, string> = { filme: 'Para hoje à noite', jogo: 'Para jogar a seguir', livro: 'Para ler a seguir', musica: 'Para ouvir agora' }
const DICA: Record<TipoSug, string> = { filme: 'Peça do seu jeito: “algo leve e curto para hoje”', jogo: 'Peça do seu jeito: “curto, para jogar à noite”', livro: 'Peça do seu jeito: “curto, que prenda desde o começo”', musica: 'Peça do seu jeito: “jazz calmo para trabalhar”' }
const GUARDADO: Record<TipoSug, string> = { filme: 'Foi para Quero ver', jogo: 'Foi para Quero jogar', livro: 'Foi para Quero ler', musica: 'Foi para Ouvir' }

export function Sugestoes({ tipo, fechar }: { tipo: TipoSug; fechar?: () => void }) {
  const [fileira, setFileira] = useState('pra-voce')
  const [filtro, setFiltro] = useState('todos')
  const [genero, setGenero] = useState('')
  const [itens, setItens] = useState<ItemSug[]>([])
  const [motivo, setMotivo] = useState('')
  const [pagina, setPagina] = useState(0)
  const [mais, setMais] = useState(true)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [pedido, setPedido] = useState('')
  const [heroi, setHeroi] = useState<ItemSug | null>(null)
  const [onde, setOnde] = useState<string[]>([])
  const [guardados, setGuardados] = useState<Set<string>>(new Set())
  const [fora, setFora] = useState<Set<string>>(new Set())
  const [aviso, setAviso] = useState('')
  const vez = useRef(0), fim = useRef<HTMLDivElement>(null)
  const chaveFora = `nucleus-sug-fora-${tipo}`
  useEffect(() => { try { setFora(new Set(JSON.parse(localStorage.getItem(chaveFora) ?? '[]') as string[])) } catch {} }, [chaveFora])
  // "Menos assim" esconde tudo o que veio da mesma semente (o mesmo "porque"); fica guardado neste aparelho.
  const chaveMenos = `nucleus-sug-menos-${tipo}`
  const [menos, setMenos] = useState<Set<string>>(new Set())
  useEffect(() => { try { setMenos(new Set(JSON.parse(localStorage.getItem(chaveMenos) ?? '[]') as string[])) } catch {} }, [chaveMenos])

  const carregar = useCallback(async (f: string, p: number, fl: string, g: string, somar: boolean) => {
    const minha = ++vez.current
    setCarregando(true); setErro('')
    const r = f === 'pedido' ? await pedirSugestoes(tipo, pedido) : await sugestoes(tipo, f, p, fl, g)
    if (minha !== vez.current) return
    setCarregando(false)
    if (r.erro) { setErro(r.erro); setMais(false); return }
    setMotivo(r.motivo ?? '')
    setItens(l => { const ja = new Set(somar ? l.map(x => x.chave) : []); return [...(somar ? l : []), ...(r.itens ?? []).filter(x => !ja.has(x.chave))] })
    setMais(Boolean(r.mais)); setPagina(p)
  }, [tipo, pedido])

  useEffect(() => { void carregar(fileira, 0, filtro, genero, false) }, [fileira, filtro, genero]) // eslint-disable-line react-hooks/exhaustive-deps
  // Rolagem sem fim: quando o fim da grade aparece, busca a próxima página.
  useEffect(() => {
    const el = fim.current
    if (!el) return
    const ob = new IntersectionObserver(e => { if (e[0].isIntersecting && mais && !carregando && fileira !== 'pedido') void carregar(fileira, pagina + 1, filtro, genero, true) }, { rootMargin: '600px' })
    ob.observe(el); return () => ob.disconnect()
  }, [mais, carregando, pagina, fileira, filtro, genero, carregar])

  const visiveis = itens.filter(i => !fora.has(i.chave) && !guardados.has(i.chave) && !(i.porque && menos.has(i.porque)))
  // O destaque sai da primeira fileira carregada e fica até você pedir outro.
  useEffect(() => { if (!heroi && visiveis.length) setHeroi(visiveis.find(i => i.img) ?? visiveis[0]) }, [visiveis.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setOnde([])
    if (tipo === 'filme' && heroi?.salvar.tmdb_id) ondeAssistir(heroi.salvar.midia ?? 'filme', heroi.salvar.tmdb_id).then(r => setOnde(r.onde ?? []))
  }, [heroi, tipo])
  const outro = () => { const l = visiveis.filter(i => i.chave !== heroi?.chave); if (l.length) setHeroi(l[Math.floor(Math.random() * Math.min(l.length, 12))]) }
  const avisar = (t: string) => { setAviso(t); setTimeout(() => setAviso(''), 2600) }
  const guardar = async (i: ItemSug) => {
    setGuardados(s => new Set(s).add(i.chave))
    const r = await guardarSugestao(tipo, i)
    if (r.erro) { avisar(r.erro); if (!/já está/i.test(r.erro)) setGuardados(s => { const n = new Set(s); n.delete(i.chave); return n }) } else avisar(`${i.titulo}: ${GUARDADO[tipo].toLowerCase()}`)
    if (heroi?.chave === i.chave) outro()
  }
  const dispensar = (i: ItemSug) => {
    const n = new Set(fora).add(i.chave); setFora(n)
    localStorage.setItem(chaveFora, JSON.stringify([...n].slice(-800)))
    if (heroi?.chave === i.chave) outro()
  }
  const menosAssim = (i: ItemSug) => {
    dispensar(i)
    if (!i.porque || !/^(Parecido com|Mais de)/.test(i.porque)) return
    const n = new Set(menos).add(i.porque); setMenos(n)
    localStorage.setItem(chaveMenos, JSON.stringify([...n].slice(-200)))
    avisar('Menos sugestões assim')
  }
  const maisAssim = (i: ItemSug) => { const t = `Mais parecido com ${i.titulo}${i.sub ? ` (${i.sub})` : ''}`; setPedido(t); setGenero(''); setItens([]); setHeroi(null)
    void pedirSugestoes(tipo, t).then(r => { if (r.erro) { setErro(r.erro); return } setMotivo(`Mais parecido com ${i.titulo}`); setItens(r.itens ?? []); setMais(false); setFileira('pedido') }) }
  const pedir = (e: React.FormEvent) => { e.preventDefault(); if (!pedido.trim()) return; setGenero(''); setItens([]); if (fileira === 'pedido') void carregar('pedido', 0, filtro, '', false); else setFileira('pedido') }
  const trocarGenero = (g: string) => { const n = genero === g ? '' : g; setGenero(n); if (tipo === 'musica' && n && fileira !== 'genero') setFileira('genero') }

  const [montado, setMontado] = useState(false)
  useEffect(() => {
    setMontado(true)
    if (!fechar) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    const antes = document.body.style.overflow; document.body.style.overflow = 'hidden'
    addEventListener('keydown', esc); return () => { removeEventListener('keydown', esc); document.body.style.overflow = antes }
  }, [fechar])
  const corpo = (
    <section className={`sg sg-${tipo}${fechar ? ' sg-sobre' : ''}`} aria-label="Sugestões" style={{ '--sgc': 'var(--cultura)' } as React.CSSProperties}>
      {fechar && <button className="sg-fechar" onClick={fechar} aria-label="Fechar sugestões"><X size={20} /></button>}
      {heroi && <div className="sg-heroi">
        <Arte i={heroi} tipo={tipo} grande />
        <div className="sg-heroi-txt">
          <span className="sg-rotulo"><Sparkles size={14} />{DESTAQUE[tipo]}</span>
          <h2>{heroi.titulo}</h2>
          <div className="sg-meta">{[heroi.sub, heroi.nota != null ? `★ ${String(heroi.nota).replace('.', ',')}` : null, ...onde, heroi.extra].filter(Boolean).map(m => <span key={m}>{m}</span>)}</div>
          {(heroi.porque || heroi.sinopse) && <p className="sg-por">{heroi.porque && <b>{heroi.porque}. </b>}{heroi.sinopse?.slice(0, 220)}{(heroi.sinopse?.length ?? 0) > 220 ? '…' : ''}</p>}
          <div className="sg-acoes">
            <button className="sg-bt sg-p" onClick={() => guardar(heroi)} disabled={guardados.has(heroi.chave)}><Plus size={16} />Guardar</button>
            <button className="sg-bt" onClick={outro}><RefreshCw size={16} />Outra</button>
            {heroi.link && <a className="sg-bt" href={heroi.link} target="_blank" rel="noreferrer"><ExternalLink size={16} />Ver</a>}
            <button className="sg-bt" onClick={() => maisAssim(heroi)}><ThumbsUp size={16} />Mais assim</button>
            <button className="sg-bt" onClick={() => menosAssim(heroi)}><ThumbsDown size={16} />Menos assim</button>
          </div>
        </div>
      </div>}

      <form className="sg-pedido" onSubmit={pedir}>
        <Sparkles size={18} />
        <input value={pedido} onChange={e => setPedido(e.target.value)} placeholder={DICA[tipo]} aria-label="Pedido" maxLength={200} />
        <button disabled={!pedido.trim() || carregando}>Pedir</button>
      </form>
      <div className="sg-filtros">
        {(FILTROS[tipo] ?? []).map(([id, nome]) => <button key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{nome}</button>)}
        {FILTROS[tipo] && <i />}
        {GENEROS[tipo].map(([id, nome]) => <button key={id} aria-pressed={genero === id} onClick={() => trocarGenero(id)}>{nome}</button>)}
      </div>
      <div className="sg-fileiras" role="tablist">
        {FILEIRAS[tipo].map(([id, nome]) => <button key={id} role="tab" aria-selected={fileira === id} onClick={() => setFileira(id)}>{nome}</button>)}
        {fileira === 'pedido' && <button role="tab" aria-selected>Seu pedido</button>}
      </div>
      {motivo && <p className="sg-motivo"><Sparkles size={13} />{motivo}</p>}
      {erro && <p className="sg-erro" role="alert">{erro}</p>}

      <div className="sg-cartaz">
        {visiveis.map((i, k) => (
          <div key={i.chave} className="sg-pt" style={{ animationDelay: `${Math.min(k % 24, 12) * 30}ms` }}>
            <div className="sg-pt-topo">
            <button className="sg-pt-capa" onClick={() => setHeroi(i)} aria-label={`Ver ${i.titulo} em destaque`}><Arte i={i} tipo={tipo} /></button>
            <div className="sg-ac">
              <button onClick={() => guardar(i)} aria-label={`Guardar ${i.titulo}`} title="Guardar"><Plus size={15} /></button>
              {i.link && <a href={i.link} target="_blank" rel="noreferrer" aria-label={`Abrir ${i.titulo}`} title="Abrir"><ExternalLink size={15} /></a>}
              <button onClick={() => menosAssim(i)} aria-label={`Menos como ${i.titulo}`} title="Menos assim"><ThumbsDown size={15} /></button>
            </div></div>
            <b className="sg-tt">{i.titulo}</b>
            <small>{i.sub}</small>
            {i.porque && (fileira === 'pedido' || fileira === 'pra-voce') && <span className="sg-pq">{i.porque}</span>}
          </div>))}
      </div>
      {!carregando && !erro && !visiveis.length && <p className="sg-vazio">{fileira === 'pra-voce' ? 'Guarde e dê nota a algumas coisas: as sugestões “para você” saem disso.' : 'Nada novo aqui.'}</p>}
      <div ref={fim} className="sg-carreg">{carregando ? <><i /><i /><i /><span>Buscando mais</span></> : !mais && visiveis.length > 0 ? <span>Fim da fileira</span> : null}</div>
      {aviso && <div className="sg-aviso" role="status"><Check size={16} />{aviso}</div>}
    </section>
  )
  return fechar ? (montado ? createPortal(corpo, document.body) : null) : corpo
}

/** Capa real ou desenhada pelo tipo. */
function Arte({ i, tipo, grande }: { i: ItemSug; tipo: TipoSug; grande?: boolean }) {
  const h = [...i.titulo].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7)
  const estilo = { '--a': `hsl(${h} 55% 42%)`, '--b': `hsl(${(h + 50) % 360} 60% 22%)` } as React.CSSProperties
  return (
    <span className={`sg-arte sg-${tipo === 'musica' ? 'disco' : tipo}${grande ? ' sg-grande' : ''}`} style={estilo}>
      {tipo === 'musica' && <i className="sg-vinil" />}
      <span className="sg-capa">
        {i.img ? <img src={i.img} alt="" loading="lazy" /> : <b>{i.titulo}</b>}
        {i.nota != null && tipo !== 'musica' && <em className="sg-nt">{tipo === 'jogo' ? i.nota : `★ ${String(i.nota).replace('.', ',')}`}</em>}
        {tipo === 'jogo' && i.extra && <em className="sg-faixa">{i.extra}</em>}
      </span>
    </span>
  )
}
