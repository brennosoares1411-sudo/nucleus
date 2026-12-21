'use client'
// Banca: a edição de hoje, curta: a manchete e quatro notícias por assunto; "Ver mais" abre o assunto inteiro.
// A notícia abre no painel largo do lado (folha no iPhone), com o link do original. Fontes e assuntos ficam em "Mais".
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bookmark, Check, CheckCheck, ExternalLink, Plus, RefreshCw, Rss, Settings, Sparkles, Trash2 } from 'lucide-react'
import { Campo, Dialogo, useRodar } from '../mundo-comum'
import { estilo } from '../agenda/util'
import { Painel } from '../painel'
import { PaginaMundo, css } from '../mundo-novo'
import { haQuanto, primeiraPagina, semVeiculo } from '@/lib/banca'
import { normal } from '@/lib/mundo'
import { adicionarFonte, apagarAssunto, apagarFonte, atualizarBanca, guardar, lerArtigo, marcarLidas, salvarAssunto, sugerirFontes } from './acoes'
import './banca.css'

export type Assunto = { id: string; nome: string; cor: string | null; ordem: number }
export type Fonte = { id: string; assunto_id: string; nome: string; site: string | null; feed: string; atualizado_em: string | null; erro: string | null }
export type Item = { id: string; fonte_id: string; titulo: string; link: string; resumo: string | null; imagem: string | null; publicado_em: string; lido: boolean; guardado: boolean }
type Aba = 'banca' | 'tudo' | 'guardadas' | 'fontes'
type ItemV = Item & { fonte: string; assunto: string | null }

const CORES = ['#2dd2bf', '#5b8cff', '#ff6d4d', '#ffb51f', '#d38bff', '#34d27f', '#ff5fa2', '#9aa4b2']
const SUGESTOES = ['Brasil', 'Mundo', 'Economia', 'Tecnologia', 'Ciência', 'Cultura', 'Esporte', 'Política']
const POR_ASSUNTO = 4 // o destaque e mais três
const corDe = (a: Assunto, i: number) => a.cor ?? CORES[i % CORES.length]

export function TelaBanca({ pronto, assuntos, fontes, itens, abrir, abaInicial }: { pronto: boolean; assuntos: Assunto[]; fontes: Fonte[]; itens: Item[]; abrir: string | null; abaInicial: Aba }) {
  const router = useRouter()
  const [aba, setAba] = useState<'hoje' | 'guardadas'>(abaInicial === 'guardadas' ? 'guardadas' : 'hoje')
  const [assunto, setAssunto] = useState<string | null>(assuntos.some(a => a.id === abrir) ? abrir : null)
  const [busca, setBusca] = useState('')
  const [lidosAqui, setLidosAqui] = useState<Set<string>>(new Set())
  const [novoAssunto, setNovoAssunto] = useState(false)
  const [novaFonte, setNovaFonte] = useState<string | null>(null) // id do assunto
  const [verFontes, setVerFontes] = useState(abaInicial === 'fontes')
  const [sugerir, setSugerir] = useState<string | null>(null)
  const [lendo, setLendo] = useState<string | null>(null)
  const [atualizando, setAtualizando] = useState(false)

  const fonteDe = useMemo(() => new Map(fontes.map(f => [f.id, f])), [fontes])
  const cor = useMemo(() => new Map(assuntos.map((a, i) => [a.id, corDe(a, i)])), [assuntos])
  const todos: ItemV[] = useMemo(() => itens.map(i => { const f = fonteDe.get(i.fonte_id); return { ...i, lido: i.lido || lidosAqui.has(i.id), fonte: f?.nome.replace(/^Busca: /, '') ?? '', assunto: f?.assunto_id ?? null } }), [itens, fonteDe, lidosAqui])
  // O que você leu nesta visita continua na edição, apagado: a página não se rearruma enquanto você lê.
  const edicao = useMemo(() => { const novas = todos.map(i => lidosAqui.has(i.id) ? { ...i, lido: false } : i), capa = primeiraPagina(novas).manchete
    return { capa: capa?.id ?? null, por: new Map(assuntos.map(a => { const p = primeiraPagina(novas.filter(i => i.assunto === a.id && i.id !== capa?.id)); return [a.id, [p.manchete, ...p.destaques, ...p.demais].filter((i): i is ItemV => Boolean(i)).map(i => i.id)] })) } }, [todos, assuntos, lidosAqui])
  const porId = useMemo(() => new Map(todos.map(i => [i.id, i])), [todos])
  const pega = (ids: string[]) => ids.map(id => porId.get(id)).filter((i): i is ItemV => Boolean(i))

  const ler = (ids: string[]) => { if (!ids.length) return; setLidosAqui(s => new Set([...s, ...ids])); for (let k = 0; k < ids.length; k += 500) void marcarLidas(ids.slice(k, k + 500)) }
  const abrirNoticia = (i: ItemV) => { setLendo(i.id); if (!i.lido) ler([i.id]) }
  const recarregar = (tudo: boolean) => { setAtualizando(true); void atualizarBanca(tudo).then(x => { if (x.novas || tudo) router.refresh() }).finally(() => setAtualizando(false)) }

  // Ao abrir, relê as fontes que passaram de 20 minutos.
  const lido = useRef(false)
  useEffect(() => { if (lido.current || !pronto || !fontes.length) return; lido.current = true; recarregar(false) }, [pronto, fontes.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const q = normal(busca)
  const novas = todos.filter(i => !i.lido)
  const doAssunto = assuntos.find(a => a.id === assunto)
  const noFiltro = todos.filter(i => (aba !== 'guardadas' || i.guardado) && (!assunto || i.assunto === assunto) && (!q || normal(`${i.titulo} ${i.resumo ?? ''} ${i.fonte}`).includes(q)))
  const manchete = edicao.capa ? porId.get(edicao.capa) : null
  const escolher = (id: string | null) => { setAssunto(id); scrollTo({ top: 0 }) }
  const pinta = (i: ItemV) => css({ '--b': cor.get(i.assunto ?? '') ?? CORES[7] })
  const nomeA = (i: ItemV) => assuntos.find(a => a.id === i.assunto)?.nome ?? ''
  const lista = (l: ItemV[]) => <div className="bn-lista">{l.slice(0, 300).map(i => <Nota key={i.id} i={i} abrir={abrirNoticia} estiloCor={assunto ? undefined : pinta(i)} assunto={assunto ? '' : nomeA(i)} />)}</div>
  const aberta = lendo ? porId.get(lendo) : null
  const novasDoAssunto = noFiltro.filter(i => !i.lido)

  return (
    <PaginaMundo titulo="Banca" dica="Procurar nas notícias" busca={busca} setBusca={setBusca}
      menu={[
        { nome: atualizando ? 'Atualizando…' : 'Atualizar agora', icone: RefreshCw, onClick: () => recarregar(true) },
        { nome: 'Fontes e assuntos', icone: Settings, onClick: () => setVerFontes(true) },
        { nome: 'Nova fonte', icone: Rss, onClick: () => assuntos.length ? setNovaFonte(assunto ?? assuntos[0].id) : setNovoAssunto(true) },
        { nome: 'Novo assunto', icone: Plus, onClick: () => setNovoAssunto(true) },
      ]}
      abas={[{ id: 'hoje', nome: 'Hoje' }, { id: 'guardadas', nome: 'Guardadas' }]} aba={aba} mudar={a => { setAba(a); escolher(null) }}
      painel={<>
        {aberta && <Leitor key={aberta.id} i={aberta} assunto={nomeA(aberta)} cor={pinta(aberta)} fechar={() => setLendo(null)} />}
        {verFontes && <Dialogo titulo="Fontes e assuntos" fechar={() => setVerFontes(false)}>
          <Fontes assuntos={assuntos} fontes={fontes} todos={todos} novaFonte={setNovaFonte} sugerir={setSugerir} novoAssunto={() => setNovoAssunto(true)} /></Dialogo>}
        {sugerir && <SugerirFontes assunto={assuntos.find(a => a.id === sugerir)} fechar={() => setSugerir(null)} outra={() => { setNovaFonte(sugerir); setSugerir(null) }} />}
        {novoAssunto && <NovoAssunto n={assuntos.length} fechar={() => setNovoAssunto(false)} criado={id => { setNovoAssunto(false); setSugerir(id) }} />}
        {novaFonte && <NovaFonte assuntos={assuntos} inicial={novaFonte} fechar={() => setNovaFonte(null)} />}
      </>}>
      {!pronto && <p className="mn-nada">Falta rodar a migração <b>0028_banca.sql</b> no Supabase para a Banca funcionar.</p>}
      {pronto && !assuntos.length && <section className="mn-vz"><div><h2 className="titulo">Sobre o que você quer ler?</h2><p>Escolha um assunto e o Nucleus sugere as fontes. Dá para pôr outros depois.</p>
        <div className="mn-chs"><button className="mn-bt" onClick={() => setNovoAssunto(true)}><Plus />Outro assunto</button></div></div>
        <div className="mn-chs bn-assuntos">{SUGESTOES.map((s, i) => <button key={s} className="mn-ch" style={css({ '--b': CORES[i % CORES.length] })} onClick={() => void salvarAssunto({ nome: s, cor: CORES[i % CORES.length] }).then(r => { if (r.id) setSugerir(r.id) })}>{s}</button>)}</div></section>}

      {assuntos.length > 0 && <>
        <div className="mn-chs bn-assuntos"><button className="mn-ch bn-tudo" aria-pressed={!assunto} onClick={() => escolher(null)}>Tudo</button>
          {assuntos.map(a => <button key={a.id} className="mn-ch" style={css({ '--b': cor.get(a.id)! })} aria-pressed={assunto === a.id} onClick={() => escolher(assunto === a.id ? null : a.id)}>{a.nome}</button>)}</div>

        {aba === 'hoje' && !assunto && !q && <>
          {manchete && <Manchete i={manchete} abrir={abrirNoticia} cor={pinta(manchete)} assunto={nomeA(manchete)} />}
          {assuntos.map(a => { const ids = edicao.por.get(a.id) ?? [], l = pega(ids.slice(0, POR_ASSUNTO)), temFonte = fontes.some(f => f.assunto_id === a.id)
            if (temFonte && !l.length) return null
            return <section key={a.id} className="bn-sec" style={css({ '--b': cor.get(a.id)! })}>
              <header><h3 className="titulo">{a.nome}</h3>{ids.length > POR_ASSUNTO && <button onClick={() => escolher(a.id)}>Ver mais {ids.length - POR_ASSUNTO}</button>}</header>
              {!temFonte ? <p className="mn-sv">Sem fontes. <button className="mn-lnk" onClick={() => setSugerir(a.id)}>Ver sugestões de fontes</button></p>
                : <><Lead i={l[0]} abrir={abrirNoticia} /><div className="bn-notas">{l.slice(1).map(i => <Nota key={i.id} i={i} abrir={abrirNoticia} />)}</div></>}
            </section> })}
          <div className="bn-fim"><b className="titulo">{novas.length || manchete ? 'Fim da edição' : atualizando ? 'Buscando notícias…' : 'Tudo lido'}</b>
            {atualizando && <span className="mn-sv" role="status">Atualizando as fontes…</span>}
            {novas.length > 0 && <button className="mn-bt" onClick={() => ler(novas.map(i => i.id))}><CheckCheck />Marcar tudo como lido</button>}</div>
        </>}

        {(aba === 'guardadas' || assunto || q) && <>
          <div className="mn-volta"><h2>{q ? `Procurando “${busca.trim()}”` : aba === 'guardadas' ? 'Guardadas para depois' : doAssunto?.nome}<small>{noFiltro.length}</small></h2>
            {aba === 'hoje' && !q && novasDoAssunto.length > 0 && <button className="mn-bt s" onClick={() => ler(novasDoAssunto.map(i => i.id))}><CheckCheck />Marcar tudo como lido</button>}</div>
          {noFiltro.length ? lista(noFiltro)
            : <p className="mn-nada">{q ? 'Nada encontrado.' : aba === 'guardadas' ? 'Nada guardado. O marcador ao lado de uma notícia guarda para ler depois.' : <>Nada por aqui ainda. <button className="mn-lnk" onClick={() => setSugerir(assunto)}>Ver sugestões de fontes</button></>}</p>}
        </>}
      </>}
    </PaginaMundo>
  )
}

const Rodape = ({ i, assunto }: { i: ItemV; assunto?: string }) => <small>{[assunto, i.fonte, haQuanto(i.publicado_em)].filter(Boolean).join(' · ')}</small>

function Guardar({ i }: { i: ItemV }) {
  const { ocupado, rodar } = useRodar()
  return <button className="bn-gd" aria-pressed={i.guardado} disabled={ocupado} aria-label={i.guardado ? 'Tirar das guardadas' : 'Guardar para depois'} onClick={() => rodar(() => guardar(i.id, !i.guardado), i.guardado ? undefined : 'Guardada')}><Bookmark size={20} /></button>
}

/** Sem imagem (ou se ela não abrir), a manchete e o destaque viram um bloco na cor do assunto. */
function Manchete({ i, abrir, cor, assunto }: { i: ItemV; abrir: (i: ItemV) => void; cor: React.CSSProperties; assunto: string }) {
  const [falhou, setFalhou] = useState<string | null>(null)
  const img = i.imagem && falhou !== i.imagem
  return <button className={`bn-man${img ? '' : ' bn-so'}`} style={cor} onClick={() => abrir(i)}>
    <span><b>{assunto}</b><span><h2>{semVeiculo(i.titulo)}</h2>{i.resumo && <p>{i.resumo}</p>}</span><span>{i.fonte}, {haQuanto(i.publicado_em)}</span></span>
    {img && <img src={i.imagem!} alt="" referrerPolicy="no-referrer" onError={() => setFalhou(i.imagem)} />}</button>
}
function Lead({ i, abrir }: { i: ItemV; abrir: (i: ItemV) => void }) {
  const [falhou, setFalhou] = useState<string | null>(null)
  const img = i.imagem && falhou !== i.imagem
  return <div className={`bn-lead${img ? '' : ' bn-so'}${i.lido ? ' bn-lida' : ''}`}><button onClick={() => abrir(i)}>{img && <img src={i.imagem!} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setFalhou(i.imagem)} />}<h4>{semVeiculo(i.titulo)}</h4><Rodape i={i} /></button><Guardar i={i} /></div>
}
const Nota = ({ i, abrir, estiloCor, assunto }: { i: ItemV; abrir: (i: ItemV) => void; estiloCor?: React.CSSProperties; assunto?: string }) =>
  <div className={`bn-nota${i.lido ? ' bn-lida' : ''}`} style={estiloCor}><button onClick={() => abrir(i)}><b>{assunto && <i className="bn-pt" />}{semVeiculo(i.titulo)}</b><Rodape i={i} assunto={assunto} /></button><Guardar i={i} /></div>

/** A notícia aberta dentro do app: o texto que o site deixa ler, e o link do original sempre à mão. */
function Leitor({ i, assunto, cor, fechar }: { i: ItemV; assunto: string; cor: React.CSSProperties; fechar: () => void }) {
  const { ocupado, rodar } = useRodar()
  const [txt, setTxt] = useState<{ paragrafos?: string[]; imagem?: string | null; erro?: string } | null>(null)
  useEffect(() => { let vivo = true; void lerArtigo(i.link).then(r => { if (vivo) setTxt(r) }, () => { if (vivo) setTxt({ erro: 'sem resposta' }) }); return () => { vivo = false } }, [i.link])
  const img = txt?.imagem ?? i.imagem
  return (
    <Painel titulo={semVeiculo(i.titulo)} classe="mn-pn mn-largo" fechar={fechar} alto={<div className="bn-alto" style={cor}><p>{[assunto, i.fonte, haQuanto(i.publicado_em)].filter(Boolean).join(' · ')}</p><h2>{semVeiculo(i.titulo)}</h2></div>}>
      <div className="mn-chs"><button className="mn-bt" aria-pressed={i.guardado} disabled={ocupado} onClick={() => rodar(() => guardar(i.id, !i.guardado), i.guardado ? undefined : 'Guardada')}>{i.guardado ? <Check /> : <Bookmark />}{i.guardado ? 'Guardada' : 'Guardar'}</button>
        <a className="mn-bt s" href={i.link} target="_blank" rel="noreferrer"><ExternalLink />Abrir no site</a></div>
      <article className="bn-texto">
        {img && <img src={img} alt="" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = 'none' }} />}
        {!txt && <>{i.resumo && <p>{i.resumo}</p>}<p className="mn-sv" role="status">Carregando o texto…</p></>}
        {txt && (txt.paragrafos?.length ? txt.paragrafos.map((t, k) => <p key={k}>{t}</p>)
          : <>{i.resumo && <p>{i.resumo}</p>}<p className="mn-sv">O site não deixa ler o texto aqui{txt.erro ? ` (${txt.erro})` : ''}. <a href={i.link} target="_blank" rel="noreferrer">Abrir no site</a>.</p></>)}
      </article>
    </Painel>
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
