'use client'
// Agenda: o correio do Gmail (caixa Principal). Vista Dia: faixa com os e-mails do dia; semana e mês: só o número.
// Clicar abre o e-mail inteiro num modal no jeito do Gmail. Nada é guardado no Nucleus.
import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Mail, MailOpen, Paperclip, X } from 'lucide-react'
import type { CartaDia, CartaInteira } from '@/lib/gmail'
import { lerCarta, lerCorreioDoPeriodo, marcarCartaLida } from './acoes-correio'

export type Correio = { porDia: Record<string, CartaDia[]>; podeMarcar: boolean; lida: (id: string) => void }
/** Por que o correio não aparece: Gmail não conectado ou erro do Gmail (antes sumia calado). */
export type AvisoCorreio = { semGmail: boolean; erro?: string }

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
const quandoLongo = (iso: string) => new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
const kb = (n: number) => n > 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1000))} KB`
const COR = ['#1a73e8', '#d93025', '#188038', '#e37400', '#9334e6', '#c5221f', '#129eaf', '#b06000']
const corDe = (t: string) => COR[[...t].reduce((s, c) => s + c.charCodeAt(0), 0) % COR.length]

/** Lê o correio do período visível; guarda o que já leu para andar entre semanas sem voltar ao Gmail. Sem Gmail ou com erro, devolve o aviso. */
export function useCorreio(de: string | null, ate: string | null): { correio: Correio | null; aviso: AvisoCorreio | null } {
  const cache = useRef(new Map<string, { porDia: Record<string, CartaDia[]>; podeMarcar: boolean }>())
  const [atual, setAtual] = useState<{ porDia: Record<string, CartaDia[]>; podeMarcar: boolean } | null>(null)
  const [semGmail, setSemGmail] = useState(false)
  const [erro, setErro] = useState<string | undefined>()
  const chave = de && ate ? `${de}:${ate}` : null
  useEffect(() => {
    if (!chave || semGmail) return
    const ja = cache.current.get(chave)
    if (ja) { setAtual(ja); return }
    let vivo = true
    void lerCorreioDoPeriodo(de!, ate!).then(r => {
      if (!vivo) return
      if (r.erro) { if (/não conectado/i.test(r.erro)) setSemGmail(true); else setErro(r.erro); return }
      setErro(undefined)
      const v = { porDia: r.porDia ?? {}, podeMarcar: Boolean(r.podeMarcar) }
      cache.current.set(chave, v); setAtual(v)
    }).catch(() => { if (vivo) setErro('Não deu para falar com o servidor.') })
    return () => { vivo = false }
  }, [chave, semGmail]) // eslint-disable-line react-hooks/exhaustive-deps
  if (semGmail) return { correio: null, aviso: { semGmail: true } }
  if (!atual) return { correio: null, aviso: erro ? { semGmail: false, erro } : null }
  const lida = (id: string) => {
    const marca = (v: { porDia: Record<string, CartaDia[]>; podeMarcar: boolean }) =>
      ({ ...v, porDia: Object.fromEntries(Object.entries(v.porDia).map(([d, l]) => [d, l.map(c => c.id === id ? { ...c, lida: true } : c)])) })
    for (const [k, v] of cache.current) cache.current.set(k, marca(v))
    setAtual(a => a && marca(a))
  }
  return { correio: { ...atual, lida }, aviso: erro ? { semGmail: false, erro } : null }
}

/** Faixa no topo da Agenda quando o correio não pode aparecer. */
export function FaixaAvisoCorreio({ aviso }: { aviso: AvisoCorreio }) {
  return <div className="g-faixa"><span>{aviso.semGmail ? 'Conecte o Gmail para ver os e-mails de cada dia na Agenda.' : `O Gmail respondeu com erro: ${aviso.erro}`}</span>
    <a href="/api/drive/conectar?para=gmail">{aviso.semGmail ? 'Conectar o Gmail' : 'Reconectar'}</a></div>
}

/** Número de e-mails do dia (semana e mês); os não lidos dão o destaque. */
export function SeloCorreio({ cartas, aoClicar }: { cartas?: CartaDia[]; aoClicar: () => void }) {
  if (!cartas?.length) return null
  const novas = cartas.filter(c => !c.lida).length
  return <button type="button" className={`g-mail${novas ? ' novas' : ''}`} onClick={e => { e.stopPropagation(); aoClicar() }}
    title={`${cartas.length} ${cartas.length === 1 ? 'e-mail' : 'e-mails'}${novas ? `, ${novas} não ${novas === 1 ? 'lido' : 'lidos'}` : ''}`}><Mail size={12} />{cartas.length}</button>
}

/** Vista Dia: a faixa "Correio do dia". */
export function FaixaCorreio({ cartas, correio }: { cartas: CartaDia[]; correio: Correio }) {
  const [aberta, setAberta] = useState<string | null>(null)
  const [tudo, setTudo] = useState(false)
  if (!cartas.length) return null
  const novas = cartas.filter(c => !c.lida).length
  const lista = tudo ? cartas : cartas.slice(0, 4)
  return (
    <section className="g-correio">
      <header><Mail size={15} /><b>Correio do dia</b><span>{cartas.length}{novas ? ` · ${novas} não ${novas === 1 ? 'lido' : 'lidos'}` : ''}</span></header>
      <ul>{lista.map(c => (
        <li key={c.id}><button type="button" className={c.lida ? '' : 'nova'} onClick={() => setAberta(c.id)}>
          <i style={{ background: corDe(c.de) }}>{c.de.charAt(0).toUpperCase()}</i>
          <span className="q">{c.de}</span><span className="a"><b>{c.assunto}</b><em> — {c.trecho}</em></span><time>{hora(c.quando)}</time>
        </button></li>))}</ul>
      {cartas.length > 4 && <button type="button" className="g-correio-mais" onClick={() => setTudo(!tudo)}>{tudo ? 'Mostrar menos' : `Ver todos os ${cartas.length}`}</button>}
      {aberta && <ModalCarta id={aberta} podeMarcar={correio.podeMarcar} fechar={() => setAberta(null)} lida={() => correio.lida(aberta)} />}
    </section>
  )
}

function ModalCarta({ id, podeMarcar, fechar, lida }: { id: string; podeMarcar: boolean; fechar: () => void; lida: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const quadro = useRef<HTMLIFrameElement>(null)
  const [carta, setCarta] = useState<CartaInteira | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [marcando, setMarcando] = useState(false)
  useEffect(() => { dlg.current?.showModal() }, [])
  useEffect(() => { void lerCarta(id).then(r => r.erro ? setErro(r.erro) : setCarta(r.carta!)) }, [id])
  const ajustar = () => { const d = quadro.current?.contentDocument; if (d?.body) quadro.current!.style.height = `${d.documentElement.scrollHeight + 8}px` }
  const marcar = async () => { setMarcando(true); const r = await marcarCartaLida(id); setMarcando(false); if (r.erro) return setErro(r.erro); setCarta(c => c && { ...c, lida: true }); lida() }
  const doc = carta && `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>body{margin:0;font:14px/1.5 Arial,Helvetica,sans-serif;color:#202124;word-wrap:break-word}img{max-width:100%;height:auto}table{max-width:100%}</style></head><body>${carta.html}</body></html>`

  return (
    <dialog className="g-carta" ref={dlg} onClose={fechar} onClick={e => e.target === dlg.current && dlg.current?.close()}>
      <div className="g-carta-barra">
        <a className="g-carta-bt" href={`https://mail.google.com/mail/u/0/#inbox/${carta?.fio ?? id}`} target="_blank" rel="noreferrer"><ExternalLink size={16} />Abrir no Gmail</a>
        {carta && !carta.lida && podeMarcar && <button type="button" className="g-carta-bt" disabled={marcando} onClick={marcar}><MailOpen size={16} />Marcar como lido</button>}
        {carta && !carta.lida && !podeMarcar && <a className="g-carta-bt suave" href="/api/drive/conectar?para=gmail" title="Pede ao Google a permissão de marcar como lido">Reconectar para marcar como lido</a>}
        <button type="button" className="g-carta-x" onClick={() => dlg.current?.close()} aria-label="Fechar"><X size={20} /></button>
      </div>
      {erro && <p className="g-carta-erro">{erro}</p>}
      {!carta && !erro && <p className="g-carta-carregando">Abrindo o e-mail…</p>}
      {carta && <article>
        <h2>{carta.assunto}{!carta.lida && <span className="g-carta-tag">Não lido</span>}</h2>
        <div className="g-carta-de">
          <i style={{ background: corDe(carta.de) }}>{carta.de.charAt(0).toUpperCase()}</i>
          <div><b>{carta.de}</b> <small>&lt;{carta.email}&gt;</small><span>para {carta.para || 'mim'}{carta.cc ? `, cc ${carta.cc}` : ''}</span></div>
          <time>{quandoLongo(carta.quando)}</time>
        </div>
        <iframe ref={quadro} title={carta.assunto} srcDoc={doc!} sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin" onLoad={ajustar} />
        {carta.anexos.length > 0 && <div className="g-carta-anexos">
          <small>{carta.anexos.length} {carta.anexos.length === 1 ? 'anexo' : 'anexos'} · abra no Gmail para baixar</small>
          <div>{carta.anexos.map((a, k) => <span key={k}><Paperclip size={14} /><b>{a.nome}</b><em>{kb(a.tamanho)}</em></span>)}</div>
        </div>}
      </article>}
    </dialog>
  )
}
