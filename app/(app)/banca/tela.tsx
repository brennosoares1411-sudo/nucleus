'use client'
// Banca: uma tela só, como um jornal. Manchete do dia no alto e uma seção por assunto, em colunas, em papel creme.
// A notícia abre no leitor dentro do app (com o link do original). Fontes e sugestões de fontes ficam na engrenagem.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bookmark, BookmarkCheck, Check, CheckCheck, ExternalLink, Newspaper, Plus, RefreshCw, Search, Settings, Sparkles, Trash2, X } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import { Campo, Dialogo, useRodar } from '../mundo-comum'
import { estilo } from '../agenda/util'
import { haQuanto, primeiraPagina, semVeiculo } from '@/lib/banca'
import { adicionarFonte, apagarAssunto, apagarFonte, atualizarBanca, guardar, lerArtigo, marcarLidas, salvarAssunto, sugerirFontes } from './acoes'
import './banca.css'

export type Assunto = { id: string; nome: string; cor: string | null; ordem: number }
export type Fonte = { id: string; assunto_id: string; nome: string; site: string | null; feed: string; atualizado_em: string | null; erro: string | null }
export type Item = { id: string; fonte_id: string; titulo: string; link: string; resumo: string | null; imagem: string | null; publicado_em: string; lido: boolean; guardado: boolean }
type Aba = 'banca' | 'tudo' | 'guardadas' | 'fontes'
type ItemV = Item & { fonte: string; assunto: string | null }

const CORES = ['#2dd2bf', '#5b8cff', '#ff6d4d', '#ffb51f', '#d38bff', '#34d27f', '#ff5fa2', '#9aa4b2']
const SUGESTOES = ['Brasil', 'Mundo', 'Economia', 'Tecnologia', 'Ciência', 'Cultura', 'Esporte', 'Política']
const corDe = (a: Assunto, i: number) => a.cor ?? CORES[i % CORES.length]
const hojeLongo = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export function TelaBanca({ pronto, assuntos, fontes, itens, abrir, abaInicial }: { pronto: boolean; assuntos: Assunto[]; fontes: Fonte[]; itens: Item[]; abrir: string | null; abaInicial: Aba }) {
  const router = useRouter()
  const [guardadas, setGuardadas] = useState(abaInicial === 'guardadas')
  const [busca, setBusca] = useState('')
  const [lidosAqui, setLidosAqui] = useState<Set<string>>(new Set())
  const [novoAssunto, setNovoAssunto] = useState(false)
  const [novaFonte, setNovaFonte] = useState<string | null>(null) // id do assunto
  const [verFontes, setVerFontes] = useState(abaInicial === 'fontes')
  const [sugerir, setSugerir] = useState<string | null>(null)
  const [lendo, setLendo] = useState<ItemV | null>(null)
  const [abertas, setAbertas] = useState<Set<string>>(new Set(abrir ? [abrir] : []))
  const [atualizando, setAtualizando] = useState(false)

  const fonteDe = useMemo(() => new Map(fontes.map(f => [f.id, f])), [fontes])
  const todos: ItemV[] = useMemo(() => itens.map(i => { const f = fonteDe.get(i.fonte_id); return { ...i, lido: i.lido || lidosAqui.has(i.id), fonte: f?.nome.replace(/^Busca: /, '') ?? '', assunto: f?.assunto_id ?? null } }), [itens, fonteDe, lidosAqui])
  const novas = todos.filter(i => !i.lido).length

  const ler = (ids: string[]) => { if (!ids.length) return; setLidosAqui(s => new Set([...s, ...ids])); void marcarLidas(ids) }
  const abrirNoticia = (i: ItemV) => { setLendo(i); if (!i.lido) ler([i.id]) }
  const recarregar = (tudo: boolean) => { setAtualizando(true); void atualizarBanca(tudo).then(x => { setAtualizando(false); if (x.novas || tudo) router.refresh() }) }

  // Ao abrir, relê as fontes que passaram de 20 minutos.
  const lido = useRef(false)
  useEffect(() => { if (lido.current || !pronto || !fontes.length) return; lido.current = true; recarregar(false) }, [pronto, fontes.length]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!pronto) return <main className="bc" style={estilo({ '--cor': 'var(--mundo)' })}><Topo icone={Newspaper} titulo="Banca" /><p className="bc-vazio">Falta rodar a migração <b>0028_banca.sql</b> no Supabase para a Banca funcionar.</p></main>

  const q = busca.trim().toLowerCase()
  const filtrados = todos.filter(i => (!guardadas || i.guardado) && (!q || i.titulo.toLowerCase().includes(q) || i.resumo?.toLowerCase().includes(q)))
  const capa = !guardadas && !q ? primeiraPagina(todos) : null
  const naCapa = new Set(capa ? [capa.manchete?.id, ...capa.destaques.slice(0, 3).map(d => d.id)].filter(Boolean) as string[] : [])

  return (
    <main className="bc bc-papel" style={estilo({ '--cor': 'var(--mundo)' })}>
      <header className="bc-mast">
        <div className="bc-mast-l"><span>{hojeLongo()}</span><span>{novas ? `${novas} ${novas === 1 ? 'notícia nova' : 'notícias novas'}` : 'tudo lido'}</span></div>
        <h1 className="bc-mast-t">Banca</h1>
        <div className="bc-mast-r">
          <MenuMais itens={[
            { nome: 'Fontes e assuntos', icone: Settings, onClick: () => setVerFontes(true) },
            { nome: 'Novo assunto', icone: Plus, onClick: () => setNovoAssunto(true) },
            { nome: atualizando ? 'Atualizando…' : 'Atualizar agora', icone: RefreshCw, onClick: () => recarregar(true) },
          ]} />
          <BotaoNovo nome="Fonte" onClick={() => assuntos.length ? setNovaFonte(assuntos[0].id) : setNovoAssunto(true)} />
        </div>
      </header>
      <nav className="bc-faixa">
        <button aria-pressed={!guardadas} onClick={() => setGuardadas(false)}>Primeira página</button>
        <button aria-pressed={guardadas} onClick={() => setGuardadas(true)}><Bookmark size={14} />Guardadas {todos.filter(i => i.guardado).length || ''}</button>
        {assuntos.map((a, k) => <a key={a.id} href={`#sec-${a.id}`} style={estilo({ '--j': corDe(a, k) })}>{a.nome}</a>)}
        <label className="bc-busca"><Search size={14} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Procurar" aria-label="Procurar nas notícias" /></label>
        {atualizando && <span className="bc-atual"><RefreshCw size={13} /> atualizando</span>}
      </nav>

      {!assuntos.length && <div className="bc-vazio"><p>A banca está vazia. Comece por um assunto: o Nucleus sugere as fontes.</p>
        <div className="bc-sug">{SUGESTOES.map((s, i) => <button key={s} className="chip" onClick={() => void salvarAssunto({ nome: s, cor: CORES[i % CORES.length] }).then(r => { if (r.id) setSugerir(r.id) })}>{s}</button>)}</div>
        <button className="botao secundario" onClick={() => setNovoAssunto(true)}>Outro assunto</button></div>}

      {capa?.manchete && <section className="bc-capa">
        <Noticia i={capa.manchete} abrir={abrirNoticia} tipo="manchete" />
        {capa.destaques.length > 0 && <div className="bc-dest">{capa.destaques.slice(0, 3).map(i => <Noticia key={i.id} i={i} abrir={abrirNoticia} tipo="destaque" />)}</div>}
      </section>}

      {capa && assuntos.map((a, k) => {
        const its = todos.filter(i => i.assunto === a.id && !naCapa.has(i.id))
        const pp = primeiraPagina(its), resto = [...pp.destaques, ...pp.demais], tudo = abertas.has(a.id), temFonte = fontes.some(f => f.assunto_id === a.id)
        return <section key={a.id} id={`sec-${a.id}`} className="bc-secao" style={estilo({ '--j': corDe(a, k) })}>
          <h2><span>{a.nome}</span>{pp.manchete && <button onClick={() => ler(its.filter(i => !i.lido).map(i => i.id))}><CheckCheck size={13} /> marcar como lido</button>}</h2>
          {!temFonte ? <p className="bc-dica">Sem fontes. <button className="bc-link" onClick={() => setSugerir(a.id)}>Ver sugestões de fontes</button></p>
            : !pp.manchete ? <p className="bc-dica">Nada novo por aqui.</p>
            : <div className="bc-sec-corpo">
              <Noticia i={pp.manchete} abrir={abrirNoticia} tipo="destaque" />
              <div className="bc-cols">{(tudo ? resto : resto.slice(0, 6)).map(i => <Noticia key={i.id} i={i} abrir={abrirNoticia} tipo="nota" />)}</div>
              {resto.length > 6 && <button className="bc-link" onClick={() => setAbertas(s => { const n = new Set(s); if (tudo) n.delete(a.id); else n.add(a.id); return n })}>{tudo ? 'menos' : `mais ${resto.length - 6}`}</button>}
            </div>}
        </section>
      })}

      {!capa && <section className="bc-secao"><h2><span>{guardadas ? 'Guardadas' : `Procurando “${busca}”`}</span></h2>
        {!filtrados.length ? <p className="bc-dica">{guardadas ? 'Nada guardado. O marcador numa notícia guarda para ler depois.' : 'Nada encontrado.'}</p>
          : <div className="bc-cols">{filtrados.slice(0, 300).map(i => <Noticia key={i.id} i={i} abrir={abrirNoticia} tipo="nota" />)}</div>}</section>}

      {lendo && <Leitor i={lendo} fechar={() => setLendo(null)} />}
      {verFontes && <Dialogo titulo="Fontes e assuntos" fechar={() => setVerFontes(false)}>
        <Fontes assuntos={assuntos} fontes={fontes} todos={todos} novaFonte={setNovaFonte} sugerir={setSugerir} novoAssunto={() => setNovoAssunto(true)} /></Dialogo>}
      {sugerir && <SugerirFontes assunto={assuntos.find(a => a.id === sugerir)} fechar={() => setSugerir(null)} outra={() => { setNovaFonte(sugerir); setSugerir(null) }} />}
      {novoAssunto && <NovoAssunto n={assuntos.length} fechar={() => setNovoAssunto(false)} criado={id => { setNovoAssunto(false); setSugerir(id) }} />}
      {novaFonte && <NovaFonte assuntos={assuntos} inicial={novaFonte} fechar={() => setNovaFonte(null)} />}
    </main>
  )
}

function Noticia({ i, abrir, tipo }: { i: ItemV; abrir: (i: ItemV) => void; tipo: 'manchete' | 'destaque' | 'nota' }) {
  const { rodar } = useRodar()
  const [semImg, setSemImg] = useState(false)
  const img = i.imagem && !semImg && tipo !== 'nota'
  return (
    <div className={`bc-n bc-${tipo}${i.lido ? ' lido' : ''}${img ? ' com-img' : ''}`}>
      {img && <img src={i.imagem!} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setSemImg(true)} />}
      <div className="bc-n-txt">
        <a href={i.link} onClick={e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); abrir(i) }}>{semVeiculo(i.titulo)}</a>
        {i.resumo && tipo !== 'nota' && <p>{i.resumo}</p>}
        <small>{i.fonte} · {haQuanto(i.publicado_em)}
          <button aria-pressed={i.guardado} aria-label={i.guardado ? 'Tirar das guardadas' : 'Guardar para depois'} onClick={() => rodar(() => guardar(i.id, !i.guardado), i.guardado ? undefined : 'Guardada')}>{i.guardado ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}</button>
        </small>
      </div>
    </div>
  )
}

/** A notícia aberta dentro do app: o texto que o site deixa ler, e o link do original sempre à mão. */
function Leitor({ i, fechar }: { i: ItemV; fechar: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const [txt, setTxt] = useState<{ paragrafos?: string[]; imagem?: string | null; erro?: string } | null>(null)
  useEffect(() => { dlg.current?.showModal(); void lerArtigo(i.link).then(setTxt) }, [i.link])
  const img = txt?.imagem ?? i.imagem
  return (
    <dialog ref={dlg} className="bc-leitor" onClose={fechar} onClick={e => e.target === dlg.current && dlg.current?.close()} aria-label={i.titulo}>
      <div className="bc-l-barra"><span>{i.fonte} · {haQuanto(i.publicado_em)}</span>
        <a href={i.link} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Abrir o original</a>
        <button onClick={() => dlg.current?.close()} aria-label="Fechar"><X size={18} /></button></div>
      <article>
        <h2>{semVeiculo(i.titulo)}</h2>
        {img && <img src={img} alt="" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = 'none' }} />}
        {!txt && <p className="bc-dica">Carregando o texto…</p>}
        {txt && (txt.paragrafos?.length ? txt.paragrafos.map((t, k) => <p key={k}>{t}</p>)
          : <>{i.resumo && <p>{i.resumo}</p>}<p className="bc-dica">O site não deixa ler o texto aqui{txt.erro ? ` (${txt.erro})` : ''}. <a href={i.link} target="_blank" rel="noreferrer">Abrir o original</a>.</p></>)}
      </article>
    </dialog>
  )
}

function Fontes({ assuntos, fontes, todos, novaFonte, sugerir, novoAssunto }: { assuntos: Assunto[]; fontes: Fonte[]; todos: ItemV[]; novaFonte: (id: string) => void; sugerir: (id: string) => void; novoAssunto: () => void }) {
  const { rodar } = useRodar()
  return <section className="bc-fontes">
    {assuntos.map((a, i) => { const fs = fontes.filter(f => f.assunto_id === a.id); return (
      <div key={a.id} className="bc-f-ass" style={estilo({ '--j': corDe(a, i) })}>
        <header><b className="titulo">{a.nome}</b>
          <button className="botao secundario" onClick={() => sugerir(a.id)}><Sparkles size={15} /> Sugestões</button>
          <button className="botao secundario" onClick={() => novaFonte(a.id)}><Plus size={15} /> Fonte</button>
          <button className="btn-ic" aria-label={`Apagar o assunto ${a.nome}`} onClick={() => confirm(`Apagar "${a.nome}" com as fontes e notícias dele?`) && rodar(() => apagarAssunto(a.id), 'Assunto apagado')}><Trash2 size={15} /></button></header>
        {!fs.length && <p className="bc-dica">Sem fontes ainda.</p>}
        <ul>{fs.map(f => (
          <li key={f.id}>
            <span className={`bc-f-pt${f.erro ? ' erro' : ''}`} />
            <div><b>{f.nome}</b><small>{f.erro ? `Erro: ${f.erro}` : [f.site?.replace(/^https?:\/\/(www\.)?/, ''), f.atualizado_em ? `lida ${haQuanto(f.atualizado_em)}` : '', `${todos.filter(x => x.fonte_id === f.id).length} notícias`].filter(Boolean).join(' · ')}</small></div>
            <a className="btn-ic" href={f.feed} target="_blank" rel="noreferrer" aria-label="Abrir o feed"><ExternalLink size={14} /></a>
            <button className="btn-ic" aria-label={`Tirar ${f.nome}`} onClick={() => rodar(() => apagarFonte(f.id), 'Fonte tirada')}><Trash2 size={14} /></button>
          </li>))}</ul>
      </div>) })}
    <button className="botao secundario" onClick={novoAssunto}><Plus size={15} /> Novo assunto</button>
  </section>
}

type Sug = { nome: string; site: string; feed: string; porque: string; n: number }
function SugerirFontes({ assunto, fechar, outra }: { assunto?: Assunto; fechar: () => void; outra: () => void }) {
  const { rodar } = useRodar()
  const [lista, setLista] = useState<Sug[] | null>(null)
  const [erro, setErro] = useState('')
  const [postas, setPostas] = useState<Set<string>>(new Set())
  useEffect(() => { if (assunto) void sugerirFontes(assunto.id).then(r => { if (r.erro) setErro(r.erro); setLista(r.sugestoes ?? []) }) }, [assunto])
  if (!assunto) return null
  return (
    <Dialogo titulo={`Fontes para ${assunto.nome}`} fechar={fechar}>
      {!lista && <p className="bc-dica">Procurando sites e conferindo se o feed funciona…</p>}
      {erro && <p className="bc-dica">{erro}</p>}
      {lista && !lista.length && !erro && <p className="bc-dica">Não achei sugestões com feed funcionando. Adicione pelo endereço.</p>}
      <ul className="bc-sugs">{lista?.map(s => <li key={s.feed}>
        <div><b>{s.nome}</b><small>{s.site.replace(/^https?:\/\/(www\.)?/, '')} · {s.n} notícias recentes{s.porque && s.porque !== 'Catálogo' ? ` · ${s.porque}` : ''}</small></div>
        <button className="botao" disabled={postas.has(s.feed)} onClick={() => rodar(async () => { const r = await adicionarFonte({ assunto_id: assunto.id, endereco: s.feed, busca: false }); if (!r.erro) setPostas(p => new Set(p).add(s.feed)); return r }, `${s.nome} na banca`)}>
          {postas.has(s.feed) ? <><Check size={15} /> Adicionada</> : <><Plus size={15} /> Adicionar</>}</button></li>)}</ul>
      <button className="botao secundario" onClick={outra}>Outra fonte (endereço ou busca)</button>
    </Dialogo>
  )
}

function NovoAssunto({ n, fechar, criado }: { n: number; fechar: () => void; criado: (id: string) => void }) {
  const { rodar, ocupado } = useRodar()
  const [nome, setNome] = useState('')
  const [cor, setCor] = useState(CORES[n % CORES.length])
  return (
    <Dialogo titulo="Novo assunto" fechar={fechar}>
      <form onSubmit={e => { e.preventDefault(); rodar(async () => { const r = await salvarAssunto({ nome, cor }); if (r.id) criado(r.id); return r }, 'Jornal novo na banca') }}>
        <Campo nome="Assunto"><input autoFocus value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: Tecnologia, Fórmula 1, Minha cidade" maxLength={40} required /></Campo>
        <div className="bc-cores">{CORES.map(c => <button type="button" key={c} aria-pressed={cor === c} aria-label={`Cor ${c}`} style={{ background: c }} onClick={() => setCor(c)} />)}</div>
        <button className="botao" disabled={ocupado}>Criar</button>
      </form>
    </Dialogo>
  )
}

function NovaFonte({ assuntos, inicial, fechar }: { assuntos: Assunto[]; inicial: string; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [assunto, setAssunto] = useState(inicial)
  const [busca, setBusca] = useState(false)
  const [endereco, setEndereco] = useState('')
  return (
    <Dialogo titulo="Nova fonte" fechar={fechar}>
      <div className="bc-tipos" role="group" aria-label="Tipo de fonte">
        <button type="button" aria-pressed={!busca} onClick={() => setBusca(false)}>Site ou portal</button>
        <button type="button" aria-pressed={busca} onClick={() => setBusca(true)}>Busca no Google Notícias</button>
      </div>
      <form onSubmit={e => { e.preventDefault(); rodar(() => adicionarFonte({ assunto_id: assunto, endereco, busca }), 'Fonte na banca', fechar) }}>
        <Campo nome={busca ? 'O que buscar' : 'Endereço'}><input autoFocus value={endereco} onChange={e => setEndereco(e.target.value)} required
          placeholder={busca ? 'Ex.: "inteligência artificial", Palmeiras, Campinas' : 'Ex.: g1.globo.com/tecnologia, tecmundo.com.br'} inputMode={busca ? 'text' : 'url'} /></Campo>
        <Campo nome="Assunto"><select value={assunto} onChange={e => setAssunto(e.target.value)}>{assuntos.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></Campo>
        <p className="bc-dica">{busca ? 'As manchetes de vários veículos sobre o termo. Aspas buscam a expressão exata.' : 'Pode ser a página inicial ou de uma seção: o Nucleus procura o feed RSS do site. Se não achar, cole o link "RSS" do site.'}</p>
        <button className="botao" disabled={ocupado}>{ocupado ? 'Procurando o feed…' : 'Adicionar'}</button>
      </form>
    </Dialogo>
  )
}
