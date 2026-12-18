'use client'
// Trocas de música: a conversa de músicas entre você e uma pessoa. A mesma tela serve à aba Música › Trocas
// e à página dela (/r/<token>); muda só quem é "eu". Toca embutido (YouTube) ou abre no YouTube Music.
// Cada música tem o seu chat (comentários dos dois lados), que abre embaixo do cartão.
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ExternalLink, MessageCircle, Play, Send, Trash2, X } from 'lucide-react'
import { capaYoutube, embedYoutube, linkYtMusic } from '@/lib/youtube'
import { MAX_COMENTARIO, REACOES, type Comentario, type Reacao, type Rec } from '@/lib/trocas'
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
export function MandarMusica({ para, acoes, avisar }: { para: string; acoes: AcoesTroca; avisar: (t: string) => void }) {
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
    setLink(''); setMsg(''); setPrevia(null); avisar(`Mandada para ${para} 🎶`)
  })
  return (
    <form className="tr-mandar" onSubmit={e => { e.preventDefault(); if (previa) mandar() }}>
      <b className="tr-mandar-tit">Mandar uma música</b>
      <div className="tr-campo">
        <input value={link} onChange={e => setLink(e.target.value)} placeholder="Cole o link do YouTube Music" inputMode="url" aria-label="Link da música" />
        {link && <button type="button" onClick={() => setLink('')} aria-label="Limpar"><X size={16} /></button>}
      </div>
      {!link && <small className="tr-ajuda">No YouTube Music: ⋯ › Compartilhar › Copiar link.</small>}
      {erro && <small className="tr-erro">{erro}</small>}
      {previa && <div className="tr-previa">
        <span className="tr-capa pequena"><img src={capaYoutube(previa.id)} alt="" /></span>
        <span><b>{previa.titulo}</b><small>{previa.artista}</small></span>
      </div>}
      {previa && <textarea value={msg} onChange={e => setMsg(e.target.value)} rows={2} maxLength={500} placeholder={`Um recado para ${para} (opcional)`} />}
      <button className="tr-enviar" disabled={!previa || ocupado}><Send size={16} />{ocupado ? 'Mandando…' : `Mandar para ${para}`}</button>
    </form>
  )
}

export function Conversa({ eu, nomeOutro, recs, comentarios, acoes, avisar }: { eu: 'dono' | 'pessoa'; nomeOutro: string; recs: Rec[]; comentarios: Comentario[]; acoes: AcoesTroca; avisar: (t: string) => void }) {
  const router = useRouter()
  const [filtro, setFiltro] = useState<'tudo' | 'recebidas' | 'mandadas'>('tudo')
  const [tocando, setTocando] = useState<string | null>(null)
  const [papo, setPapo] = useState<string | null>(null)
  const [lidos, setLidos] = useState<Set<string>>(() => new Set())
  const [local, setLocal] = useState<Record<string, Partial<Rec> | null>>({})
  const [, iniciar] = useTransition()
  useEffect(() => setLocal({}), [recs])
  const minha = (r: Rec) => eu === 'dono' ? r.de_mim : !r.de_mim
  const lista = useMemo(() => recs.filter(r => local[r.id] !== null).map(r => ({ ...r, ...local[r.id] }))
    .filter(r => filtro === 'tudo' || (filtro === 'mandadas') === minha(r)), [recs, local, filtro]) // eslint-disable-line react-hooks/exhaustive-deps
  const novas = recs.filter(r => !minha(r) && !r.ouvida_em).length
  const mudar = (id: string, m: Partial<Rec> | null, f: () => Promise<R>) => {
    setLocal(l => ({ ...l, [id]: m === null ? null : { ...l[id], ...m } }))
    iniciar(async () => { const r = await f(); if (r.erro) { setLocal(l => { const n = { ...l }; delete n[id]; return n }); avisar(r.erro) } })
  }
  const ouvir = (r: Rec) => { if (!minha(r) && !r.ouvida_em) mudar(r.id, { ouvida_em: new Date().toISOString() }, () => acoes.ouvir(r.id)) }

  // Chat de cada música: comentários agrupados por música; "não lido" = do outro lado e sem lido_em.
  const meuComentario = (c: Comentario) => eu === 'dono' ? c.de_mim : !c.de_mim
  const porRec = useMemo(() => {
    const m = new Map<string, Comentario[]>()
    for (const c of comentarios) m.set(c.rec_id, [...(m.get(c.rec_id) ?? []), c])
    return m
  }, [comentarios])
  const naoLidos = (id: string) => (porRec.get(id) ?? []).filter(c => !meuComentario(c) && !c.lido_em && !lidos.has(c.id)).length
  // Veio da notificação (#c-<música>): abre o chat dela e rola até lá.
  useEffect(() => {
    const m = location.hash.match(/^#c-([0-9a-f-]{36})$/)
    if (!m || !recs.some(r => r.id === m[1])) return
    setPapo(m[1])
    requestAnimationFrame(() => document.getElementById(`c-${m[1]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Chat aberto: o que o outro escreveu ali fica lido (também o que chegar enquanto está aberto).
  const pendentesAqui = papo ? (porRec.get(papo) ?? []).filter(c => !meuComentario(c) && !c.lido_em && !lidos.has(c.id)).map(c => c.id).join() : ''
  useEffect(() => {
    if (!papo || !pendentesAqui) return
    setLidos(l => { const n = new Set(l); pendentesAqui.split(',').forEach(id => n.add(id)); return n })
    acoes.lerComentarios(papo)
  }, [papo, pendentesAqui]) // eslint-disable-line react-hooks/exhaustive-deps
  // Com um chat aberto, busca o que chegou a cada 8 s (só com a tela visível).
  useEffect(() => {
    if (!papo) return
    const t = setInterval(() => { if (document.visibilityState === 'visible') router.refresh() }, 8000)
    return () => clearInterval(t)
  }, [papo, router])

  return (
    <div className="tr-conversa">
      <div className="tr-filtros">
        {([['tudo', 'Tudo', recs.length], ['recebidas', 'Recebidas', novas ? `${novas} novas` : recs.filter(r => !minha(r)).length], ['mandadas', 'Mandadas', recs.filter(minha).length]] as const).map(([id, nome, n]) => (
          <button key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{nome}<small>{n}</small></button>))}
      </div>
      {!lista.length && <div className="tr-vazio"><span>🎧</span><b>{filtro === 'mandadas' ? 'Você ainda não mandou nada.' : filtro === 'recebidas' ? `${nomeOutro} ainda não mandou nada.` : 'Nenhuma música por aqui ainda.'}</b><small>Cole um link do YouTube Music para começar.</small></div>}
      {lista.map(r => {
        const eMinha = minha(r)
        return (
          <article key={r.id} id={`c-${r.id}`} className={`tr-card ${eMinha ? 'minha' : 'dele'}${!eMinha && !r.ouvida_em ? ' nova' : ''}`}>
            <div className="tr-quem">{eMinha ? 'Você mandou' : `${nomeOutro} mandou`} · {haQuanto(r.criado_em)}{!eMinha && !r.ouvida_em && <em>nova</em>}</div>
            <div className="tr-corpo">
              <button className="tr-capa" onClick={() => { setTocando(tocando === r.id ? null : r.id); ouvir(r) }} aria-label={`Tocar ${r.titulo}`}>
                <img src={capaYoutube(r.video_id)} alt="" loading="lazy" /><span className="tr-play"><Play size={20} fill="currentColor" /></span>
              </button>
              <div className="tr-info">
                <b>{r.titulo}</b>
                {r.artista && <small>{r.artista}</small>}
                {r.mensagem && <p className="tr-recado">“{r.mensagem}”</p>}
                <a className="tr-abrir" href={linkYtMusic(r.video_id)} target="_blank" rel="noreferrer" onClick={() => ouvir(r)}><ExternalLink size={14} />Abrir no YouTube Music</a>
              </div>
            </div>
            {tocando === r.id && <div className="tr-player"><iframe src={embedYoutube(r.video_id)} title={r.titulo} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /></div>}
            <div className="tr-pe">
              {eMinha
                ? <span className="tr-status">{r.reacao ? <><span className="tr-reacao-grande">{REACOES[r.reacao][0]}</span>{nomeOutro}: {REACOES[r.reacao][1].toLowerCase()}</> : r.ouvida_em ? `${nomeOutro} ouviu ✓` : `${nomeOutro} ainda não ouviu`}</span>
                : <div className="tr-reacoes" role="group" aria-label="Reagir">{(Object.keys(REACOES) as Reacao[]).map(k => (
                    <button key={k} aria-pressed={r.reacao === k} title={REACOES[k][1]}
                      onClick={() => mudar(r.id, { reacao: r.reacao === k ? null : k, ouvida_em: r.ouvida_em ?? new Date().toISOString() }, () => acoes.reagir(r.id, r.reacao === k ? null : k))}>{REACOES[k][0]}</button>))}</div>}
              <span className="tr-pe-dir">
                <BotaoPapo total={(porRec.get(r.id) ?? []).length} novos={naoLidos(r.id)} aberto={papo === r.id} onClick={() => setPapo(papo === r.id ? null : r.id)} />
                {eMinha && <button className="tr-lixo" onClick={() => mudar(r.id, null, () => acoes.apagar(r.id))} aria-label="Apagar"><Trash2 size={15} /></button>}
              </span>
            </div>
            {papo !== r.id && <Ultimo lista={porRec.get(r.id)} meu={meuComentario} nomeOutro={nomeOutro} onClick={() => setPapo(r.id)} />}
            {papo === r.id && <Papo rec={r} lista={porRec.get(r.id) ?? []} meu={meuComentario} nomeOutro={nomeOutro} acoes={acoes} avisar={avisar} />}
          </article>)
      })}
    </div>
  )
}

function BotaoPapo({ total, novos, aberto, onClick }: { total: number; novos: number; aberto: boolean; onClick: () => void }) {
  return (
    <button className={`tr-papo-btn${novos ? ' tem-novo' : ''}`} aria-expanded={aberto} onClick={onClick}
      aria-label={total ? `${total} ${total === 1 ? 'comentário' : 'comentários'}${novos ? `, ${novos} ${novos === 1 ? 'novo' : 'novos'}` : ''}` : 'Comentar'}>
      <MessageCircle size={16} />{total ? total : 'Comentar'}{novos > 0 && <em>{novos}</em>}
    </button>
  )
}

/** Chat fechado: mostra a última fala, para dar vontade de abrir. */
function Ultimo({ lista, meu, nomeOutro, onClick }: { lista?: Comentario[]; meu: (c: Comentario) => boolean; nomeOutro: string; onClick: () => void }) {
  const c = lista?.at(-1)
  if (!c) return null
  return <button className="tr-ultimo" onClick={onClick}><b>{meu(c) ? 'Você' : nomeOutro}:</b> {c.texto}</button>
}

type Pendente = { id: string; texto: string; criado_em: string }

/** O chat de uma música: balões (você à direita), campo para escrever, apagar o que é seu. */
function Papo({ rec, lista, meu, nomeOutro, acoes, avisar }: { rec: Rec; lista: Comentario[]; meu: (c: Comentario) => boolean; nomeOutro: string; acoes: AcoesTroca; avisar: (t: string) => void }) {
  const [texto, setTexto] = useState('')
  const [pendentes, setPendentes] = useState<Pendente[]>([])
  const [escondidos, setEscondidos] = useState<Set<string>>(() => new Set())
  const [, iniciar] = useTransition()
  const rolagem = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLTextAreaElement>(null)
  const falas = [...lista.filter(c => !escondidos.has(c.id)).map(c => ({ id: c.id, texto: c.texto, criado_em: c.criado_em, minha: meu(c), lido: Boolean(c.lido_em), indo: false })),
    ...pendentes.map(p => ({ ...p, minha: true, lido: false, indo: true }))]
  useEffect(() => { const el = rolagem.current; if (el) el.scrollTop = el.scrollHeight }, [falas.length])
  useEffect(() => { if (matchMedia('(hover: hover)').matches) campo.current?.focus() }, [])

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
    <div className="tr-papo">
      <div className="tr-papo-lista" ref={rolagem} aria-live="polite">
        {!falas.length && <p className="tr-papo-vazio">Ninguém comentou ainda. O que achou de <b>{rec.titulo}</b>?</p>}
        {falas.map((f, i) => (
          <div key={f.id} className={`tr-balao ${f.minha ? 'meu' : 'dele'}${f.indo ? ' indo' : ''}`}>
            <p>{f.texto}</p>
            <small>
              {f.indo ? 'mandando…' : haQuanto(f.criado_em)}
              {i === ultimaMinha && f.lido && ` · ${nomeOutro} viu`}
              {f.minha && !f.indo && <button onClick={() => apagar(f.id)} aria-label="Apagar comentário"><Trash2 size={12} /></button>}
            </small>
          </div>))}
      </div>
      <form className="tr-papo-campo" onSubmit={e => { e.preventDefault(); mandar() }}>
        <textarea ref={campo} value={texto} onChange={e => setTexto(e.target.value)} rows={1} maxLength={MAX_COMENTARIO} enterKeyHint="send"
          placeholder={`Comentar com ${nomeOutro}…`} aria-label="Comentário"
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar() } }} />
        <button disabled={!texto.trim()} aria-label="Enviar comentário"><Send size={16} /></button>
      </form>
    </div>
  )
}
