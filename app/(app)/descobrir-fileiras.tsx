'use client'
// As fileiras do Descobrir. Cada uma tem o seu formato, tirado do mundo dela: telão e película nos filmes, lombadas e estante nos livros,
// placar e mapa nos jogos, discos e parada na música. Na capa só o "+"; tocar abre o painel (sugestoes.tsx).
import { useEffect, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Pause, Play, Plus } from 'lucide-react'
import { imgIgdb } from '@/lib/jogos'
import { hojeSP } from '@/lib/linguagem'
import { useCorDe } from './cor-capa'
import { Capa } from './cultura-comum'
import { Fileira } from './cultura-nova'
import { MESES } from './mundo-comum'
import { useSom } from './musica/som'
import { acharNoSpotify, resumoDoLivro, type ItemSug, type Semente, type TipoSug } from './sugestoes-acoes'
import './descobrir.css'

export type Ctx = { tipo: TipoSug; abrir: (i: ItemSug) => void; guardar: (i: ItemSug) => void; guardados: Set<string>; aberto: string | null; nomeGuardar: string }
type P = { l: ItemSug[]; c: Ctx; semente?: Semente; fim?: React.ReactNode }
type Formato = { titulo: string | ((s?: Semente) => string); nota?: string; F: (p: P & { titulo: string; nota?: string }) => React.ReactNode }

export const capaSug = (i: ItemSug, tipo: TipoSug) => <Capa img={i.img} titulo={i.titulo} sub={i.sub} forma={tipo === 'musica' ? 'q' : tipo === 'livro' ? 'l' : 'p'} />
const useCor = (i: { titulo: string; img: string | null } | null) => useCorDe(i ? { titulo: i.titulo, capa: i.img, foto: null } : null)
const n1 = (n: number | null) => n == null ? '' : String(n).replace('.', ',')
const num = (s: React.ReactNode, c = '') => <span className={`ds-num ${c}`}>{s}</span>
const larguraDe = (t: string) => [...t].reduce((s, x) => (s * 31 + x.charCodeAt(0)) % 997, 7) // varia por título, sempre igual para o mesmo

function Mais({ i, c }: { i: ItemSug; c: Ctx }) {
  const ja = c.guardados.has(i.chave)
  return <button className={`ds-ad${ja ? ' ok' : ''}`} disabled={ja} onClick={() => c.guardar(i)} aria-label={`${ja ? 'Na sua lista' : `Guardar em ${c.nomeGuardar}`}: ${i.titulo}`}>{ja ? <Check size={19} strokeWidth={2.4} /> : <Plus size={19} strokeWidth={2.4} />}</button>
}
const Nome = ({ i, s }: { i: ItemSug; s?: React.ReactNode }) => <><span className="ds-n">{i.titulo}</span><span className="ds-s">{s ?? i.sub}</span></>
const Cx = ({ i, c, children }: { i: ItemSug; c: Ctx; children?: React.ReactNode }) => <span className="ds-cx">{capaSug(i, c.tipo)}{children}</span>

/** Um item: o que se vê abre o painel; o "+" guarda. */
function It({ i, c, classe = '', estilo, rotulo, children }: { i: ItemSug; c: Ctx; classe?: string; estilo?: Record<string, string>; rotulo?: string; children: React.ReactNode }) {
  const cor = useCor(i)
  return <div className={`ds-it ${classe}`} data-on={c.aberto === i.chave || undefined} style={{ ...cor, ...estilo } as React.CSSProperties}><button className="ds-ab" onClick={() => c.abrir(i)} aria-label={rotulo ?? i.titulo}>{children}</button><Mais i={i} c={c} /></div>
}
function Cor({ i, classe, estilo, children }: { i: { titulo: string; img: string | null }; classe: string; estilo?: Record<string, string>; children: React.ReactNode }) {
  return <div className={classe} style={{ ...useCor(i), ...estilo } as React.CSSProperties}>{children}</div>
}
const Pux = ({ s, tipo, arte }: { s?: Semente; tipo: TipoSug; arte?: React.ReactNode }) => s ? <div className="ds-pux"><span className="ds-cx">{arte ?? <Capa img={s.img} titulo={s.titulo} forma={tipo === 'musica' ? 'q' : tipo === 'livro' ? 'l' : 'p'} />}</span><div><span>{s.nota ? `Você deu ${s.nota} a` : 'Você gostou de'}</span><b>{s.titulo}</b></div></div> : null
const Sec = ({ titulo, nota, children }: { titulo: string; nota?: string; children: React.ReactNode }) => <section className="ct-fil"><header><h3>{titulo}{nota && <small>{nota}</small>}</h3></header>{children}</section>
const Botoes = ({ i, c }: { i: ItemSug; c: Ctx }) => { const ja = c.guardados.has(i.chave); return <><button className="ct-bt" disabled={ja} onClick={() => c.guardar(i)}>{ja ? <Check size={17} /> : <Plus size={17} />}{ja ? 'Na sua lista' : c.nomeGuardar}</button><button className="ct-bt v" onClick={() => c.abrir(i)}>Ver mais</button></> }
function useVez(l: ItemSug[]) {
  const [k, setK] = useState(0)
  const i = ((k % l.length) + l.length) % l.length
  return { i: l[i], k: i, ir: setK, setas: l.length > 1 ? <span className="ds-setas"><button className="ds-red" onClick={() => setK(i - 1)} aria-label="Anterior"><ChevronLeft size={20} /></button><button className="ds-red" onClick={() => setK(i + 1)} aria-label="Próximo"><ChevronRight size={20} /></button></span> : null }
}
/** Fileira comum que rola de lado, com um formato por item. */
const rolar = (classe: string, item: (i: ItemSug, c: Ctx, k: number) => React.ReactNode, moldura?: (t: React.ReactNode, p: P) => React.ReactNode) => function Rolar(p: P & { titulo: string; nota?: string }) {
  return <Fileira titulo={p.titulo} n={p.nota} classe={`ds-t ${classe}`} moldura={moldura ? t => moldura(t, p) : undefined}>{p.l.map((i, k) => item(i, p.c, k))}{p.fim}</Fileira>
}
const simples = (i: ItemSug, c: Ctx) => <It key={i.chave} i={i} c={c}><Cx i={i} c={c} /></It>
const comNome = (i: ItemSug, c: Ctx) => <It key={i.chave} i={i} c={c}><Cx i={i} c={c} /><Nome i={i} /></It>
const porque = (s?: Semente) => `Porque você gostou de ${s?.titulo ?? '…'}`

// ---------- Filmes ----------
function Telao({ l, c, titulo }: P & { titulo: string }) {
  const { i, setas } = useVez(l), cor = useCor(i)
  return <Sec titulo={titulo}><div className="ds-telao" style={cor}>
    <button className="ds-tela" key={i.chave} onClick={() => c.abrir(i)} aria-label={i.titulo}>{i.salvar.fundo ? <img src={`https://image.tmdb.org/t/p/w1280${i.salvar.fundo}`} alt="" /> : i.img && <img className="p" src={i.img} alt="" />}
      <span className="tx"><span>{i.porque}</span><span className="titulo">{i.titulo}</span><span>{i.sub}</span></span></button>
    <div className="ds-bar"><Botoes i={i} c={c} />{setas}</div>
    <div className="ds-polt" aria-hidden>{Array.from({ length: 30 }, (_, k) => <i key={k} />)}</div><div className="ds-polt b" aria-hidden>{Array.from({ length: 28 }, (_, k) => <i key={k} />)}</div></div></Sec>
}
const hora = (min: number) => { const t = 21 * 60 + min; return `${Math.floor(t / 60) % 24}h${t % 60 ? String(t % 60).padStart(2, '0') : ''}` }
const Noite = ({ l, c, titulo, nota }: P & { titulo: string; nota?: string }) => <Sec titulo={titulo} nota={nota}><div className="ds-noite"><div className="reg" aria-hidden><span>21h</span><span>22h</span><span>23h</span></div>
  {l.map(i => <Cor key={i.chave} i={i} classe="ds-nt" estilo={{ '--l': `${(i.min ?? 90) / 1.2}%` }}><button className="ds-mini" onClick={() => c.abrir(i)} tabIndex={-1} aria-hidden><Cx i={i} c={c} /></button><button className="bx" onClick={() => c.abrir(i)}><b>{i.titulo}</b><span>até {hora(i.min ?? 90)}</span></button><Mais i={i} c={c} /></Cor>)}</div></Sec>
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
const diaSemana = (d: string) => SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]
const mes = (d: string) => MESES[Number(d.slice(5, 7)) - 1]

// ---------- Livros ----------
function Aberto({ l, c, titulo }: P & { titulo: string }) {
  const { i, setas } = useVez(l), cor = useCor(i)
  const [txt, setTxt] = useState<Record<string, string>>({})
  useEffect(() => { let vivo = true; if (txt[i.chave] == null) void resumoDoLivro(i.titulo, i.salvar.autor ?? '', i.link).then(r => { if (vivo) setTxt(t => ({ ...t, [i.chave]: r.resumo ?? '' })) }, () => {}); return () => { vivo = false } }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  return <Sec titulo={titulo}><div className="ds-aberto"><div><span>{i.porque}</span><h4>{i.titulo}</h4><p>{txt[i.chave] || i.sub}</p><div className="ds-bar"><Botoes i={i} c={c} />{setas}</div></div>
    <div className="dr" style={cor}><button className="ds-ab" onClick={() => c.abrir(i)} aria-label={i.titulo}><Cx i={i} c={c} /></button></div></div></Sec>
}
const Pilha = ({ l, c, titulo, nota }: P & { titulo: string; nota?: string }) => <Sec titulo={titulo} nota={nota}><div className="ds-pilha">{l.slice(0, 7).map((i, k) => <It key={i.chave} i={i} c={c} rotulo={`${k + 1}º: ${i.titulo}`} estilo={{ '--l': `${76 + larguraDe(i.titulo) % 25}%`, '--h': `${Math.max(48, Math.min(88, 40 + (i.salvar.paginas ?? 220) / 11))}px` }}><span className="ds-lomh">{num(k + 1)}<b>{i.titulo}</b><small>{i.salvar.autor?.split(',')[0]}</small></span></It>)}</div></Sec>
const Finos = ({ l, c, titulo, nota }: P & { titulo: string; nota?: string }) => <Sec titulo={titulo} nota={nota}><div className="ds-finos">{l.slice(0, 18).map(i => <Cor key={i.chave} i={i} classe="ds-lv" estilo={{ '--l': `${Math.round((i.salvar.paginas ?? 120) / 2.6 + 10)}px`, '--h': `${206 + larguraDe(i.titulo) % 48}px` }}><button className="ds-lomv" onClick={() => c.abrir(i)} aria-label={`${i.titulo}, ${i.salvar.paginas} páginas`}><b>{i.titulo}</b><small>{i.salvar.paginas}</small></button></Cor>)}</div><p className="ds-su">A grossura da lombada é o número de páginas.</p></Sec>

// ---------- Jogos ----------
function Selecao({ l: todos, c, titulo, nota }: P & { titulo: string; nota?: string }) {
  const l = todos.slice(0, 6), { i, k, ir } = useVez(l), cor = useCor(i), fundo = imgIgdb(i.salvar.fundo, '1080p')
  return <Sec titulo={titulo} nota={nota}><div className="ds-sele"><div className="gr" style={cor}>{fundo ? <img key={fundo} src={fundo} alt="" /> : null}<span>{i.porque}</span><span className="titulo">{i.titulo}</span><span>{i.sub}</span><div className="ds-bar"><Botoes i={i} c={c} /></div></div>
    <div className="ro ds-mini">{l.map((y, n) => <button key={y.chave} aria-pressed={n === k} aria-label={y.titulo} onClick={() => ir(n)}>{capaSug(y, c.tipo)}</button>)}</div></div></Sec>
}
const Placar = ({ l, c, titulo, nota }: P & { titulo: string; nota?: string }) => { const max = Math.max(1, ...l.map(i => i.peso ?? 0)); return <Sec titulo={titulo} nota={nota}><div className="ds-plac">{l.slice(0, 7).map((i, k) =>
  <div key={i.chave} className="ds-pr ds-mini" style={{ '--l': `${Math.max(10, (i.peso ?? 0) / max * 100)}%` } as React.CSSProperties}><button className="ds-pl" onClick={() => c.abrir(i)}>{num(k + 1)}<Cx i={i} c={c} /><b>{i.titulo}</b><span className="ba" /><span className="q">{i.extra}</span></button><Mais i={i} c={c} /></div>)}</div></Sec> }
const Mapa = ({ l, c, titulo, semente }: P & { titulo: string }) => <Sec titulo={titulo}><div className="ds-mapa ds-mini"><div><Pux s={semente} tipo={c.tipo} />{l.slice(0, 8).map((i, k) => <div key={i.chave} className={`fase f${k % 2}`}><span className="lk" aria-hidden /><It i={i} c={c}><Cx i={i} c={c} /><span className="ds-n">{i.titulo}</span></It></div>)}</div></div></Sec>
const faltam = (d: string) => Math.max(0, Math.round((Date.parse(d) - Date.parse(hojeSP().data)) / 864e5))
const dataLonga = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' })

// ---------- Música ----------
function Parada({ l, c, titulo, nota }: P & { titulo: string; nota?: string }) {
  const som = useSom()
  const [tocada, setTocada] = useState<Record<string, string>>({}), [indo, setIndo] = useState<string | null>(null)
  const tocar = async (i: ItemSug) => {
    if (som.tocando && tocada[i.chave] === som.tocando.uri) return void som.alternar()
    const artista = i.salvar.artista ?? '', fora = () => window.open(`https://open.spotify.com/search/${encodeURIComponent(`${i.faixa} ${artista}`)}`, '_blank', 'noopener')
    if (!som.conectado) return void fora()
    setIndo(i.chave)
    const r = await acharNoSpotify('track', i.faixa ?? i.titulo, artista).catch(() => null); setIndo(null)
    if (!r?.item) return void fora()
    setTocada(t => ({ ...t, [i.chave]: r.item!.uri })); void som.tocar(r.item.uri)
  }
  return <Sec titulo={titulo} nota={nota}><div className="ds-parada">{l.slice(0, 12).map((i, k) => { const on = Boolean(som.tocando && tocada[i.chave] === som.tocando.uri && !som.tocando.pausado)
    return <div key={i.chave} className="ds-lf ds-mini">{num(k + 1)}<button onClick={() => c.abrir(i)} aria-label={`Ver o álbum ${i.titulo}`}><Cx i={i} c={c} /></button><span><b>{i.faixa}</b><small>{i.salvar.artista}</small></span><button className="ds-red" disabled={indo === i.chave} onClick={() => void tocar(i)} aria-label={`${on ? 'Pausar' : 'Tocar'} ${i.faixa}`}>{on ? <Pause size={20} /> : <Play size={20} />}</button></div> })}</div></Sec>
}
function Semana({ l, c, titulo, nota }: P & { titulo: string; nota?: string }) {
  const dias = [...new Set(l.map(i => i.data ?? '').filter(d => d.length === 10))].sort().slice(-5)
  if (!dias.length) return rolar('ds-sq', comNome)({ l, c, titulo, nota })
  return <Sec titulo={titulo} nota={nota}><div className="ds-semana">{dias.map(d => <div key={d} className="di"><h4>{num(Number(d.slice(8)))}{diaSemana(d).slice(0, 3)}, {mes(d)}</h4>{l.filter(i => i.data === d).slice(0, 3).map(i => comNome(i, c))}</div>)}</div></Sec>
}

export const FORMATOS: Record<TipoSug, { fixas: string[]; pool: string[]; f: Record<string, Formato> }> = {
  filme: { fixas: ['voce', 'alta'], pool: ['porque', 'noite', 'estreias', 'brasil', 'bem'], f: {
    voce: { titulo: 'Para você', F: Telao },
    alta: { titulo: 'Em alta', nota: 'esta semana', F: rolar('ds-rank', (i, c, k) => <It key={i.chave} i={i} c={c} rotulo={`${k + 1}º: ${i.titulo}`}>{num(k + 1)}<Cx i={i} c={c} /></It>) },
    porque: { titulo: porque, F: rolar('', simples, (t, p) => <div className="ds-pelic"><Pux s={p.semente} tipo="filme" />{t}</div>) },
    noite: { titulo: 'Cabe na noite', nota: 'começando às 21h', F: Noite },
    estreias: { titulo: 'Estreias', nota: 'nos cinemas', F: rolar('ds-ingr', (i, c) => <It key={i.chave} i={i} c={c}><span className="ds-ing"><Cx i={i} c={c} /><span className="m"><b>{i.titulo}</b><small>{diaSemana(i.data!)}</small></span><span className="d">{num(Number(i.data!.slice(8)))}{mes(i.data!)}</span></span></It>) },
    brasil: { titulo: 'Feito no Brasil', F: rolar('', simples, t => <div className="ds-muro">{t}</div>) },
    bem: { titulo: 'Bem avaliados', nota: 'que você ainda não viu', F: rolar('ds-mold', (i, c) => <It key={i.chave} i={i} c={c}><Cx i={i} c={c} /><span className="pl">{num(n1(i.nota))}<span><Nome i={i} /></span></span></It>) },
  } },
  livro: { fixas: ['voce', 'alta'], pool: ['finos', 'porque', 'cordel', 'decada', 'bem', 'pt'], f: {
    voce: { titulo: 'Para você', F: Aberto },
    alta: { titulo: 'Em alta', nota: 'esta semana', F: Pilha },
    finos: { titulo: 'Finos', nota: 'até 200 páginas', F: Finos },
    porque: { titulo: porque, F: rolar('ds-est', simples, (t, p) => <div className="ds-estante"><Pux s={p.semente} tipo="livro" />{t}</div>) },
    cordel: { titulo: 'Literatura brasileira', F: rolar('', simples, t => <div className="ds-cordel">{t}</div>) },
    decada: { titulo: 'Uma década por vez', F: rolar('', comNome) },
    bem: { titulo: 'Bem avaliados', nota: 'pelos leitores', F: rolar('ds-fita', (i, c) => <It key={i.chave} i={i} c={c}><Cx i={i} c={c}><span className="mk">{num(n1(i.nota))}</span></Cx><Nome i={i} /></It>) },
    pt: { titulo: 'Em português', nota: 'com edição em português', F: rolar('ds-cinta', (i, c) => <It key={i.chave} i={i} c={c}><Cx i={i} c={c}><span className="ci">Edição em<br />português</span></Cx><Nome i={i} /></It>) },
  } },
  jogo: { fixas: ['voce', 'alta'], pool: ['curtos', 'porque', 'breve', 'aclamados', 'estudio', 'novos'], f: {
    voce: { titulo: 'Para você', nota: 'escolha um', F: Selecao },
    alta: { titulo: 'Em alta', nota: 'os mais comentados do ano', F: Placar },
    curtos: { titulo: 'Curtos para zerar', nota: 'até 10 horas', F: rolar('ds-cur', (i, c) => <It key={i.chave} i={i} c={c}><span className="to ds-mini"><Cx i={i} c={c} />{num(<>{i.horas}<small> h</small></>)}</span><span className="cel" aria-hidden>{Array.from({ length: 10 }, (_, k) => <i key={k} className={k < (i.horas ?? 0) ? 'o' : ''} />)}</span><Nome i={i} /></It>) },
    porque: { titulo: porque, F: Mapa },
    breve: { titulo: 'Chegam em breve', F: rolar('ds-brv', (i, c) => { const d = faltam(i.data ?? ''); return <It key={i.chave} i={i} c={c} rotulo={`${i.titulo}, em ${d} dias`}>{i.salvar.fundo && <img src={imgIgdb(i.salvar.fundo, 'screenshot_big')!} alt="" loading="lazy" />}<span><b>{i.titulo}</b>{i.sub}</span><span className="dig">{String(d).split('').map((x, k) => <i key={k} className="ds-num">{x}</i>)}<b>{d === 1 ? 'dia' : 'dias'}</b></span></It> }) },
    aclamados: { titulo: 'Aclamados', nota: 'nota da crítica', F: rolar('ds-acl', (i, c) => <It key={i.chave} i={i} c={c}><Cx i={i} c={c} /><span className="m">{num(i.nota)}<span><b>{i.titulo}</b><span className="ds-s">{i.sub}</span></span></span></It>) },
    estudio: { titulo: 'Do mesmo estúdio', F: rolar('', comNome, (t, p) => <Cor classe="ds-stu" i={{ titulo: p.semente?.titulo ?? '', img: p.semente?.img ?? null }}><div><p>{p.semente?.motivo}</p><p className="titulo">{p.semente?.nome}</p></div>{t}</Cor>) },
    novos: { titulo: 'Lançamentos', nota: 'últimos 3 meses', F: rolar('ds-cart', (i, c) => <It key={i.chave} i={i} c={c}><Cx i={i} c={c} />{i.data && <span className="dt">{dataLonga(i.data)}</span>}<Nome i={i} /></It>) },
  } },
  musica: { fixas: ['voce', 'alta'], pool: ['porque', 'semana', 'premiados', 'parecidos', 'anos'], f: {
    voce: { titulo: 'Dos seus artistas', F: rolar('ds-dsc', (i, c) => <It key={i.chave} i={i} c={c}><Cx i={i} c={c}><span className="ds-disco" /></Cx><Nome i={i} /></It>) },
    alta: { titulo: 'Mais tocadas no Brasil', nota: 'hoje', F: Parada },
    porque: { titulo: porque, F: rolar('fl', simples, (t, p) => <div className="ds-caixa"><Cor classe="cp" i={{ titulo: p.semente?.titulo ?? '', img: p.semente?.img ?? null }}><Pux s={p.semente} tipo="musica" arte={<span className="ds-disco" />} /></Cor>{t}</div>) },
    semana: { titulo: 'Lançamentos', nota: 'por dia', F: Semana },
    premiados: { titulo: 'Premiados', F: rolar('ds-ouros', (i, c) => <It key={i.chave} i={i} c={c}><span className="ds-cx ds-mini"><span className="ds-disco ouro" />{capaSug(i, c.tipo)}</span><span className="pr1">{i.premio}</span><Nome i={i} /></It>) },
    parecidos: { titulo: 'Artistas parecidos', nota: 'com quem você mais ouve', F: rolar('ds-par', (i, c) => <It key={i.chave} i={i} c={c} rotulo={`${i.salvar.artista}: ${i.titulo}`}><span className="ds-cx ds-mini"><Capa img={i.foto ?? i.img} titulo={i.salvar.artista ?? ''} forma="q" /><span className="o"><Capa img={i.parece?.img ?? null} titulo={i.parece?.nome ?? ''} forma="q" /></span></span><span className="ds-n">{i.salvar.artista}</span><span className="ds-s">parece com {i.parece?.nome}</span></It>) },
    anos: { titulo: 'Faz anos este mês', F: rolar('ds-anos', (i, c) => <It key={i.chave} i={i} c={c} rotulo={`${i.titulo}: ${i.anos} anos`}>{num(i.anos)}<Cx i={i} c={c} /><span className="t"><Nome i={i} /></span></It>) },
    genero: { titulo: 'Gênero', F: rolar('ds-sq', comNome) },
  } },
}
/** As três fileiras do dia: a lista gira de três em três, então tudo aparece em dois dias. */
export const doDia = (pool: string[], fora: Set<string>) => { const d = Math.floor(Date.parse(hojeSP().data) / 864e5); return pool.map((_, i) => pool[(d * 3 + i) % pool.length]).filter(id => !fora.has(id)).slice(0, 3) }
export const DECADAS = [1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010]
