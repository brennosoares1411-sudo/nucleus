'use client'
// Trocas de música: a conversa de músicas entre você e uma pessoa. A mesma tela serve à aba Música › Trocas
// e à página da pessoa (/r/<token>); muda só quem é "eu". Toca embutido (YouTube) ou abre no YouTube Music.
// Primeiro o que falta ouvir, em destaque; o resto em fileiras. Tocar numa música abre o painel dela, com a conversa.
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ExternalLink, Play, Plus, Send, Square, Trash2, X } from 'lucide-react'
import { capaYoutube, embedYoutube, linkYtMusic } from '@/lib/youtube'
import { MAX_COMENTARIO, REACOES, type Comentario, type Reacao, type Rec } from '@/lib/trocas'
import { useCorDe } from '../cor-capa'
import { Fileira } from '../cultura-nova'
import { Bloco, Painel, Parte } from '../painel'
import { MenuMais, type ItemMais } from '../topo-acoes'
import '../cultura.css'
import './trocas.css'

type R = { erro?: string }
export type AcoesTroca = {
  enviar: (link: string, mensagem: string) => Promise<R>
  reagir: (id: string, r: Reacao | null) => Promise<R>
  ouvir: (id: string) => Promise<R>
  apagar: (id: string) => Promise<R>
  previa: (link: string) => Promise<{ erro?: string; id?: string; titulo?: string; artista?: string }>
  comentar: (recId: string, texto: string) => Promise<R>
  lerComentarios: (recId: string) => Promise<R>
  apagarComentario: (id: string) => Promise<R>
}

function haQuanto(iso: string) {
  const s = (Date.now() - Date.parse(iso)) / 1000
  if (s < 60) return 'agora'
  if (s < 3600) return `há ${Math.floor(s / 60)} min`
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`
  if (s < 86400 * 7) return `há ${Math.floor(s / 86400)} ${Math.floor(s / 86400) === 1 ? 'dia' : 'dias'}`
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

/** Caixa de mandar música: cola o link, vê a prévia, escreve um recado. */
function MandarMusica({ para, acoes, avisar, fechar }: { para: string; acoes: AcoesTroca; avisar: (t: string) => void; fechar: () => void }) {
  const [link, setLink] = useState(''), [msg, setMsg] = useState('')
  const [previa, setPrevia] = useState<{ id: string; titulo: string; artista: string } | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, iniciar] = useTransition()
  useEffect(() => {
    setPrevia(null); setErro('')
    if (link.trim().length < 8) return
    const t = setTimeout(async () => {
      const r = await acoes.previa(link)
      if (r.erro || !r.id) setErro(r.erro ?? 'Link não reconhecido.')
      else setPrevia({ id: r.id, titulo: r.titulo ?? '', artista: r.artista ?? '' })
    }, 350)
    return () => clearTimeout(t)
  }, [link]) // eslint-disable-line react-hooks/exhaustive-deps
  const mandar = () => iniciar(async () => {
    const r = await acoes.enviar(link, msg)
    if (r.erro) return avisar(r.erro)
    avisar(`Mandada para ${para}`); fechar()
  })
  return (
    <form className="tc-mandar" onSubmit={e => { e.preventDefault(); if (previa) mandar() }}>
      <div className="tc-campo">
        <input value={link} onChange={e => setLink(e.target.value)} placeholder="Cole o link do YouTube Music" inputMode="url" autoFocus aria-label="Link da música" />
        {link && <button type="button" onClick={() => setLink('')} aria-label="Limpar"><X size={16} /></button>}
      </div>
      {!link && <small className="tc-ajuda">No YouTube Music: ⋯ › Compartilhar › Copiar link.</small>}
      {erro && <small className="tc-erro">{erro}</small>}
      {previa && <div className="tc-previa">
        <span className="cu-capa q tc-capa pequena"><img src={capaYoutube(previa.id)} alt="" /></span>
        <span><b>{previa.titulo}</b><small>{previa.artista}</small></span>
      </div>}
      {previa && <textarea value={msg} onChange={e => setMsg(e.target.value)} rows={2} maxLength={500} placeholder={`Um recado para ${para} (opcional)`} />}
      <div className="pn-bar"><button className="ct-bt" disabled={!previa || ocupado}><Send size={16} />{ocupado ? 'Mandando…' : `Mandar para ${para}`}</button><button type="button" className="ct-bt v" onClick={fechar}>Cancelar</button></div>
    </form>
  )
}

const QUERIDAS = ['amei', 'fogo'] as Reacao[]
const corDaCapa = (r: Rec) => ({ titulo: r.titulo, capa: `https://i.ytimg.com/vi/${r.video_id}/mqdefault.jpg`, foto: null })
const CapaYt = ({ r }: { r: Rec }) => <span className="cu-capa q tc-capa"><img src={capaYoutube(r.video_id)} alt="" loading="lazy" /></span>

/** A página das Trocas: o que falta ouvir em destaque, as fileiras e o painel de cada música (tocar, reagir, conversar). */
export function Trocas({ eu, nomeOutro, recs, comentarios, acoes, avisar, menu = [], topo }: { eu: 'dono' | 'pessoa'; nomeOutro: string; recs: Rec[]; comentarios: Comentario[]; acoes: AcoesTroca; avisar: (t: string) => void; menu?: ItemMais[]; topo?: React.ReactNode }) {
  const router = useRouter()
  const [mandando, setMandando] = useState(false)
  const [fixa, setFixa] = useState<string | null>(null) // a do destaque fica até você passar, mesmo depois de ouvida
  const [aberta, setAberta] = useState<string | null>(null)
  const [toca, setToca] = useState<{ id: string; no: 'destaque' | 'painel' } | null>(null)
  const [lidos, setLidos] = useState<Set<string>>(() => new Set())
  const [local, setLocal] = useState<Record<string, Partial<Rec> | null>>({})
  const [, iniciar] = useTransition()
  useEffect(() => setLocal({}), [recs])
  const lista = useMemo(() => recs.filter(r => local[r.id] !== null).map(r => ({ ...r, ...local[r.id] })), [recs, local])
  const minha = (r: Rec) => eu === 'dono' ? r.de_mim : !r.de_mim
  const mudar = (id: string, m: Partial<Rec> | null, f: () => Promise<R>) => {
    setLocal(l => ({ ...l, [id]: m === null ? null : { ...l[id], ...m } }))
    iniciar(async () => { const r = await f(); if (r.erro) { setLocal(l => { const n = { ...l }; delete n[id]; return n }); avisar(r.erro) } })
  }
  const ouvir = (r: Rec) => { if (!minha(r) && !r.ouvida_em) mudar(r.id, { ouvida_em: new Date().toISOString() }, () => acoes.ouvir(r.id)) }
  const reagir = (r: Rec, k: Reacao) => { const v = r.reacao === k ? null : k; mudar(r.id, { reacao: v, ouvida_em: r.ouvida_em ?? new Date().toISOString() }, () => acoes.reagir(r.id, v)) }

  // Conversa de cada música; "não lido" = do outro lado e sem lido_em.
  const meuComentario = (c: Comentario) => eu === 'dono' ? c.de_mim : !c.de_mim
  const porRec = useMemo(() => {
    const m = new Map<string, Comentario[]>()
    for (const c of comentarios) m.set(c.rec_id, [...(m.get(c.rec_id) ?? []), c])
    return m
  }, [comentarios])
  const pendentes = (id: string) => (porRec.get(id) ?? []).filter(c => !meuComentario(c) && !c.lido_em && !lidos.has(c.id)).map(c => c.id)
  // Veio da notificação (#c-<música>): abre o painel dela.
  useEffect(() => {
    const m = location.hash.match(/^#c-([0-9a-f-]{36})$/)
    if (!m || !recs.some(r => r.id === m[1])) return
    setAberta(m[1]); history.replaceState(history.state, '', location.pathname + location.search)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Painel aberto: o que o outro escreveu ali fica lido (também o que chegar enquanto está aberto) e a tela busca novidades a cada 8 s.
  const pendentesAqui = aberta ? pendentes(aberta).join() : ''
  useEffect(() => {
    if (!aberta || !pendentesAqui) return
    setLidos(l => { const n = new Set(l); pendentesAqui.split(',').forEach(id => n.add(id)); return n })
    void acoes.lerComentarios(aberta)
  }, [aberta, pendentesAqui]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!aberta) return
    const t = setInterval(() => { if (document.visibilityState === 'visible') router.refresh() }, 8000)
    return () => clearInterval(t)
  }, [aberta, router])

  const recebidas = lista.filter(r => !minha(r)), falta = recebidas.filter(r => !r.ouvida_em)
  const t = recebidas.find(r => r.id === fixa) ?? falta[0] ?? recebidas[0], outras = falta.filter(r => r.id !== t?.id)
  const abrir = (r: Rec) => { setAberta(r.id); if (toca?.no === 'painel') setToca(null) }
  const fechar = () => { setAberta(null); if (toca?.no === 'painel') setToca(null) }
  const tocar = (r: Rec, no: 'destaque' | 'painel') => { if (toca?.id === r.id) return setToca(null); if (no === 'destaque') setFixa(r.id); setToca({ id: r.id, no }); ouvir(r) }
  const cartao = (r: Rec, sub: string) => { const n = pendentes(r.id).length
    return <div key={r.id} className="tc-it" data-on={aberta === r.id || undefined}><button onClick={() => abrir(r)} aria-label={`Abrir ${r.titulo}${n ? `, ${n} ${n === 1 ? 'comentário novo' : 'comentários novos'}` : ''}`}>
      <span className="tc-cx"><CapaYt r={r} />{n > 0 ? <span className="tc-selo n">{n}</span> : r.reacao ? <span className="tc-selo">{REACOES[r.reacao][0]}</span> : null}</span><b>{r.titulo}</b><small>{sub}</small></button></div> }
  const fileira = (titulo: string, l: Rec[], sub: (r: Rec) => string, n?: string) => l.length > 0 && <Fileira titulo={titulo} n={n} classe="tc-t">{l.map(r => cartao(r, sub(r)))}</Fileira>
  const doPainel = lista.find(r => r.id === aberta)

  return (
    <div className="tc">
      <div className="tc-topo">
        {topo}
        <p>{falta.length ? <><b>{nomeOutro}</b> mandou {falta.length} que você não ouviu</> : recebidas.length ? <>Você está em dia com <b>{nomeOutro}</b></> : <><b>{nomeOutro}</b> ainda não mandou nada</>}</p>
        <button className="ct-bt" aria-expanded={mandando} onClick={() => setMandando(!mandando)}><Plus size={18} />Mandar música</button>
        {menu.length > 0 && <MenuMais itens={menu} />}
      </div>
      {mandando && <MandarMusica para={nomeOutro} acoes={acoes} avisar={avisar} fechar={() => setMandando(false)} />}
      {t && <Destaque key={t.id} r={t} nomeOutro={nomeOutro} tocando={toca?.id === t.id} player={toca?.id === t.id && toca.no === 'destaque'} tocar={() => tocar(t, 'destaque')} ouvir={() => ouvir(t)} reagir={k => { setFixa(t.id); reagir(t, k) }} abrir={() => abrir(t)}
        conversa={(porRec.get(t.id) ?? []).length} novos={pendentes(t.id).length} proxima={outras.length ? () => { setToca(null); setFixa(outras[0].id) } : undefined} />}
      {!lista.length && <p className="ct-vazio"><b>Nenhuma música por aqui ainda.</b> Toque em “Mandar música” e cole um link do YouTube Music.</p>}
      {fileira('Para ouvir', outras, r => r.mensagem ? `“${r.mensagem}”` : r.artista ?? '')}
      {fileira('Você mandou', lista.filter(minha), r => r.reacao ? `${nomeOutro}: ${REACOES[r.reacao][1].toLowerCase()}` : r.ouvida_em ? `${nomeOutro} ouviu` : `${nomeOutro} ainda não ouviu`)}
      {fileira('As que mais gostaram', lista.filter(r => r.reacao && QUERIDAS.includes(r.reacao)), r => minha(r) ? 'você mandou' : `${nomeOutro} mandou`, 'dos dois lados')}
      {fileira('Já ouvidas', recebidas.filter(r => r.ouvida_em && r.id !== t?.id), r => haQuanto(r.criado_em))}

      {doPainel && <Painel key={doPainel.id} titulo={doPainel.titulo} sub={`${doPainel.artista ? `${doPainel.artista}. ` : ''}${minha(doPainel) ? 'Você mandou' : `${nomeOutro} mandou`} ${haQuanto(doPainel.criado_em)}`} arte={corDaCapa(doPainel)} quadrada capa={<CapaYt r={doPainel} />} fechar={fechar}
        menu={[{ nome: 'Abrir no YouTube Music', icone: ExternalLink, onClick: () => { ouvir(doPainel); window.open(linkYtMusic(doPainel.video_id), '_blank', 'noopener') } },
          ...(minha(doPainel) ? [{ nome: 'Apagar', icone: Trash2, onClick: () => { if (confirm(`Apagar “${doPainel.titulo}” da troca?`)) { fechar(); mudar(doPainel.id, null, () => acoes.apagar(doPainel.id)) } } }] : [])]}>
        <Bloco>
          <button className="ct-bt" onClick={() => tocar(doPainel, 'painel')}>{toca?.id === doPainel.id ? <><Square size={16} fill="currentColor" />Parar</> : <><Play size={17} fill="currentColor" />Tocar</>}</button>
          {toca?.id === doPainel.id && toca.no === 'painel' && <Player r={doPainel} />}
          {minha(doPainel) ? <p>{doPainel.reacao ? `${nomeOutro}: ${REACOES[doPainel.reacao][0]} ${REACOES[doPainel.reacao][1]}` : doPainel.ouvida_em ? `${nomeOutro} ouviu, mas ainda não reagiu` : `${nomeOutro} ainda não ouviu`}</p> : <Reacoes r={doPainel} reagir={k => reagir(doPainel, k)} />}
        </Bloco>
        <Parte titulo="Conversa"><Papo rec={doPainel} minha={minha(doPainel)} lista={porRec.get(doPainel.id) ?? []} meu={meuComentario} nomeOutro={nomeOutro} acoes={acoes} avisar={avisar} /></Parte>
      </Painel>}
    </div>
  )
}

const Player = ({ r }: { r: Rec }) => <div className="tc-player"><iframe src={embedYoutube(r.video_id)} title={r.titulo} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /></div>
const Reacoes = ({ r, reagir }: { r: Rec; reagir: (k: Reacao) => void }) => <div className="tc-rea" role="group" aria-label="Reagir">{(Object.keys(REACOES) as Reacao[]).map(k => <button key={k} aria-pressed={r.reacao === k} aria-label={REACOES[k][1]} title={REACOES[k][1]} onClick={() => reagir(k)}>{REACOES[k][0]}</button>)}</div>

function Destaque({ r, nomeOutro, tocando, player, tocar, ouvir, reagir, abrir, conversa, novos, proxima }: { r: Rec; nomeOutro: string; tocando: boolean; player: boolean; tocar: () => void; ouvir: () => void; reagir: (k: Reacao) => void; abrir: () => void; conversa: number; novos: number; proxima?: () => void }) {
  const cor = useCorDe(corDaCapa(r))
  return (
    <section className="tc-dest" style={cor} aria-label={`${nomeOutro} mandou ${r.titulo}`}>
      <div>
        <p>{nomeOutro} mandou {haQuanto(r.criado_em)}</p>
        <h2 className="titulo">{r.titulo}</h2>
        {r.artista && <p>{r.artista}</p>}
        {r.mensagem && <p className="tc-rc">{r.mensagem}</p>}
        <div className="pn-bar tc-ac"><button className="ct-bt" onClick={tocar}>{tocando ? <><Square size={16} fill="currentColor" />Parar</> : <><Play size={17} fill="currentColor" />Tocar</>}</button><Reacoes r={r} reagir={reagir} /></div>
        {player && <Player r={r} />}
        <div className="pn-bar"><button className="pn-lnk" onClick={abrir}>{novos ? `${novos} ${novos === 1 ? 'comentário novo' : 'comentários novos'}` : conversa ? `Conversa (${conversa})` : 'Comentar'}</button>
          <a className="pn-lnk" href={linkYtMusic(r.video_id)} target="_blank" rel="noreferrer" onClick={ouvir}>Abrir no YouTube Music</a>{proxima && <button className="pn-lnk" onClick={proxima}>Próxima</button>}</div>
      </div>
      <button className="tc-arte" onClick={abrir} aria-label={`Abrir ${r.titulo}`}><CapaYt r={r} /><span className={`tc-disco${tocando ? ' on' : ''}`} /></button>
    </section>
  )
}

type Pendente = { id: string; texto: string; criado_em: string }

/** O chat de uma música: balões (você à direita), campo para escrever, apagar o que é seu. */
function Papo({ rec, minha, lista, meu, nomeOutro, acoes, avisar }: { rec: Rec; minha: boolean; lista: Comentario[]; meu: (c: Comentario) => boolean; nomeOutro: string; acoes: AcoesTroca; avisar: (t: string) => void }) {
  const [texto, setTexto] = useState('')
  const [pendentes, setPendentes] = useState<Pendente[]>([])
  const [escondidos, setEscondidos] = useState<Set<string>>(() => new Set())
  const [, iniciar] = useTransition()
  const rolagem = useRef<HTMLDivElement>(null)
  const falas = [...lista.filter(c => !escondidos.has(c.id)).map(c => ({ id: c.id, texto: c.texto, criado_em: c.criado_em, minha: meu(c), lido: Boolean(c.lido_em), indo: false })),
    ...pendentes.map(p => ({ ...p, minha: true, lido: false, indo: true }))]
  useEffect(() => { const el = rolagem.current; if (el) el.scrollTop = el.scrollHeight }, [falas.length])

  const mandar = () => {
    const t = texto.trim()
    if (!t) return
    const p = { id: `p-${Date.now()}`, texto: t, criado_em: new Date().toISOString() }
    setPendentes(l => [...l, p]); setTexto('')
    iniciar(async () => {
      const r = await acoes.comentar(rec.id, t)
      setPendentes(l => l.filter(x => x.id !== p.id))
      if (r.erro) { avisar(r.erro); setTexto(v => v || t) }
    })
  }
  const apagar = (id: string) => {
    setEscondidos(s => new Set(s).add(id))
    iniciar(async () => {
      const r = await acoes.apagarComentario(id)
      if (r.erro) { setEscondidos(s => { const n = new Set(s); n.delete(id); return n }); avisar(r.erro) }
    })
  }
  const ultimaMinha = falas.findLastIndex(f => f.minha && !f.indo)

  return (
    <div className="tc-papo">
      <div className="tc-papo-lista" ref={rolagem} aria-live="polite">
        {rec.mensagem && <div className={`tc-balao ${minha ? 'meu' : 'dele'}`}><p>{rec.mensagem}</p></div>}
        {!falas.length && !rec.mensagem && <p className="tc-papo-vazio">Ninguém comentou ainda.</p>}
        {falas.map((f, i) => (
          <div key={f.id} className={`tc-balao ${f.minha ? 'meu' : 'dele'}${f.indo ? ' indo' : ''}`}>
            <p>{f.texto}</p>
            <small>
              {f.indo ? 'mandando…' : haQuanto(f.criado_em)}
              {i === ultimaMinha && f.lido && ` · ${nomeOutro} viu`}
              {f.minha && !f.indo && <button onClick={() => apagar(f.id)} aria-label="Apagar comentário"><Trash2 size={12} /></button>}
            </small>
          </div>))}
      </div>
      <form className="tc-papo-campo" onSubmit={e => { e.preventDefault(); mandar() }}>
        <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={1} maxLength={MAX_COMENTARIO} enterKeyHint="send"
          placeholder={`Comentar com ${nomeOutro}…`} aria-label="Comentário"
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar() } }} />
        <button disabled={!texto.trim()} aria-label="Enviar comentário"><Send size={16} /></button>
      </form>
    </div>
  )
}
