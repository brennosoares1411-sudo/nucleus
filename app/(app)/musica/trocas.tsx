'use client'
// Trocas de música: a conversa de músicas entre você e uma pessoa. A mesma tela serve à aba Música › Trocas
// e à página dela (/r/<token>); muda só quem é "eu". Toca embutido (YouTube) ou abre no YouTube Music.
import { useEffect, useMemo, useState, useTransition } from 'react'
import { ExternalLink, Play, Send, Trash2, X } from 'lucide-react'
import { capaYoutube, embedYoutube, linkYtMusic } from '@/lib/youtube'
import { REACOES, type Reacao, type Rec } from '@/lib/trocas'
import './trocas.css'

type R = { erro?: string }
export type AcoesTroca = {
  enviar: (link: string, mensagem: string) => Promise<R>
  reagir: (id: string, r: Reacao | null) => Promise<R>
  ouvir: (id: string) => Promise<R>
  apagar: (id: string) => Promise<R>
  previa: (link: string) => Promise<{ erro?: string; id?: string; titulo?: string; artista?: string }>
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

export function Conversa({ eu, nomeOutro, recs, acoes, avisar }: { eu: 'dono' | 'pessoa'; nomeOutro: string; recs: Rec[]; acoes: AcoesTroca; avisar: (t: string) => void }) {
  const [filtro, setFiltro] = useState<'tudo' | 'recebidas' | 'mandadas'>('tudo')
  const [tocando, setTocando] = useState<string | null>(null)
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
          <article key={r.id} className={`tr-card ${eMinha ? 'minha' : 'dele'}${!eMinha && !r.ouvida_em ? ' nova' : ''}`}>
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
                ? <><span className="tr-status">{r.reacao ? <><span className="tr-reacao-grande">{REACOES[r.reacao][0]}</span>{nomeOutro}: {REACOES[r.reacao][1].toLowerCase()}</> : r.ouvida_em ? `${nomeOutro} ouviu ✓` : `${nomeOutro} ainda não ouviu`}</span>
                    <button className="tr-lixo" onClick={() => mudar(r.id, null, () => acoes.apagar(r.id))} aria-label="Apagar"><Trash2 size={15} /></button></>
                : <div className="tr-reacoes" role="group" aria-label="Reagir">{(Object.keys(REACOES) as Reacao[]).map(k => (
                    <button key={k} aria-pressed={r.reacao === k} title={REACOES[k][1]}
                      onClick={() => mudar(r.id, { reacao: r.reacao === k ? null : k, ouvida_em: r.ouvida_em ?? new Date().toISOString() }, () => acoes.reagir(r.id, r.reacao === k ? null : k))}>{REACOES[k][0]}</button>))}</div>}
            </div>
          </article>)
      })}
    </div>
  )
}
