'use client'
// Banca (M39): cada assunto é um jornal pendurado na banca, montado com as fontes que você escolheu.
// Abrir um jornal mostra a primeira página: manchete, destaques e o resto em colunas. A notícia abre no site de origem.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Bookmark, BookmarkCheck, CheckCheck, ExternalLink, Newspaper, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import { Campo, Dialogo, useRodar } from '../mundo-comum'
import { estilo } from '../agenda/util'
import { haQuanto, primeiraPagina, semVeiculo } from '@/lib/banca'
import { adicionarFonte, apagarAssunto, apagarFonte, atualizarBanca, guardar, marcarLidas, salvarAssunto } from './acoes'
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
  const { rodar, ocupado } = useRodar()
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [aberto, setAberto] = useState<string | null>(abrir)
  const [lidosAqui, setLidosAqui] = useState<Set<string>>(new Set())
  const [novoAssunto, setNovoAssunto] = useState(false)
  const [novaFonte, setNovaFonte] = useState<string | null>(null) // id do assunto
  const [atualizando, setAtualizando] = useState(false)

  const fonteDe = useMemo(() => new Map(fontes.map(f => [f.id, f])), [fontes])
  const todos: ItemV[] = useMemo(() => itens.map(i => { const f = fonteDe.get(i.fonte_id); return { ...i, lido: i.lido || lidosAqui.has(i.id), fonte: f?.nome.replace(/^Busca: /, '') ?? '', assunto: f?.assunto_id ?? null } }), [itens, fonteDe, lidosAqui])
  const doAssunto = (id: string) => todos.filter(i => i.assunto === id)
  const novas = todos.filter(i => !i.lido).length

  const ler = (ids: string[]) => { if (!ids.length) return; setLidosAqui(s => new Set([...s, ...ids])); void marcarLidas(ids) }
  const recarregar = (tudo: boolean) => { setAtualizando(true); void atualizarBanca(tudo).then(x => { setAtualizando(false); if (x.novas || tudo) router.refresh() }) }

  // Ao abrir, relê as fontes que passaram de 20 minutos.
  const lido = useRef(false)
  useEffect(() => { if (lido.current || !pronto || !fontes.length) return; lido.current = true; recarregar(false) }, [pronto, fontes.length]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!pronto) return <main className="bc" style={estilo({ '--cor': 'var(--mundo)' })}><Topo icone={Newspaper} titulo="Banca" /><p className="bc-vazio">Falta rodar a migração <b>0028_banca.sql</b> no Supabase para a Banca funcionar.</p></main>

  const jornal = aberto ? assuntos.find(a => a.id === aberto) : undefined
  return (
    <main className="bc" style={estilo({ '--cor': 'var(--mundo)' })}>
      <Topo icone={Newspaper} titulo="Banca" resumo={[`${assuntos.length} ${assuntos.length === 1 ? 'jornal' : 'jornais'}`, `${fontes.length} ${fontes.length === 1 ? 'fonte' : 'fontes'}`, novas ? `${novas} novas` : 'tudo lido'].join(' · ')}
        acoes={<><MenuMais itens={[{ nome: atualizando ? 'Atualizando…' : 'Atualizar agora', icone: RefreshCw, onClick: () => recarregar(true) }, { nome: 'Novo assunto', icone: Plus, onClick: () => setNovoAssunto(true) }]} />
          <BotaoNovo nome="Fonte" onClick={() => assuntos.length ? setNovaFonte(jornal?.id ?? assuntos[0].id) : setNovoAssunto(true)} /></>}
        abas={[{ id: 'banca', nome: 'Banca' }, { id: 'tudo', nome: 'Tudo', n: novas || null }, { id: 'guardadas', nome: 'Guardadas', n: todos.filter(i => i.guardado).length || null }, { id: 'fontes', nome: 'Fontes' }]}
        aba={aba} mudar={a => { setAba(a); if (a !== 'banca') setAberto(null) }} />
      {atualizando && <p className="bc-atual"><RefreshCw size={13} /> Buscando as notícias novas…</p>}

      {aba === 'banca' && !jornal && (!assuntos.length
        ? <div className="bc-vazio"><p>A banca está vazia. Comece por um assunto; depois diga de quais sites ele vem.</p>
            <div className="bc-sug">{SUGESTOES.map((s, i) => <button key={s} className="chip" disabled={ocupado} onClick={() => rodar(async () => { const r = await salvarAssunto({ nome: s, cor: CORES[i % CORES.length] }); if (r.id) setNovaFonte(r.id); return r })}>{s}</button>)}</div>
            <button className="botao secundario" onClick={() => setNovoAssunto(true)}>Outro assunto</button></div>
        : <div className="bc-banca">{assuntos.map((a, i) => { const its = doAssunto(a.id), pp = primeiraPagina(its), n = its.filter(x => !x.lido).length
            return <button key={a.id} className={`bc-jornal${n ? '' : ' lido'}`} style={estilo({ '--j': corDe(a, i), '--r': `${((i * 7) % 5) - 2}deg` })} onClick={() => setAberto(a.id)}>
              <span className="bc-j-cab"><b className="titulo">{a.nome}</b><small>{n ? `${n} novas` : 'tudo lido'}</small></span>
              {pp.manchete ? <>
                {pp.manchete.imagem && <img src={pp.manchete.imagem} alt="" referrerPolicy="no-referrer" loading="lazy" onError={e => { e.currentTarget.style.display = 'none' }} />}
                <span className="bc-j-man">{semVeiculo(pp.manchete.titulo)}</span>
                {pp.destaques.slice(0, 2).map(d => <span key={d.id} className="bc-j-lin">{semVeiculo(d.titulo)}</span>)}
              </> : <span className="bc-j-lin">{fontes.some(f => f.assunto_id === a.id) ? 'Nada novo por enquanto.' : 'Sem fontes ainda. Toque para escolher.'}</span>}
            </button> })}
            <button className="bc-jornal bc-j-novo" onClick={() => setNovoAssunto(true)}><Plus size={22} /> Assunto</button>
          </div>)}

      {aba === 'banca' && jornal && <Jornal a={jornal} cor={corDe(jornal, assuntos.indexOf(jornal))} itens={doAssunto(jornal.id)} fontes={fontes.filter(f => f.assunto_id === jornal.id)} voltar={() => setAberto(null)} ler={ler} novaFonte={() => setNovaFonte(jornal.id)} />}

      {aba === 'tudo' && <Lista itens={todos} assuntos={assuntos} ler={ler} vazio="Nenhuma notícia ainda. Adicione fontes aos seus assuntos." filtro />}
      {aba === 'guardadas' && <Lista itens={todos.filter(i => i.guardado)} assuntos={assuntos} ler={ler} vazio="Nada guardado. O marcador numa notícia guarda para ler depois (e ela não some depois de 14 dias)." />}

      {aba === 'fontes' && <section className="bc-fontes">
        {assuntos.map((a, i) => { const fs = fontes.filter(f => f.assunto_id === a.id); return (
          <div key={a.id} className="bc-f-ass" style={estilo({ '--j': corDe(a, i) })}>
            <header><b className="titulo">{a.nome}</b>
              <button className="botao secundario" onClick={() => setNovaFonte(a.id)}><Plus size={15} /> Fonte</button>
              <button className="btn-ic" aria-label={`Apagar o assunto ${a.nome}`} onClick={() => confirm(`Apagar "${a.nome}" com as fontes e notícias dele?`) && rodar(() => apagarAssunto(a.id), 'Assunto apagado')}><Trash2 size={15} /></button></header>
            {!fs.length && <p className="bc-dica">Sem fontes. Cole o endereço de um portal ou crie uma busca.</p>}
            <ul>{fs.map(f => (
              <li key={f.id}>
                <span className={`bc-f-pt${f.erro ? ' erro' : ''}`} />
                <div><b>{f.nome}</b><small>{f.erro ? `Erro: ${f.erro}` : [f.site?.replace(/^https?:\/\/(www\.)?/, ''), f.atualizado_em ? `lida ${haQuanto(f.atualizado_em)}` : '', `${todos.filter(x => x.fonte_id === f.id).length} notícias`].filter(Boolean).join(' · ')}</small></div>
                <a className="btn-ic" href={f.feed} target="_blank" rel="noreferrer" aria-label="Abrir o feed"><ExternalLink size={14} /></a>
                <button className="btn-ic" aria-label={`Tirar ${f.nome}`} onClick={() => rodar(() => apagarFonte(f.id), 'Fonte tirada')}><Trash2 size={14} /></button>
              </li>))}</ul>
          </div>) })}
        <button className="botao secundario" onClick={() => setNovoAssunto(true)}><Plus size={15} /> Novo assunto</button>
      </section>}

      {novoAssunto && <NovoAssunto n={assuntos.length} fechar={() => setNovoAssunto(false)} criado={id => { setNovoAssunto(false); setNovaFonte(id) }} />}
      {novaFonte && <NovaFonte assuntos={assuntos} inicial={novaFonte} fechar={() => setNovaFonte(null)} />}
    </main>
  )
}

/** Primeira página de um assunto. */
function Jornal({ a, cor, itens, fontes, voltar, ler, novaFonte }: { a: Assunto; cor: string; itens: ItemV[]; fontes: Fonte[]; voltar: () => void; ler: (ids: string[]) => void; novaFonte: () => void }) {
  const [verLidas, setVerLidas] = useState(false)
  const pp = primeiraPagina(itens)
  const lidas = itens.filter(i => i.lido)
  return (
    <article className="bc-pag" style={estilo({ '--j': cor })}>
      <button className="bc-voltar" onClick={voltar}><ArrowLeft size={16} /> Banca</button>
      <header className="bc-cabeca">
        <h2 className="titulo">{a.nome}</h2>
        <div className="bc-edicao"><span>{hojeLongo()}</span><span>{fontes.length ? fontes.map(f => f.nome.replace(/^Busca: /, '“') + (f.nome.startsWith('Busca: ') ? '”' : '')).join(' · ') : 'sem fontes'}</span>
          <span className="bc-ed-acoes">
            {pp.manchete && <button onClick={() => ler(itens.filter(i => !i.lido).map(i => i.id))}><CheckCheck size={14} /> Marcar tudo como lido</button>}
            <button onClick={novaFonte}><Plus size={14} /> Fonte</button>
          </span></div>
      </header>
      {!pp.manchete ? <p className="bc-vazio">{fontes.length ? 'Você já leu tudo deste jornal. As novas chegam sozinhas.' : 'Este jornal ainda não tem fontes.'}</p> : <>
        <Noticia i={pp.manchete} ler={ler} tipo="manchete" />
        {pp.destaques.length > 0 && <div className="bc-dest">{pp.destaques.map(i => <Noticia key={i.id} i={i} ler={ler} tipo="destaque" />)}</div>}
        {pp.demais.length > 0 && <div className="bc-cols">{pp.demais.map(i => <Noticia key={i.id} i={i} ler={ler} tipo="nota" />)}</div>}
      </>}
      {lidas.length > 0 && <div className="bc-lidas"><button className="botao secundario" onClick={() => setVerLidas(!verLidas)}>{verLidas ? 'Esconder' : 'Ver'} as já lidas ({lidas.length})</button>
        {verLidas && <div className="bc-cols">{lidas.map(i => <Noticia key={i.id} i={i} ler={ler} tipo="nota" />)}</div>}</div>}
    </article>
  )
}

function Noticia({ i, ler, tipo }: { i: ItemV; ler: (ids: string[]) => void; tipo: 'manchete' | 'destaque' | 'nota' | 'linha' }) {
  const { rodar } = useRodar()
  const [semImg, setSemImg] = useState(false)
  const img = i.imagem && !semImg && tipo !== 'nota' && tipo !== 'linha'
  return (
    <div className={`bc-n bc-${tipo}${i.lido ? ' lido' : ''}${img ? ' com-img' : ''}`}>
      {img && <img src={i.imagem!} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setSemImg(true)} />}
      <div className="bc-n-txt">
        <a href={i.link} target="_blank" rel="noreferrer" onClick={() => !i.lido && ler([i.id])} className={tipo === 'manchete' ? 'titulo' : ''}>{semVeiculo(i.titulo)}</a>
        {i.resumo && (tipo === 'manchete' || tipo === 'destaque') && <p>{i.resumo}</p>}
        <small>{i.fonte} · {haQuanto(i.publicado_em)}
          <button aria-pressed={i.guardado} aria-label={i.guardado ? 'Tirar das guardadas' : 'Guardar para depois'} onClick={() => rodar(() => guardar(i.id, !i.guardado), i.guardado ? undefined : 'Guardada')}>{i.guardado ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}</button>
        </small>
      </div>
    </div>
  )
}

function Lista({ itens, assuntos, ler, vazio, filtro }: { itens: ItemV[]; assuntos: Assunto[]; ler: (ids: string[]) => void; vazio: string; filtro?: boolean }) {
  const [soNovas, setSoNovas] = useState(Boolean(filtro))
  const [ass, setAss] = useState<string>('')
  const [busca, setBusca] = useState('')
  const q = busca.trim().toLowerCase()
  const lista = itens.filter(i => (!soNovas || !i.lido) && (!ass || i.assunto === ass) && (!q || i.titulo.toLowerCase().includes(q) || i.resumo?.toLowerCase().includes(q)))
  return (
    <section className="bc-lista">
      <div className="bc-filtros">
        <label className="bc-busca"><Search size={15} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Procurar nas manchetes" /></label>
        <select value={ass} onChange={e => setAss(e.target.value)} aria-label="Assunto"><option value="">Todos os assuntos</option>{assuntos.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>
        {filtro && <label className="bc-check"><input type="checkbox" checked={soNovas} onChange={e => setSoNovas(e.target.checked)} /> Só as novas</label>}
        {filtro && lista.some(i => !i.lido) && <button className="botao secundario" onClick={() => ler(lista.filter(i => !i.lido).map(i => i.id))}><CheckCheck size={15} /> Marcar como lidas</button>}
      </div>
      {!lista.length ? <p className="bc-vazio">{itens.length ? 'Nada com esse filtro.' : vazio}</p>
        : <div className="bc-linhas">{lista.slice(0, 300).map(i => <Noticia key={i.id} i={i} ler={ler} tipo="linha" />)}</div>}
    </section>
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
