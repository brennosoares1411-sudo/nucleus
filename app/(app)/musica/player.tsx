'use client'
// Player do Nucleus: um filete embaixo, em todas as páginas, só quando há música carregada. No PC tem anterior, pausar, próxima, tempo e Letra,
// e vira uma pílula no canto; no iPhone fica acima da navegação, com pausar e próxima. Tocar no nome (ou em Letra) abre a tela cheia:
// letra que acompanha, fila, volume e aparelho. O fundo é a cor da capa.
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Disc3, ListMusic, MicVocal, Pause, Play, SkipBack, SkipForward, Volume2 } from 'lucide-react'
import { linkNoPonto } from '@/lib/estudio-refs'
import { musicasParaReferencia } from '../estudio/acoes-refs'
import { novoItemMural } from '../mural/acoes'
import { versoEm, type Letra } from '@/lib/letra-sinc'
import { useCorDe } from '../cor-capa'
import { letraDaMusica } from './letra'
import { mmss, useRelogio, useSom, type Aparelho, type ItemSp, type Tocando } from './som'
import './player.css'

type Vista = 'capa' | 'letra' | 'fila'
const CHAVE = 'nucleus-player-pilula'

export function Player() {
  const som = useSom()
  const t = som.tocando
  const cor = useCorDe(t ? { titulo: t.album || t.faixa, capa: t.capa, foto: null } : null)
  const [pilula, setPilula] = useState(false)
  const [cheia, setCheia] = useState<Vista | null>(null)
  useEffect(() => { try { setPilula(localStorage.getItem(CHAVE) === '1') } catch { /* sem localStorage */ } }, [])
  const minimizar = (v: boolean) => { setPilula(v); try { localStorage.setItem(CHAVE, v ? '1' : '0') } catch { /* idem */ } }
  const tem = Boolean(t)
  // O resto do app abre espaço para o filete (variável --som, em player.css).
  useEffect(() => {
    const h = document.documentElement
    h.classList.toggle('com-som', tem); h.classList.toggle('som-pilula', tem && pilula)
    return () => h.classList.remove('com-som', 'som-pilula')
  }, [tem, pilula])
  if (!t) return null
  return <>
    {pilula && <div className="tp-pil" style={cor} role="region" aria-label="Tocando agora">
      <button className="c" onClick={() => minimizar(false)} aria-label={`${t.faixa}, ${t.artista}. Abrir a barra`} title={`${t.faixa} · ${t.artista}`}><CapaSom t={t} /></button>
      <Pausar t={t} /><button onClick={() => void som.proxima()} aria-label="Próxima"><SkipForward size={18} fill="currentColor" /></button>
    </div>}
    <Barra t={t} cor={cor} abrir={setCheia} minimizar={() => minimizar(true)} />
    {cheia && <Cheia t={t} cor={cor} vista={cheia} mudar={setCheia} fechar={() => setCheia(null)} />}
  </>
}

const CapaSom = ({ t }: { t: Tocando }) => <span className="tp-capa">{t.capa ? <img src={t.capa} alt="" /> : <Disc3 size={18} />}</span>
function Pausar({ t, tam = 18 }: { t: Tocando; tam?: number }) {
  const som = useSom()
  return <button className="p" onClick={() => void som.alternar()} aria-label={t.pausado ? 'Tocar' : 'Pausar'}>{t.pausado ? <Play size={tam} fill="currentColor" /> : <Pause size={tam} fill="currentColor" />}</button>
}

/** Tempo com a posição que se arrasta: só pula na música ao soltar. */
function Tempo({ t }: { t: Tocando }) {
  const som = useSom()
  const pos = useRelogio(t)
  const [indo, setIndo] = useState<number | null>(null)
  useEffect(() => setIndo(null), [t.em, t.uri])
  const v = Math.min(indo ?? pos, t.dur)
  const soltar = () => { if (indo != null) void som.ir(indo) }
  return <div className="tp-tempo"><span>{mmss(v)}</span>
    <input type="range" min={0} max={t.dur || 1} step={1000} value={v} onChange={e => setIndo(Number(e.target.value))} onPointerUp={soltar} onKeyUp={soltar} aria-label="Posição na música" aria-valuetext={`${mmss(v)} de ${mmss(t.dur)}`} style={{ '--p': `${t.dur ? v / t.dur * 100 : 0}%` } as React.CSSProperties} />
    <span>{mmss(t.dur)}</span></div>
}

function Barra({ t, cor, abrir, minimizar }: { t: Tocando; cor: React.CSSProperties; abrir: (v: Vista) => void; minimizar: () => void }) {
  const som = useSom()
  const pos = useRelogio(t)
  return (
    <div className="tp-barra" style={cor} role="region" aria-label="Tocando agora">
      <div className="tp-ctl"><button className="ant" onClick={() => void som.anterior()} aria-label="Anterior"><SkipBack size={17} fill="currentColor" /></button><Pausar t={t} /><button onClick={() => void som.proxima()} aria-label="Próxima"><SkipForward size={17} fill="currentColor" /></button></div>
      <button className="tp-quem" onClick={() => abrir('capa')} aria-label={`${t.faixa}, ${t.artista}. Abrir o player`}><CapaSom t={t} /><span><b>{t.faixa}</b> <small>{t.artista}</small></span></button>
      <Tempo t={t} />
      <button className="tp-letra-bt" onClick={() => abrir('letra')}><MicVocal size={16} />Letra</button>
      <button className="tp-min" onClick={minimizar} aria-label="Minimizar o player" title="Minimizar"><ChevronDown size={18} /></button>
      <i className="tp-fio" style={{ width: `${t.dur ? pos / t.dur * 100 : 0}%` }} />
    </div>
  )
}

function Cheia({ t, cor, vista, mudar, fechar }: { t: Tocando; cor: React.CSSProperties; vista: Vista; mudar: (v: Vista) => void; fechar: () => void }) {
  const som = useSom()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className={`tp-cheia v-${vista}`} style={cor} onClose={fechar} aria-label="Player">
      <header><button className="tp-ic" onClick={() => ref.current?.close()} aria-label="Fechar o player"><ChevronDown size={24} /></button>
        <div className="tp-seg" role="group" aria-label="Mostrar">{([['capa', 'Capa'], ['letra', 'Letra'], ['fila', 'Fila']] as const).map(([id, n]) => <button key={id} className={id} aria-pressed={vista === id} onClick={() => mudar(id)}>{n}</button>)}</div></header>
      <section className="tp-esq">
        <div className="tp-grande">{t.capa ? <img src={t.capa} alt="" /> : <Disc3 size={80} />}</div>
        <div className="tp-nome"><h2 className="titulo">{t.faixa}</h2><p>{t.artista}{t.album ? ` · ${t.album}` : ''}</p></div>
        <Tempo t={t} />
        <div className="tp-ctl"><button onClick={() => void som.anterior()} aria-label="Anterior"><SkipBack size={24} fill="currentColor" /></button><Pausar t={t} tam={28} /><button onClick={() => void som.proxima()} aria-label="Próxima"><SkipForward size={24} fill="currentColor" /></button></div>
        <VolumeEAparelho t={t} />
        {t.uri.startsWith('spotify:track:') && <VirarReferencia key={t.uri} uri={t.uri} faixa={t.faixa} artista={t.artista} />}
        {som.erro && <p className="tp-erro" role="alert">{som.erro.texto}{som.erro.reconectar && <> <a href="/api/spotify/conectar">Conectar de novo</a></>}</p>}
      </section>
      <section className="tp-dir">{vista === 'fila' ? <Fila t={t} /> : <LetraDaVez key={t.uri} t={t} />}</section>
    </dialog>
  )
}

function VolumeEAparelho({ t }: { t: Tocando }) {
  const som = useSom()
  const [lista, setLista] = useState<Aparelho[]>([])
  const [vol, setVol] = useState<number | null>(null)
  const espera = useRef(0)
  useEffect(() => {
    let vivo = true
    void som.aparelhos().then(l => { if (!vivo) return; setLista(l); setVol(l.find(d => d.is_active)?.volume_percent ?? (t.aqui ? 70 : null)) }, () => { if (vivo && t.aqui) setVol(70) })
    return () => { vivo = false }
  }, [t.aparelho]) // eslint-disable-line react-hooks/exhaustive-deps
  const mudarVol = (v: number) => { setVol(v); clearTimeout(espera.current); espera.current = window.setTimeout(() => void som.volume(v / 100), 180) }
  const ativo = lista.find(d => d.is_active)
  const temAqui = lista.some(d => d.name === 'Nucleus')
  return (
    <div className="tp-vol">
      {vol != null && <label><Volume2 size={19} /><input type="range" min={0} max={100} value={vol} onChange={e => mudarVol(Number(e.target.value))} aria-label="Volume" style={{ '--p': `${vol}%` } as React.CSSProperties} /></label>}
      <select value={ativo?.id ?? ''} onChange={e => e.target.value && void som.transferir(e.target.value)} aria-label="Aparelho">
        {!ativo && <option value="">{t.aparelho || 'Nenhum aparelho tocando'}</option>}
        {lista.map(d => <option key={d.id} value={d.id}>{d.name === 'Nucleus' ? 'Este PC' : d.name}</option>)}
        {som.pc && !temAqui && <option value="aqui">Este PC</option>}
      </select>
    </div>
  )
}

const guardadas = new Map<string, Letra | null>()
/** A letra, com o verso da vez aceso e no meio da tela. Clicar num verso leva a música até ele. */
function LetraDaVez({ t }: { t: Tocando }) {
  const som = useSom()
  const pos = useRelogio(t)
  const [letra, setLetra] = useState<Letra | null | undefined>(() => guardadas.get(t.uri))
  const [erro, setErro] = useState('')
  const caixa = useRef<HTMLDivElement>(null)
  const mexeu = useRef(0)
  useEffect(() => {
    if (letra !== undefined) return
    let vivo = true
    void letraDaMusica(t.faixa, t.artista, t.dur).catch(() => ({ letra: null, erro: 'Sem conexão.' })).then(r => { if (!r.erro) guardadas.set(t.uri, r.letra); if (vivo) { setLetra(r.letra); setErro(r.erro ?? '') } })
    return () => { vivo = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const i = letra?.versos.length ? versoEm(letra.versos, pos + 250) : -1
  useEffect(() => {
    const c = caixa.current, v = c?.children[Math.max(0, i)] as HTMLElement | undefined
    if (!c || !v || Date.now() - mexeu.current < 4000) return // você rolou agora: não puxa de volta
    c.scrollTo({ top: v.offsetTop - c.clientHeight * .4 + v.offsetHeight / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [i, letra])
  if (letra === undefined) return <p className="tp-sem">Procurando a letra…</p>
  if (!letra) return <p className="tp-sem">{erro || 'Não achei a letra desta música.'}</p>
  if (!letra.versos.length) return <div className="tp-letra parada"><p className="tp-obs">Esta letra não acompanha a música.</p>{letra.texto}</div>
  const parou = () => { mexeu.current = Date.now() }
  return <div className="tp-letra" ref={caixa} onWheel={parou} onTouchMove={parou}>{letra.versos.map((v, k) => <button key={k} className={k === i ? 'on' : ''} aria-current={k === i || undefined} onClick={() => { mexeu.current = 0; void som.ir(v.ms) }}>{v.texto || '♪'}</button>)}</div>
}

function Fila({ t }: { t: Tocando }) {
  const som = useSom()
  const [fila, setFila] = useState<ItemSp[] | null>(null), [erro, setErro] = useState('')
  useEffect(() => { let vivo = true; som.fila().then(f => { if (vivo) { setFila(f); setErro('') } }, e => { if (vivo) setErro((e as Error).message) }); return () => { vivo = false } }, [t.uri]) // eslint-disable-line react-hooks/exhaustive-deps
  if (erro) return <p className="tp-sem">{erro}</p>
  if (!fila) return <p className="tp-sem">Lendo a fila…</p>
  if (!fila.length) return <p className="tp-sem"><ListMusic size={28} />Fila vazia: depois desta, o Spotify segue o álbum ou a playlist.</p>
  return <ol className="tp-fila">{fila.map((x, i) => <li key={`${x.uri}${i}`}>{x.capa ? <img src={x.capa} alt="" loading="lazy" /> : <Disc3 />}<span><b>{x.nome}</b><small>{x.sub}</small></span>{x.dur ? <small>{mmss(x.dur)}</small> : null}</li>)}</ol>
}

/** Estúdio · S9: guarda a faixa tocando, no ponto em que está, como referência de uma música do Estúdio. */
function VirarReferencia({ uri, faixa, artista }: { uri: string; faixa: string; artista: string }) {
  const pos = useRelogio(useSom().tocando)
  const [musicas, setMusicas] = useState<{ id: string; titulo: string }[] | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [ponto, setPonto] = useState(0)
  if (msg) return <p className="tp-obs">{msg}</p>
  if (!musicas) return <button className="tp-ref" onClick={() => { setPonto(pos); void musicasParaReferencia().then(setMusicas, () => setMsg('Não deu para ler as músicas.')) }}>Usar como referência no Estúdio</button>
  if (!musicas.length) return <p className="tp-obs">Nenhuma música no Estúdio ainda.</p>
  return (
    <select className="tp-ref" defaultValue="" aria-label="Referência de qual música?" onChange={e => {
      const id = e.target.value
      if (!id) return
      void novoItemMural({ ligar: `m:${id}`, tipo: 'link', url: linkNoPonto({ fonte: 'spotify', externo: uri.slice(14), tempo: 0 }), titulo: `${faixa}, ${artista}`, texto: `Ouvir a partir de ${mmss(ponto)}` }).then(r => setMsg(r.erro ?? 'Está no mural da música.'))
    }}>
      <option value="">Referência de qual música?</option>
      {musicas.map(m => <option key={m.id} value={m.id}>{m.titulo}</option>)}
    </select>
  )
}
