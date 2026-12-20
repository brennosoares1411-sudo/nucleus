'use client'
// Bilheteria: uma tela só. Letreiro com a próxima atração, ingressos de papel, faixa de turnês e o mural do que passou.
// (Origem M43) A fachada de um teatro antigo. O letreiro mostra a próxima atração; na parede, os canhotos do que você viu.
// O ingresso é o print que você recebeu: o QR é lido aqui no aparelho e o print aparece grande na porta do evento.
import { useEffect, useMemo, useState } from 'react'
import jsQR from 'jsqr'
import { CalendarPlus, Check, ExternalLink, ListMusic, MapPin, Navigation, Plus, RefreshCw, Star, Ticket, Trash2, Users, X } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import { Campo, Dialogo, EscolherFoto, MESES, brl, dm, fotoMundo, useRodar } from '../mundo-comum'
import { estilo } from '../agenda/util'
import { COR_TIPO, STATUS, TIPOS, contagem, gastoNoAno, jeitoDoCanhoto, noBrasil, noLetreiro, passados, proximos, rota, type StatusEv, type TipoEv, type Turne } from '@/lib/bilheteria'
import { apagarEvento, buscarSetlist, deixarArtista, lerTurnes, mudarStatus, quererTurne, salvarEvento, seguirArtistas, type DadosEvento } from './acoes'
import './bilheteria.css'

export type Evento = { id: string; tipo: TipoEv; titulo: string; artista: string | null; status: StatusEv; data: string | null; hora: string | null; local: string | null; lugar_id: string | null
  preco: number | null; quantidade: number; setor: string | null; ingresso: string | null; qr: string | null; link: string | null; nota: number | null; texto: string | null; foto: string | null
  setlist: string[]; pessoas: string[] }
export type Artista = { id: string; nome: string; shows: Turne[]; lido_em: string | null }
type Lugar = { id: string; nome: string; lat: number | null; lng: number | null; endereco: string | null }
type Aba = 'bilheteria' | 'mural' | 'turnes'
type Props = { pronto: boolean; eventos: Evento[]; artistas: Artista[]; hoje: string; lugares: Lugar[]; pessoas: { id: string; nome: string }[]; abrir: string | null; ingresso: boolean; novo: boolean
  abaInicial: Aba; setlistFm: boolean; bandsintown: boolean; daMusica: string[] }

const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const diaSem = (d: string) => SEM[new Date(`${d}T12:00:00Z`).getUTCDay()]
const quandoTxt = (e: { data: string | null; hora: string | null }) => e.data ? `${diaSem(e.data)} ${dm(e.data)}${e.hora ? ` · ${e.hora.replace(':00', 'h').replace(':', 'h')}` : ''}` : 'sem data'
const VAZIO: DadosEvento = { tipo: 'show', titulo: '', artista: '', status: 'quero', data: '', hora: '', local: '', lugar_id: '', preco: null, quantidade: 1, setor: '', link: '', nota: null, texto: '', setlist: '', pessoas: [], qr: null }

export function TelaBilheteria(p: Props) {
  const { rodar, ocupado } = useRodar()
  const [artistas, setArtistas] = useState(p.abaInicial === 'turnes')
  const [ficha, setFicha] = useState<Evento | 'novo' | null>(p.novo ? 'novo' : null)
  const [verIngresso, setVerIngresso] = useState<Evento | null>(null)
  const porId = useMemo(() => new Map(p.eventos.map(e => [e.id, e])), [p.eventos])
  useEffect(() => { const e = p.abrir ? porId.get(p.abrir) : undefined; if (!e) return; if (p.ingresso && e.ingresso) setVerIngresso(e); else setFicha(e) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!p.pronto) return <main className="bl" style={estilo({ '--cor': 'var(--cultura)' })}><Topo icone={Ticket} titulo="Bilheteria" /><p className="bl-vazio">Falta rodar a migração <b>0029_bilheteria.sql</b> no Supabase para a Bilheteria funcionar.</p></main>

  const prox = proximos(p.eventos, p.hoje), letreiro = noLetreiro(p.eventos, p.hoje), atrasados = passados(p.eventos, p.hoje)
  const fui = p.eventos.filter(e => e.status === 'fui').sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''))
  const ano = p.hoje.slice(0, 4), gasto = gastoNoAno(p.eventos, ano)
  const turnes = p.artistas.flatMap(a => noBrasil(a.shows).filter(t => t.data.slice(0, 10) >= p.hoje).map(t => ({ a: a.nome, t }))).sort((x, y) => x.t.data.localeCompare(y.t.data)).slice(0, 30)
  const jaNaLista = (a: string, t: Turne) => p.eventos.some(e => e.data === t.data.slice(0, 10) && (e.titulo.toLowerCase() === a.toLowerCase() || e.artista?.toLowerCase() === a.toLowerCase()))
  const lugar = (id: string | null) => p.lugares.find(l => l.id === id) ?? null

  return (
    <main className="bl" style={estilo({ '--cor': 'var(--cultura)' })}>
      <Topo icone={Ticket} titulo="Bilheteria"
        acoes={<><MenuMais itens={[{ nome: 'Artistas que acompanho', icone: Users, onClick: () => setArtistas(true) }]} /><BotaoNovo nome="Evento" onClick={() => setFicha('novo')} /></>} />

      <>
        <Letreiro e={letreiro} hoje={p.hoje} lugar={letreiro ? lugar(letreiro.lugar_id) : null} ingresso={() => letreiro && setVerIngresso(letreiro)} abrir={() => letreiro ? setFicha(letreiro) : setFicha('novo')} />
        {atrasados.map(e => (
          <div key={e.id} className="bl-foi"><span>Você foi a <b>{e.titulo}</b> ({dm(e.data!)})?</span>
            <button className="botao" onClick={() => rodar(() => mudarStatus(e.id, 'fui'), 'Canhoto na parede', () => setFicha({ ...e, status: 'fui' }))}><Check size={15} /> Fui</button>
            <button className="botao secundario" onClick={() => rodar(() => mudarStatus(e.id, 'perdi'))}>Não fui</button></div>))}
        {!prox.length ? <div className="bl-vazio"><p>Nada na bilheteria. Anote o show que quer ver, ou o ingresso que acabou de comprar.</p><button className="botao" onClick={() => setFicha('novo')}><Plus size={16} /> Evento</button></div>
          : (['comprado', 'quero'] as const).map(st => { const lista = prox.filter(e => e.status === st); return lista.length > 0 && (
            <section key={st} className="bl-sec"><h2 className="bl-rot">{st === 'comprado' ? 'Ingresso na mão' : 'Quero ir'}</h2>
              <div className="bl-ingressos">{lista.map(e => <Ingresso key={e.id} e={e} hoje={p.hoje} abrir={() => setFicha(e)} verIngresso={() => setVerIngresso(e)} />)}</div>
            </section>) })}
      </>

      <section className="bl-sec bl-faixa-t">
        <h2 className="bl-rot">Turnês no Brasil<button className="bl-mini" onClick={() => setArtistas(true)}>{p.artistas.length ? `${p.artistas.length} artistas` : 'acompanhar artistas'}</button></h2>
        {!turnes.length ? <p className="bl-dica">{p.artistas.length ? 'Nenhuma data no Brasil dos artistas que você acompanha.' : 'Acompanhe artistas (da sua Música ou pelo nome) para ver as turnês aqui.'}</p>
          : <div className="bl-turnes-fila">{turnes.map(({ a, t }) => { const na = jaNaLista(a, t); return (
            <article key={a + t.data + t.local} className="bl-tc" style={estilo({ '--t': COR_TIPO.show })}>
              <span className="bl-tc-d"><b className="titulo">{Number(t.data.slice(8, 10))}</b><small>{MESES[Number(t.data.slice(5, 7)) - 1]} {t.data.slice(0, 4)}</small></span>
              <span className="bl-tc-t"><b>{a}</b><small>{[t.local, t.cidade].filter(Boolean).join(' · ')}</small></span>
              <span className="bl-tc-a">{t.link && <a className="btn-ic" href={t.link} target="_blank" rel="noreferrer" aria-label="Ingressos"><ExternalLink size={14} /></a>}
                <button className="botao secundario" disabled={ocupado || na} onClick={() => rodar(() => quererTurne(a, t), 'Na lista de quero ir')}>{na ? 'Na lista' : 'Quero ir'}</button></span>
            </article>) })}</div>}
      </section>

      <h2 className="bl-rot bl-rot-mural">Mural</h2>
      <Mural fui={fui} perdi={p.eventos.filter(e => e.status === 'perdi')} abrir={setFicha} ano={ano} gasto={gasto} />

      {artistas && <Dialogo titulo="Artistas que acompanho" fechar={() => setArtistas(false)}><Turnes {...p} /></Dialogo>}

      {ficha && <Ficha e={ficha === 'novo' ? null : ficha} {...p} fechar={() => setFicha(null)} />}
      {verIngresso && <VerIngresso e={verIngresso} hoje={p.hoje} lugar={lugar(verIngresso.lugar_id)} fechar={() => setVerIngresso(null)} />}
    </main>
  )
}

/** A marquise do teatro: lâmpadas em volta e a próxima atração. */
function Letreiro({ e, hoje, lugar, ingresso, abrir }: { e: Evento | null; hoje: string; lugar: Lugar | null; ingresso: () => void; abrir: () => void }) {
  const r = e ? rota(lugar, e.local) : null
  return (
    <section className={`bl-letreiro${e?.data === hoje ? ' hoje' : ''}`} style={estilo({ '--t': e ? COR_TIPO[e.tipo] : 'var(--cultura)' })}>
      <div className="bl-marquise" onClick={abrir} role="button" tabIndex={0} onKeyDown={k => k.key === 'Enter' && abrir()}>
        <small className="bl-l-sobre">{e ? (e.status === 'comprado' ? 'Próxima atração' : 'Em cartaz na sua lista') : 'Bilheteria fechada'}</small>
        <b className="titulo bl-l-tit">{e?.titulo ?? 'Sem atrações'}</b>
        {e && <span className="bl-l-info">{[e.artista && e.artista !== e.titulo ? e.artista : '', quandoTxt(e), e.local].filter(Boolean).join(' · ')}</span>}
      </div>
      {e?.data && <div className="bl-l-pe">
        <span className="bl-cont titulo">{contagem(e.data, hoje)}</span>
        {e.ingresso && <button className="botao" onClick={ingresso}><Ticket size={16} /> Ver ingresso</button>}
        {r && <a className="botao secundario" href={r} target="_blank" rel="noreferrer"><Navigation size={15} /> Como chegar</a>}
      </div>}
    </section>
  )
}

/** Cartão em forma de ingresso, com o canhoto separado por picote. */
function Ingresso({ e, hoje, abrir, verIngresso }: { e: Evento; hoje: string; abrir: () => void; verIngresso: () => void }) {
  return (
    <article className={`bl-ing bl-${e.status}`} style={estilo({ '--t': COR_TIPO[e.tipo] })}>
      <button className="bl-ing-corpo" onClick={abrir}>
        <small className="bl-ing-tipo">{TIPOS[e.tipo]}{e.setor ? ` · ${e.setor}` : ''}</small>
        <b className="titulo">{e.titulo}</b>
        <span>{[e.artista && e.artista !== e.titulo ? e.artista : '', e.local].filter(Boolean).join(' · ') || ' '}</span>
      </button>
      <div className="bl-ing-canhoto">
        {e.data ? <><b className="titulo">{Number(e.data.slice(8, 10))}</b><small>{MESES[Number(e.data.slice(5, 7)) - 1]}</small><small>{contagem(e.data, hoje)}</small></> : <small>sem data</small>}
        {e.ingresso && <button onClick={verIngresso} aria-label="Ver o ingresso"><Ticket size={15} /></button>}
      </div>
    </article>
  )
}

/** A parede de canhotos: um por evento a que você foi, picotado. */
function Mural({ fui, perdi, abrir, ano, gasto }: { fui: Evento[]; perdi: Evento[]; abrir: (e: Evento) => void; ano: string; gasto: number }) {
  if (!fui.length) return <p className="bl-vazio">A parede está vazia. Quando um evento passa, marque "Fui": o canhoto vem para cá, picotado.</p>
  const noAno = fui.filter(e => e.data?.startsWith(ano))
  const porTipo = Object.entries(TIPOS).map(([k, n]) => [n, noAno.filter(e => e.tipo === k).length] as const).filter(([, n]) => n)
  return (
    <section className="bl-sec">
      <p className="bl-resumo"><b className="titulo">{noAno.length}</b> {noAno.length === 1 ? 'evento' : 'eventos'} em {ano}{porTipo.length ? ` (${porTipo.map(([n, q]) => `${q} ${n.toLowerCase()}`).join(', ')})` : ''}{gasto ? ` · ${brl(gasto)} em ingressos` : ''}</p>
      <div className="bl-parede">{fui.map(e => { const j = jeitoDoCanhoto(e.id); return (
        <button key={e.id} className="bl-canhoto" style={estilo({ '--t': COR_TIPO[e.tipo], '--g': `${j.giro}deg`, '--s': `${j.sobe}px`, '--f': `${j.furo}%` })} onClick={() => abrir(e)}>
          {e.foto && <img src={fotoMundo(e.foto)} alt="" loading="lazy" />}
          <small className="bl-c-tipo">{TIPOS[e.tipo]}</small>
          <b className="titulo">{e.titulo}</b>
          {e.artista && e.artista !== e.titulo && <span>{e.artista}</span>}
          <small>{e.data ? `${dm(e.data)} ${e.data.slice(0, 4)}` : ''}{e.local ? ` · ${e.local}` : ''}</small>
          {e.nota && <span className="bl-estrelas" aria-label={`Nota ${e.nota}`}>{'★'.repeat(e.nota)}<i>{'★'.repeat(5 - e.nota)}</i></span>}
          {e.setlist.length > 0 && <small className="bl-c-set"><ListMusic size={11} /> {e.setlist.length} músicas</small>}
          <i className="bl-furo" aria-hidden />
        </button>) })}</div>
      {perdi.length > 0 && <p className="bl-perdi">Não fui: {perdi.map(e => e.titulo).join(', ')}</p>}
    </section>
  )
}

function Turnes({ artistas, eventos, daMusica, bandsintown }: Props) {
  const { rodar, ocupado } = useRodar()
  const [nome, setNome] = useState('')
  const seguidos = new Set(artistas.map(a => a.nome.toLowerCase()))
  const sugeridos = daMusica.filter(n => !seguidos.has(n.toLowerCase())).slice(0, 24)
  const ja = (a: string, t: Turne) => eventos.some(e => e.data === t.data.slice(0, 10) && (e.titulo.toLowerCase() === a.toLowerCase() || e.artista?.toLowerCase() === a.toLowerCase()))
  const comShow = artistas.filter(a => a.shows.length).sort((a, b) => noBrasil(b.shows).length - noBrasil(a.shows).length)
  return (
    <section className="bl-sec">
      {!bandsintown && <p className="bl-aviso">Para achar as turnês, o servidor precisa de uma chave grátis do Bandsintown (variável <code>BANDSINTOWN_APP_ID</code> na Vercel). A lista de artistas já pode ser montada.</p>}
      <form className="bl-seguir" onSubmit={e => { e.preventDefault(); rodar(() => seguirArtistas([nome]), 'Acompanhando', () => setNome('')) }}>
        <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Acompanhar um artista" />
        <button className="botao" disabled={ocupado || !nome.trim()}><Plus size={16} /></button>
        {bandsintown && artistas.length > 0 && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => lerTurnes(), 'Turnês lidas')}><RefreshCw size={15} /> Procurar shows</button>}
      </form>
      {sugeridos.length > 0 && <div className="bl-sug"><small>Da sua Música:</small>{sugeridos.map(n => <button key={n} className="chip" disabled={ocupado} onClick={() => rodar(() => seguirArtistas([n]))}>+ {n}</button>)}
        <button className="chip" disabled={ocupado} onClick={() => rodar(() => seguirArtistas(sugeridos), 'Acompanhando todos')}>Todos</button></div>}
      {comShow.map(a => (
        <div key={a.id} className="bl-turne"><header><b className="titulo">{a.nome}</b>{noBrasil(a.shows).length > 0 && <span className="bl-br">{noBrasil(a.shows).length} no Brasil</span>}</header>
          <ul>{a.shows.slice(0, 8).map(t => (
            <li key={t.data + t.local}><span className="bl-t-data">{dm(t.data.slice(0, 10))} {t.data.slice(0, 4)}</span><span>{t.local}<small>{[t.cidade, t.pais].filter(Boolean).join(', ')}</small></span>
              {t.link && <a className="btn-ic" href={t.link} target="_blank" rel="noreferrer" aria-label="Ingressos"><ExternalLink size={14} /></a>}
              <button className="botao secundario" disabled={ocupado || ja(a.nome, t)} onClick={() => rodar(() => quererTurne(a.nome, t), 'Na lista de quero ir')}>{ja(a.nome, t) ? 'Na lista' : 'Quero ir'}</button></li>))}</ul></div>))}
      {artistas.length > 0 && <div className="bl-seguidos"><small>Acompanhando {artistas.length}:</small>{artistas.map(a => (
        <span key={a.id} className="chip">{a.nome}{a.lido_em && !a.shows.length ? ' · sem datas' : ''}<button aria-label={`Parar de acompanhar ${a.nome}`} onClick={() => rodar(() => deixarArtista(a.id))}><X size={12} /></button></span>))}</div>}
    </section>
  )
}

/** Print do ingresso reduzido sem perder o QR, e o QR lido no aparelho. */
async function lerIngresso(arquivo: File) {
  const bmp = await createImageBitmap(arquivo)
  const k = Math.min(1, 1500 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height)
  const qr = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data ?? null
  return { dataUrl: c.toDataURL('image/jpeg', .9), qr }
}

function Ficha({ e, fechar, pessoas, lugares, setlistFm, hoje }: Props & { e: Evento | null; fechar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [f, setF] = useState<DadosEvento>(() => e ? { id: e.id, tipo: e.tipo, titulo: e.titulo, artista: e.artista ?? '', status: e.status, data: e.data ?? '', hora: e.hora ?? '', local: e.local ?? '', lugar_id: e.lugar_id ?? '',
    preco: e.preco, quantidade: e.quantidade, setor: e.setor ?? '', link: e.link ?? '', nota: e.nota, texto: e.texto ?? '', setlist: e.setlist.join('\n'), pessoas: e.pessoas, qr: e.qr } : { ...VAZIO })
  const [ingPrev, setIngPrev] = useState<string | null>(e?.ingresso ? fotoMundo(e.ingresso) : null)
  const [fotoPrev, setFotoPrev] = useState<string | null>(e?.foto ? fotoMundo(e.foto) : null)
  const [buscando, setBuscando] = useState(false)
  const mudar = (x: Partial<DadosEvento>) => setF(v => ({ ...v, ...x }))
  const depois = f.status === 'fui' || f.status === 'perdi' || (f.data && f.data < hoje)
  const setlistAgora = async () => { setBuscando(true); const r = await buscarSetlist(f.artista || f.titulo, f.data); setBuscando(false); if (r.erro) return avisar(r.erro); mudar({ setlist: r.musicas!.join('\n'), ...(r.local && !f.local ? { local: r.local } : {}) }); avisar(`${r.musicas!.length} músicas do setlist.fm`) }
  return (
    <Dialogo titulo={e ? e.titulo : 'Novo evento'} fechar={fechar}>
      <form className="bl-form" onSubmit={x => { x.preventDefault(); rodar(() => salvarEvento(f), e ? 'Salvo' : 'Na bilheteria', fechar) }}>
        <div className="bl-tipos">{(Object.keys(TIPOS) as TipoEv[]).map(t => <button type="button" key={t} aria-pressed={f.tipo === t} style={estilo({ '--t': COR_TIPO[t] })} onClick={() => mudar({ tipo: t })}>{TIPOS[t]}</button>)}</div>
        <Campo nome="Nome"><input autoFocus={!e} value={f.titulo} onChange={x => mudar({ titulo: x.target.value })} placeholder="Ex.: Coldplay, Hamlet, Festival X" required /></Campo>
        {(f.tipo === 'show' || f.tipo === 'standup' || f.tipo === 'festival') && <Campo nome={f.tipo === 'festival' ? 'Atrações' : 'Artista'}><input value={f.artista} onChange={x => mudar({ artista: x.target.value })} placeholder={f.tipo === 'show' ? 'Se for diferente do nome (para o setlist e as turnês)' : ''} /></Campo>}
        <div className="bl-status">{(Object.keys(STATUS) as StatusEv[]).map(s => <button type="button" key={s} aria-pressed={f.status === s} onClick={() => mudar({ status: s })}>{STATUS[s]}</button>)}</div>
        <div className="bl-linha"><Campo nome="Data"><input type="date" value={f.data} onChange={x => mudar({ data: x.target.value })} /></Campo><Campo nome="Hora"><input type="time" value={f.hora} onChange={x => mudar({ hora: x.target.value })} /></Campo></div>
        <Campo nome="Onde"><input value={f.local} onChange={x => mudar({ local: x.target.value })} placeholder="Teatro, casa de show, cidade" /></Campo>
        {lugares.length > 0 && <Campo nome="Lugar salvo (para a rota)"><select value={f.lugar_id} onChange={x => { const l = lugares.find(y => y.id === x.target.value); mudar({ lugar_id: x.target.value, ...(l && !f.local ? { local: l.nome } : {}) }) }}><option value="">Nenhum</option>{lugares.map(l => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></Campo>}
        {f.status !== 'quero' && <>
          <div className="bl-linha"><Campo nome="Total pago (R$)"><input type="number" min={0} step="0.01" inputMode="decimal" value={f.preco ?? ''} onChange={x => mudar({ preco: x.target.value === '' ? null : Number(x.target.value) })} /></Campo>
            <Campo nome="Ingressos"><input type="number" min={1} max={20} value={f.quantidade} onChange={x => mudar({ quantidade: Number(x.target.value) })} /></Campo></div>
          <Campo nome="Setor, fileira, cadeira"><input value={f.setor} onChange={x => mudar({ setor: x.target.value })} placeholder="Ex.: Pista premium · Fileira F, 12" /></Campo>
          <div className="bl-ing-up">
            {ingPrev ? <img src={ingPrev} alt="Ingresso" /> : <span className="bl-ing-vazio"><Ticket size={22} /></span>}
            <div><b>Ingresso</b><small>{f.qr ? 'QR lido ✓' : ingPrev ? 'Sem QR legível (o print vale assim mesmo)' : 'O print ou a foto do ingresso. Para PDF, tire um print da página.'}</small>
              <span className="bl-ing-bt"><label className="botao secundario">{ingPrev ? 'Trocar' : 'Escolher'}<input type="file" accept="image/*" hidden onChange={async x => {
                const a = x.target.files?.[0]; x.target.value = ''; if (!a) return
                try { const r = await lerIngresso(a); setIngPrev(r.dataUrl); mudar({ ingresso: r.dataUrl, qr: r.qr }); avisar(r.qr ? 'QR do ingresso lido' : 'Não achei QR; o print fica salvo') } catch { avisar('A imagem não abriu.') }
              }} /></label>{ingPrev && <button type="button" className="btn-ic" aria-label="Tirar o ingresso" onClick={() => { setIngPrev(null); mudar({ ingresso: null, qr: null }) }}><Trash2 size={15} /></button>}</span></div>
          </div>
        </>}
        <Campo nome="Link (ingressos ou página do evento)"><input type="url" value={f.link} onChange={x => mudar({ link: x.target.value })} placeholder="https://" /></Campo>
        {pessoas.length > 0 && <Campo nome="Com quem"><select value="" onChange={x => x.target.value && mudar({ pessoas: [...new Set([...f.pessoas, x.target.value])] })}><option value="">Adicionar alguém…</option>{pessoas.filter(q => !f.pessoas.includes(q.id)).map(q => <option key={q.id} value={q.id}>{q.nome}</option>)}</select></Campo>}
        {f.pessoas.length > 0 && <div className="bl-pessoas">{f.pessoas.map(id => <span key={id} className="chip">{pessoas.find(q => q.id === id)?.nome ?? '?'}<button type="button" aria-label="Tirar" onClick={() => mudar({ pessoas: f.pessoas.filter(x => x !== id) })}><X size={12} /></button></span>)}</div>}
        {depois && <fieldset className="bl-depois"><legend>Depois do evento</legend>
          <div className="bl-nota" role="radiogroup" aria-label="Nota">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-pressed={(f.nota ?? 0) >= n} aria-label={`${n} estrelas`} onClick={() => mudar({ nota: f.nota === n ? null : n })}><Star size={22} /></button>)}</div>
          <Campo nome="Como foi"><textarea rows={3} value={f.texto} onChange={x => mudar({ texto: x.target.value })} /></Campo>
          <div className="bl-foto">{fotoPrev && <img src={fotoPrev} alt="" />}<EscolherFoto rotulo={fotoPrev ? 'Trocar a foto' : 'Foto do evento'} aoEscolher={d => { setFotoPrev(d); mudar({ foto: d }) }} />
            {fotoPrev && <button type="button" className="btn-ic" aria-label="Tirar a foto" onClick={() => { setFotoPrev(null); mudar({ foto: null }) }}><Trash2 size={15} /></button>}</div>
          {(f.tipo === 'show' || f.tipo === 'festival') && <Campo nome="Setlist (uma música por linha)"><textarea rows={5} value={f.setlist} onChange={x => mudar({ setlist: x.target.value })} /></Campo>}
          {(f.tipo === 'show' || f.tipo === 'festival') && setlistFm && <button type="button" className="botao secundario" disabled={buscando || !f.data} onClick={() => void setlistAgora()}><ListMusic size={15} /> {buscando ? 'Procurando…' : 'Buscar no setlist.fm'}</button>}
        </fieldset>}
        <div className="bl-acoes">
          <button className="botao" disabled={ocupado}>Salvar</button>
          {e && <button type="button" className="btn-ic" aria-label="Apagar o evento" onClick={() => confirm(`Apagar "${e.titulo}"?`) && rodar(() => apagarEvento(e.id), 'Apagado', fechar)}><Trash2 size={16} /></button>}
        </div>
      </form>
    </Dialogo>
  )
}

/** Na porta: o print grande, o setor e a rota. Depois do horário, oferece marcar "Fui". */
function VerIngresso({ e, hoje, lugar, fechar }: { e: Evento; hoje: string; lugar: Lugar | null; fechar: () => void }) {
  const { rodar } = useRodar()
  const r = rota(lugar, e.local)
  return (
    <Dialogo titulo={e.titulo} fechar={fechar}>
      <div className="bl-porta">
        <p className="bl-porta-info">{[quandoTxt(e), e.local, e.setor, e.quantidade > 1 ? `${e.quantidade} ingressos` : ''].filter(Boolean).join(' · ')}</p>
        {e.ingresso && <img className="bl-porta-img" src={fotoMundo(e.ingresso)} alt="Ingresso" />}
        <small className="bl-dica">Aumente o brilho da tela para o leitor da portaria.</small>
        <div className="bl-acoes">
          {r && <a className="botao secundario" href={r} target="_blank" rel="noreferrer"><MapPin size={15} /> Como chegar</a>}
          {e.data && e.data <= hoje && e.status === 'comprado' && <button className="botao" onClick={() => rodar(() => mudarStatus(e.id, 'fui'), 'Canhoto na parede', fechar)}><Check size={15} /> Fui</button>}
          {e.status === 'comprado' && e.data && e.data > hoje && <a className="botao secundario" href={`/?d=${e.data}`}><CalendarPlus size={15} /> Ver na Agenda</a>}
        </div>
      </div>
    </Dialogo>
  )
}
