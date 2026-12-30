'use client'
// Descobrir: receitas novas e reais do TudoGostoso. Pedir à IA, a seleção do dia e um mural sem fim com filtros.
// Os números com ≈ são estimativa da IA pelo nome; ao abrir a receita, a conta é refeita pelos ingredientes.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bookmark, BookOpen, CalendarPlus, Check, ExternalLink, Leaf, RefreshCw, Shuffle, Sparkles } from 'lucide-react'
import { maisDias, REFEICOES } from '@/lib/casa'
import { deLink, fotoNova, GRUPOS, linkNovo, VITRINES, type Estimativa, type Novidade } from '@/lib/descobrir'
import { casar } from '@/lib/receitas'
import type { Rascunho } from '@/lib/receitas-ia'
import { guardarNova } from './acoes'
import { DIAS_L, dm, ds, linhaNova, nomeTipo, Topo } from './pecas'
import { linhaIng, type Ctx } from './tela'

export async function pedir<T>(corpo: Record<string, unknown>): Promise<T & { erro?: string }> {
  try { return await (await fetch('/api/receitas/descobrir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })).json() }
  catch { return { erro: 'Sem conexão. Tente de novo.' } as T & { erro?: string } }
}
const numero = (u: string) => u.split('-')[0]
export const contaCurta = (e: Estimativa) => `≈ ${e.kcal} kcal, ${e.prot} g prot.`

type Filtros = { filtro: string; fit: boolean; rapida: boolean; proteina: boolean; leve: boolean }
type Fala = { pedido: string; fala: string; itens: Novidade[]; erro?: string }
type Mural = { itens: Novidade[]; lote: number; fim: boolean; semente: string }
const nova = () => Math.random().toString(36).slice(2, 10)
const vazio = (): Mural => ({ itens: [], lote: 0, fim: false, semente: nova() })
// Trocar de aba não perde o lugar: fica na memória da página até recarregar.
const guardado: { filtros: Filtros; mural: Mural; contas: Record<string, Estimativa>; dia: { data: string; itens: Novidade[] } | null; falas: Fala[] } =
  { filtros: { filtro: 'tudo', fit: false, rapida: false, proteina: false, leve: false }, mural: { itens: [], lote: 0, fim: false, semente: '' }, contas: {}, dia: null, falas: [] }

export function FotoNova({ f, grande }: { f: string; grande?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="k-ft"><img src={fotoNova(f)} alt="" loading={grande ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" draggable={false} onError={e => { const i = e.currentTarget, p = fotoNova(f, true); if (i.src !== p) i.src = p }} /></span>
}

export function Descobrir(p: Ctx) {
  const [filtros, setFiltros] = useState(guardado.filtros), [mural, setMural] = useState<Mural>(guardado.mural), [contas, setContas] = useState(guardado.contas)
  const [carregando, setCarregando] = useState(false), [erro, setErro] = useState(''), [semConta, setSemConta] = useState('')
  const [dia, setDia] = useState(guardado.dia?.data === p.hoje ? guardado.dia.itens : null), [erroDia, setErroDia] = useState(''), [montando, setMontando] = useState(false)
  const [falas, setFalas] = useState(guardado.falas), [texto, setTexto] = useState(''), [pensando, setPensando] = useState(''), [salvando, setSalvando] = useState<string | null>(null)
  const noCaderno = useMemo(() => new Map(p.receitas.flatMap(r => { const n = deLink(r.fonte_url); return n ? [[n, r.id]] : [] })), [p.receitas])
  const vez = useRef(0), ocupado = useRef(false), fimDaPagina = useRef<HTMLDivElement>(null)
  useEffect(() => { Object.assign(guardado, { filtros, mural, contas, falas }) }, [filtros, mural, contas, falas])

  const juntar = useCallback((m: Record<string, Estimativa>) => setContas(c => ({ ...c, ...m })), [])
  const daLista = useCallback((l: Novidade[]) => juntar(Object.fromEntries(l.flatMap(x => x.est ? [[x.u, x.est]] : []))), [juntar])

  const carregar = useCallback(async (m: Mural, f: Filtros) => {
    if (ocupado.current) return
    ocupado.current = true
    const minha = vez.current
    setCarregando(true); setErro('')
    const semente = m.semente || nova(), r = await pedir<{ itens?: Novidade[]; fim?: boolean }>({ o: 'mural', filtro: f.filtro, fit: f.fit && f.filtro === 'tudo', lote: m.lote, semente })
    if (minha !== vez.current) return // o filtro mudou no meio: este lote não serve mais
    ocupado.current = false; setCarregando(false)
    if (r.erro || !r.itens) return setErro(r.erro ?? 'Não consegui carregar agora.')
    const ja = new Set(m.itens.map(x => numero(x.u))), novos = r.itens.filter(x => !ja.has(numero(x.u)))
    setMural({ itens: [...m.itens, ...novos], lote: m.lote + 1, fim: Boolean(r.fim), semente })
    daLista(novos)
    const faltam = novos.filter(x => !x.est).map(({ u, n }) => ({ u, n }))
    if (!faltam.length) return
    const c = await pedir<{ contas?: Record<string, Estimativa> }>({ o: 'contas', itens: faltam })
    if (c.contas) { juntar(c.contas); setSemConta('') } else setSemConta(c.erro ?? '')
  }, [daLista, juntar])
  const recomecar = (f: Filtros) => { vez.current++; ocupado.current = false; const m = vazio(); setFiltros(f); setMural(m); void carregar(m, f) }
  const mudar = (m: Partial<Filtros>) => {
    const f = { ...filtros, ...m }
    // Tempo, proteína e calorias filtram o que já veio; o resto muda o que buscar no site.
    if (f.filtro !== filtros.filtro || (f.fit !== filtros.fit && f.filtro === 'tudo')) recomecar(f); else setFiltros(f)
  }

  const contada = filtros.rapida || filtros.proteina || filtros.leve || (filtros.fit && filtros.filtro !== 'tudo')
  const visiveis = useMemo(() => !contada ? mural.itens : mural.itens.filter(x => {
    const e = contas[x.u]
    return e && (!filtros.rapida || (e.min != null && e.min <= 30)) && (!filtros.proteina || e.prot >= 25) && (!filtros.leve || e.kcal <= 400) && (!filtros.fit || e.fit || x.fit)
  }), [mural.itens, contas, contada, filtros])
  // Filtro apertado não pode disparar buscas sem parar: quando rende pouco, quem pede mais é você.
  const sozinho = !mural.fim && !erro && (mural.lote < 3 || visiveis.length >= mural.lote * 5)
  useEffect(() => {
    const el = fimDaPagina.current
    if (!el || !sozinho || carregando) return
    const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) void carregar(mural, filtros) }, { rootMargin: '900px' })
    o.observe(el); return () => o.disconnect()
  }, [sozinho, carregando, mural, filtros, carregar])

  const montarDia = useCallback(async (outra: boolean) => {
    setMontando(true); setErroDia('')
    const r = await pedir<{ itens?: Novidade[]; semTabela?: boolean }>({ o: 'dia', outra })
    setMontando(false)
    if (r.erro || !r.itens) return setErroDia(r.erro ?? 'Não consegui montar agora.')
    setDia(r.itens); guardado.dia = { data: p.hoje, itens: r.itens }; daLista(r.itens)
    if (r.semTabela) setErroDia('Para guardar a seleção do dia, rode a migração 0064 no Supabase.')
  }, [daLista, p.hoje])
  const pediuDia = useRef(false)
  useEffect(() => { if (!dia && !pediuDia.current) { pediuDia.current = true; void montarDia(false) } }, [dia, montarDia])

  const conversar = async (t: string) => {
    const pedido = t.trim()
    if (!pedido || pensando) return
    setPensando(pedido); setTexto('')
    const r = await pedir<{ fala?: string; itens?: Novidade[] }>({ o: 'conversa', pedido, antes: falas.slice(0, 3).reverse().map(f => ({ pedido: f.pedido, nomes: f.itens.map(x => x.n) })), vistas: falas.flatMap(f => f.itens.map(x => x.u)).slice(0, 60) })
    setPensando(''); if (r.itens) daLista(r.itens)
    if (r.erro) setTexto(pedido)
    setFalas([{ pedido, fala: r.fala ?? '', itens: r.itens ?? [], erro: r.erro }, ...falas.filter(f => !f.erro)])
  }

  const abrir = (x: Novidade) => p.abrirDlg(<DialogoNova key={x.u} {...p} x={x} inicial={contas[x.u] ?? null} salva={noCaderno.get(numero(x.u))} aoContar={e => juntar({ [x.u]: e })} />)
  const guardar = async (x: Novidade) => {
    setSalvando(x.u)
    const r = await guardarNova(x.u, contas[x.u] ?? null).catch(() => ({ erro: 'Sem conexão. Tente de novo.', id: undefined }))
    setSalvando(null); const id = r.id
    p.avisar(r.erro ?? `${x.n} foi para Quero testar`, !r.erro && id ? { nome: 'Ver', fazer: () => p.verReceita(id) } : undefined)
  }
  const cartao = (x: Novidade) => {
    const e = contas[x.u], tem = noCaderno.get(numero(x.u))
    return <article key={x.u} className="k-rc d-novo"><FotoNova f={x.f} />
      <button className="k-abre" onClick={() => abrir(x)}><b>{x.n}</b><span>{e ? <>{e.min ? `${e.min} min, ` : ''}{contaCurta(e)}</> : x.v ? `${x.v} avaliações` : ''}</span></button>
      <div className="k-topo">{e?.fit || (x.fit && !e) ? <span className="d-fit"><Leaf />Fit</span> : <i />}
        <a href={linkNovo(x.u)} target="_blank" rel="noreferrer" draggable={false} aria-label={`Ver ${x.n} no TudoGostoso`} title="Original no TudoGostoso"><ExternalLink /></a>
        <button className={tem ? 'k-on' : 'k-claro'} disabled={salvando === x.u} aria-busy={salvando === x.u} onClick={() => tem ? p.verReceita(tem) : guardar(x)} aria-label={tem ? `${x.n} já está no caderno: abrir` : `Guardar ${x.n} em Quero testar`} title={tem ? 'Já está no caderno' : 'Guardar em Quero testar'}>{tem ? <Check /> : <Bookmark />}</button></div></article>
  }
  const comMotivo = (x: Novidade) => <div key={x.u} className="d-mot">{cartao(x)}{x.motivo && <p>{x.motivo}</p>}</div>
  const fantasmas = (n: number) => Array.from({ length: n }, (_, k) => <div key={`f${k}`} className="k-rc d-fant" aria-hidden />)
  const chave = (nome: string, k: 'fit' | 'rapida' | 'proteina' | 'leve') => <button className="k-chip" aria-pressed={filtros[k]} onClick={() => mudar({ [k]: !filtros[k] })}>{k === 'fit' && <Leaf />}{nome}</button>
  const doGrupo = GRUPOS.some(([g]) => g === filtros.filtro)

  return <>
    <form className="k-campo" onSubmit={e => { e.preventDefault(); void conversar(texto) }}><label><Sparkles /><input value={texto} onChange={e => setTexto(e.target.value)} placeholder="Peça à IA: jantar fit com frango, sem forno" aria-label="Pedir receitas à IA" autoComplete="off" enterKeyHint="send" maxLength={300} /></label>
      <button className="k-bt k-pri d-pedir" disabled={!texto.trim() || Boolean(pensando)}>Pedir</button></form>
    {!falas.length && !pensando && <div className="k-chips">{['Jantar fit rápido', 'Marmita para a semana', 'Café da manhã com proteína', 'Algo diferente com o que tenho'].map(t => <button key={t} className="k-chip" onClick={() => conversar(t)}>{t}</button>)}</div>}
    <div aria-live="polite">
      {pensando && <section className="d-fala"><h2>{pensando}</h2><p>Procurando no site…</p><div className="k-desl">{fantasmas(5)}</div></section>}
      {falas.map((f, i) => <section key={falas.length - i} className="d-fala"><h2>{f.pedido}</h2><p>{f.erro ?? f.fala}</p>{f.itens.length > 0 && <div className="k-desl">{f.itens.map(comMotivo)}</div>}</section>)}
      {falas.length > 0 && !pensando && <button className="k-bt k-txt" onClick={() => setFalas([])}>Limpar conversa</button>}
    </div>

    <section className="k-fil"><header><h2 className="titulo">Seleção do dia</h2>{(dia || erroDia) && <button className="k-bt k-txt" disabled={montando} onClick={() => montarDia(Boolean(dia))}><RefreshCw />{dia ? 'Outra' : 'Tentar de novo'}</button>}</header>
      {erroDia && <p className="k-sua">{erroDia}</p>}
      {montando ? <><p className="k-sua" role="status">Escolhendo pelo que você tem em casa e pelo seu gosto…</p><div className="k-desl">{fantasmas(6)}</div></>
        : dia && (dia.length ? <div className="k-desl">{dia.map(comMotivo)}</div> : <p className="livre">Não achei nada novo hoje. Toque em Outra.</p>)}</section>

    <section className="k-fil k-tds"><header><h2 className="titulo">Mural</h2><button className="k-bt k-txt" onClick={() => recomecar(filtros)}><Shuffle />Misturar</button></header>
      <div className="k-chips">{GRUPOS.map(([g, n]) => <button key={g} className="k-chip" aria-pressed={filtros.filtro === g} onClick={() => mudar({ filtro: g })}>{n}</button>)}</div>
      <div className="k-chips"><select className="k-chip" value={doGrupo ? '' : filtros.filtro} onChange={e => mudar({ filtro: e.target.value || 'tudo' })} aria-label="Ingrediente ou prato"><option value="">Ingrediente ou prato</option>{[...VITRINES].sort((a, b) => a.n.localeCompare(b.n)).map(v => <option key={v.s} value={v.s}>{v.n}</option>)}</select>
        {chave('Fit', 'fit')}{chave('Até 30 min', 'rapida')}{chave('25 g ou mais de proteína', 'proteina')}{chave('Até 400 kcal', 'leve')}</div>
      <p className="k-sua d-nota">{semConta ? `Sem calorias e proteína agora: ${semConta}` : '≈ é estimativa da IA pelo nome, por porção. Ao abrir, ela refaz a conta pelos ingredientes.'}</p>
      <div className="k-grade d-grade">{visiveis.map(cartao)}{carregando && fantasmas(6)}</div>
      {erro ? <div className="k-linha"><p className="k-sua">{erro}</p><button className="k-bt" onClick={() => carregar(mural, filtros)}>Tentar de novo</button></div>
        : mural.fim && !carregando ? <p className="livre">{visiveis.length ? 'Você viu tudo deste filtro.' : 'Nada com esses filtros.'}</p>
          : !sozinho && !carregando && <div className="k-linha"><p className="k-sua">{visiveis.length ? 'Estes filtros deixam passar pouca coisa.' : 'Nada com esses filtros até aqui.'}</p><button className="k-bt" onClick={() => carregar(mural, filtros)}>Procurar mais</button></div>}
      <div ref={fimDaPagina} /></section>
  </>
}

/** A receita nova por inteiro, antes de entrar no caderno. */
function DialogoNova({ x, inicial, salva, aoContar, ...p }: Ctx & { x: Novidade; inicial: Estimativa | null; salva?: string; aoContar: (e: Estimativa) => void }) {
  const [r, setR] = useState<Rascunho | null>(null), [erro, setErro] = useState(''), [est, setEst] = useState(inicial), [id, setId] = useState(salva), [ocupado, setOcupado] = useState(false)
  const [pondo, setPondo] = useState(false), [data, setData] = useState(p.hoje), [tipo, setTipo] = useState('jantar')
  const contar = useRef(aoContar)
  useEffect(() => {
    let vivo = true
    void (async () => {
      const a = await pedir<{ receita?: Rascunho; est?: Estimativa | null }>({ o: 'abrir', u: x.u })
      if (!vivo) return
      if (a.erro || !a.receita) return setErro(a.erro ?? 'Não consegui ler esta receita.')
      setR(a.receita); if (a.est) setEst(a.est)
      if (a.est?.certo) return
      const c = await pedir<{ est?: Estimativa | null }>({ o: 'conta', u: x.u })
      if (vivo && c.est) { setEst(c.est); contar.current(c.est) }
    })()
    return () => { vivo = false }
  }, [x.u])
  const casa = p.estoque.filter(e => e.quantidade > 0 && e.estado !== 'acabou'), tem = r?.ingredientes.map(i => Boolean(casar(i.nome, casa))) ?? []
  const guardar = async () => {
    if (id) return id
    setOcupado(true)
    const g = await guardarNova(x.u, est).catch(() => ({ erro: 'Sem conexão. Tente de novo.', id: undefined }))
    setOcupado(false)
    if (g.erro || !g.id) { p.avisar(g.erro ?? 'Não consegui guardar.'); return null }
    setId(g.id); return g.id
  }
  const por = async () => {
    const rid = await guardar()
    if (!rid) return
    p.fechar(); p.mexer(`${x.n} no ${nomeTipo(tipo).toLowerCase()} de ${data === p.hoje ? 'hoje' : dm(data)}`, { tirar: [], por: [linhaNova({ data, tipo, receita_id: rid })] })
  }
  return <div className="item-form d-ficha">
    <Topo titulo="Receita nova" fechar={p.fechar} />
    <div className="k-heroi"><FotoNova f={x.f} grande /></div>
    <h3 className="k-nome">{x.n}</h3>
    <p className="k-sua">{[(r?.tempo ?? est?.min) && `${r?.tempo ?? est?.min} min`, r?.porcoes && `${r.porcoes} ${r.porcoes === 1 ? 'porção' : 'porções'}`, x.v > 0 && `${x.v} avaliações no site`].filter(Boolean).join(', ')}</p>
    {est && <div className="d-conta"><span><b>{est.kcal}</b>kcal</span><span><b>{est.prot} g</b>proteína</span>{est.fit && <span className="d-fit"><Leaf />Fit</span>}<small>Por porção. {est.certo ? 'Estimativa da IA pelos ingredientes.' : 'Estimativa da IA pelo nome.'}</small></div>}
    {id ? <button className="k-bt k-pri" onClick={() => { p.fechar(); p.verReceita(id) }}><BookOpen />Abrir no caderno</button>
      : <button className="k-bt k-pri" disabled={ocupado || Boolean(erro)} onClick={async () => { if (await guardar()) p.avisar('Guardada em Quero testar') }}><Bookmark />{ocupado ? 'Guardando…' : 'Guardar em Quero testar'}</button>}
    {!pondo ? <div className="k-linha"><button className="k-bt" disabled={Boolean(erro)} onClick={() => setPondo(true)}><CalendarPlus />Pôr no cardápio</button><a className="k-bt" href={linkNovo(x.u)} target="_blank" rel="noreferrer"><ExternalLink />Ver no TudoGostoso</a></div>
      : <div className="k-linha"><select className="k-cx k-auto" value={data} onChange={e => setData(e.target.value)} aria-label="Dia">{Array.from({ length: 14 }, (_, k) => maisDias(p.hoje, k)).map((d, k) => <option key={d} value={d}>{k === 0 ? 'hoje' : k === 1 ? 'amanhã' : `${DIAS_L[ds(d)]}, ${dm(d)}`}</option>)}</select>
        <select className="k-cx k-auto" value={tipo} onChange={e => setTipo(e.target.value)} aria-label="Refeição">{REFEICOES.map(([t, n]) => <option key={t} value={t}>{n}</option>)}</select><button className="k-bt k-pri" disabled={ocupado} onClick={por}><Check />Pôr</button></div>}
    {erro ? <p>{erro}</p> : !r ? <p className="k-sua" role="status">Lendo a receita…</p> : <>
      <h3 className="k-h3">Ingredientes{casa.length > 0 && <small>{tem.filter(Boolean).length} de {tem.length} em casa</small>}</h3>
      <ul className="d-ing">{r.ingredientes.map((i, k) => <li key={k} className={tem[k] ? 'd-tem' : ''}>{linhaIng(i)}{tem[k] && <Check aria-label="tem em casa" />}</li>)}</ul>
      <h3 className="k-h3">Preparo</h3>
      {r.passos.length ? <ol className="d-pas">{r.passos.map((s, k) => <li key={k}>{s.t}</li>)}</ol> : <p>O site não trouxe o preparo aqui. Veja no TudoGostoso.</p>}
    </>}
  </div>
}
