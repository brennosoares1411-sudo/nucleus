'use client'
// Teclado · montar: a cifra, o tempo de cada acorde (batendo no ritmo), a melodia (tocando nas teclas da tela) e a original.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Piano, X } from 'lucide-react'
import { useRodar } from '../../mundo-comum'
import { cor } from '../../base-musica'
import { posAgora, useSom } from '../../musica/som'
import { converterCifra } from '@/lib/cifra-site'
import { buscaCifraClub } from '@/lib/letra-busca'
import { duracoesDoToque, duracoesValidas, lerCifra, linhaDoTempo, melodiaGravada, totalDe, toques as calcToques, trechosDe, trocarMelodia, type Nota } from '@/lib/teclado'
import { apagarMusica, rascunhoIA, salvarMelodia, salvarMusica, salvarOriginal } from '../acoes'
import type { MusicaTeclado } from '../dados'
import * as som from './som'
import { Teclas, type Acesa } from './teclas'

export function Montar({ m, voltar }: { m: MusicaTeclado; voltar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar(), router = useRouter(), sp = useSom()
  const inicial = { titulo: m.titulo, artista: m.artista ?? '', tom: m.tom ?? '', bpm: String(m.bpm).replace('.', ','), compasso: String(m.compasso), letra: m.letra }
  const [f, setF] = useState(inicial), [dur, setDur] = useState(m.duracoes), [mel, setMel] = useState<Nota[]>(m.melodia)
  const [link, setLink] = useState(m.original ? `https://open.spotify.com/track/${m.original}` : ''), [ini, setIni] = useState(m.originalIni)
  const [fazendo, setFazendo] = useState<null | 'tempo' | 'melodia' | 'ouvir'>(null)
  const [batidos, setBatidos] = useState(0), [conta, setConta] = useState(0), [acesas, setAcesas] = useState<Map<number, Acesa>>(new Map())
  const [parte, setParte] = useState(0)
  const bpm = Number(f.bpm.replace(',', '.')) || 90, comp = Math.min(12, Math.max(2, Number(f.compasso) || 4))
  const cifra = useMemo(() => lerCifra(converterCifra(f.letra)), [f.letra]), n = cifra.acordes.length
  const duracoes = useMemo(() => duracoesValidas(dur, n, comp), [dur, n, comp])
  const ev = useMemo(() => linhaDoTempo(cifra.acordes, duracoes), [cifra, duracoes]), trechos = trechosDe(cifra, ev, totalDe(ev, mel)), tr = trechos[Math.min(parte, trechos.length - 1)]
  const mudou = JSON.stringify([f, dur, mel, link, ini]) !== JSON.stringify([inicial, m.duracoes, m.melodia, m.original ? `https://open.spotify.com/track/${m.original}` : '', m.originalIni])

  const batidas = useRef<(() => number) | null>(null), tapas = useRef<number[]>([]), apertos = useRef<{ b0: number; b1: number; n: number }[]>([]), abertos = useRef(new Map<number, number>()), relogio = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const parar = () => { clearTimeout(relogio.current); void som.parar(); batidas.current = null; setFazendo(null); setAcesas(new Map()); setConta(0) }
  useEffect(() => () => { clearTimeout(relogio.current); void som.parar() }, [])
  useEffect(() => {
    if (!fazendo || fazendo === 'ouvir') return
    let raf = 0
    const cada = () => { const b = batidas.current?.() ?? 0; setConta(b < comp ? Math.ceil(comp - b) : 0); raf = requestAnimationFrame(cada) }
    raf = requestAnimationFrame(cada)
    return () => cancelAnimationFrame(raf)
  }, [fazendo, comp])
  const aberto = { current: { d: false, e: false } }

  // bater: o metrônomo conta um compasso e você toca na tela a cada troca, do começo da música
  const bater = async () => { tapas.current = []; setBatidos(0); batidas.current = await som.tocar({ toques: [], ini: 0, fim: 4096, bpm, contagem: comp, porCompasso: comp, metronomo: { current: true }, mudo: aberto }); setFazendo('tempo') }
  const troca = () => {
    const b = (batidas.current?.() ?? 0) - comp
    if (b < -.75) return
    tapas.current.push(Math.max(0, b)); setBatidos(tapas.current.length)
    if (tapas.current.length >= n) fimTempo()
  }
  const fimTempo = () => { parar(); if (tapas.current.length >= 2) { setDur(duracoesDoToque(tapas.current, duracoes)); avisar('Tempo marcado. Ouça antes de salvar.') } }
  const espaco = useRef(troca); espaco.current = troca
  useEffect(() => {
    if (fazendo !== 'tempo') return
    const t = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); espaco.current() } }
    addEventListener('keydown', t); return () => removeEventListener('keydown', t)
  }, [fazendo])

  const guia = () => calcToques(ev, [], { modo: 'acordes', nivel: 2, arpejo: false, comAcordes: true, transp: 0, facil: false, porCompasso: comp }).filter(t => t.mao === 'e')
  const melodia = async () => {
    if (!tr) return
    apertos.current = []; abertos.current.clear()
    batidas.current = await som.tocar({ toques: guia(), ini: tr.ini, fim: tr.fim, bpm, contagem: comp, porCompasso: comp, metronomo: { current: true }, mudo: aberto })
    setFazendo('melodia'); relogio.current = setTimeout(() => fimMelodia.current(), (comp + tr.fim - tr.ini) * 60 / bpm * 1000 + 150)
  }
  const naMusica = () => batidas.current && tr ? tr.ini + batidas.current() - comp : null
  const solta = (x: number) => { const b0 = abertos.current.get(x), b1 = naMusica(); if (b0 == null || b1 == null) return; abertos.current.delete(x); apertos.current.push({ b0, b1, n: x }); setAcesas(v => { const a = new Map(v); a.delete(x); return a }) }
  const fimMelodia = useRef(() => {})
  fimMelodia.current = () => {
    for (const [x, b0] of abertos.current) apertos.current.push({ b0, b1: tr.fim, n: x })
    abertos.current.clear(); parar()
    const nova = melodiaGravada(apertos.current, tr.ini, tr.fim)
    if (nova.length) { setMel(trocarMelodia(mel, nova, tr.ini, tr.fim)); avisar('Melodia gravada. Ouça antes de salvar.') } else avisar('Não peguei nenhuma nota. Toque depois da contagem.')
  }
  const ouvir = async () => {
    if (fazendo === 'ouvir') return parar()
    if (!tr) return
    await som.tocar({ toques: calcToques(ev, mel, { modo: mel.length ? 'melodia' : 'acordes', nivel: 2, arpejo: false, comAcordes: true, transp: 0, facil: false, porCompasso: comp }), ini: tr.ini, fim: tr.fim, bpm, contagem: 0, porCompasso: comp, metronomo: { current: true }, mudo: aberto })
    setFazendo('ouvir')
  }
  const salvar = () => rodar(async () => {
    const r = await salvarMusica(m.id, { ...f, bpm, compasso: comp, duracoes })
    if (r.erro) return r
    if (JSON.stringify(mel) !== JSON.stringify(m.melodia)) { const x = await salvarMelodia(m.id, mel); if (x.erro) return x }
    if (link.trim() !== (m.original ? `https://open.spotify.com/track/${m.original}` : '') || ini !== m.originalIni) return salvarOriginal(m.id, link, ini)
    return r
  }, 'Salvo.', () => { voltar(); router.refresh() })
  const sair = () => { if (!mudou || confirm('Sair sem salvar o que mudou?')) { parar(); voltar() } }

  if (fazendo === 'tempo' || fazendo === 'melodia') return (
    <main className="nm" data-faixa="teclado"><div className="nm-cheia nm-cor" style={cor(m.cor)}>
      <header className="nm-cab"><button className="nm-ic" onClick={parar} aria-label="Cancelar"><X size={24} /></button><span className="titulo">{fazendo === 'tempo' ? 'No ritmo' : tr.nome}</span><button className="nm-bt cheio" onClick={fazendo === 'tempo' ? fimTempo : () => fimMelodia.current()}>Pronto</button></header>
      {fazendo === 'tempo' ? <button className="tq-troca" onPointerDown={e => { e.preventDefault(); troca() }}><b>{conta || (cifra.acordes[batidos] ?? '')}</b><span>{conta ? 'Prepare' : `Toque aqui quando entrar ${cifra.acordes[batidos] ?? 'o próximo'}`}</span><small className="nm-num">{batidos} de {n}</small></button>
        : <><div className="tq-troca"><b>{conta || <Piano size={90} />}</b><span>{conta ? 'Prepare' : 'Toque a melodia nas teclas, no tempo'}</span></div>
          <Teclas lo={60} hi={84} acesas={acesas} nomes aoTocar={x => { void som.nota(x); const b = naMusica(); if (b != null) { abertos.current.set(x, b); setAcesas(v => new Map(v).set(x, { mao: 'd' })) } }} aoSoltar={solta} /></>}
    </div></main>)

  const Entrada = (k: 'titulo' | 'artista' | 'tom' | 'bpm' | 'compasso', nome: string, modo?: 'decimal' | 'numeric') => <label>{nome}<input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} inputMode={modo} maxLength={120} /></label>
  return (
    <main className="nm" data-faixa="teclado"><div className="nm-cheia tq-fundo">
      <header className="nm-cab"><button className="nm-ic" onClick={sair} aria-label="Voltar"><ChevronLeft size={26} /></button><h1 className="titulo">Montar</h1><button className="nm-bt cheio" onClick={salvar} disabled={ocupado || !f.titulo.trim()}>Salvar</button></header>
      <div className="tq-montar nm-rola">
        <div><label>Letra com os acordes entre colchetes, ou a cifra colada de um site<textarea rows={16} value={f.letra} onChange={e => setF({ ...f, letra: e.target.value })} spellCheck={false} /></label>
          <p className="nm-pq nm-sv">{n ? `${n} acordes em ${Math.max(1, cifra.secoes.length)} ${cifra.secoes.length > 1 ? 'partes' : 'parte'}. ` : 'Nenhum acorde ainda. '}Uma linha com # abre uma parte: # Refrão.</p>
          <div className="nm-ops"><a className="nm-bt" href={buscaCifraClub(f.titulo, f.artista)} target="_blank" rel="noreferrer">Procurar no Cifra Club</a><button className="nm-bt" disabled={ocupado} onClick={() => (!n || confirm('Trocar a cifra atual pela sugestão da IA?')) && rodar(() => rascunhoIA(m.id), 'Acordes sugeridos. Confira com a original.', () => { voltar(); router.refresh() })}>{ocupado ? 'Aguarde' : 'Pedir os acordes à IA'}</button></div></div>
        <div>
          <h2>A música</h2>{Entrada('titulo', 'Título')}{Entrada('artista', 'Artista')}<div className="nm-dois">{Entrada('tom', 'Tom')}{Entrada('bpm', 'BPM', 'decimal')}{Entrada('compasso', 'Tempos', 'numeric')}</div>
          {n > 0 && <><h2>O tempo dos acordes</h2><p className="nm-pq nm-sv">O metrônomo marca. Toque na tela a cada troca de acorde, do começo da música.</p><button className="nm-bt tq-alto" onClick={() => void bater()}>Bater no ritmo</button>
            <h2>A melodia</h2><p className="nm-pq nm-sv">{mel.length ? 'Já tem melodia. Tocar de novo troca só a parte escolhida.' : 'Toque nas teclas da tela, no tempo.'}</p>
            {trechos.length > 1 && <label>Parte<select value={parte} onChange={e => setParte(Number(e.target.value))}>{trechos.map((t, i) => <option key={t.id} value={i}>{t.id === 'tudo' ? 'A música inteira' : t.nome}</option>)}</select></label>}
            <div className="nm-ops"><button className="nm-bt" onClick={() => void melodia()}><Piano size={18} />{mel.length ? 'Tocar de novo' : 'Tocar a melodia'}</button><button className="nm-bt" onClick={() => void ouvir()} aria-pressed={fazendo === 'ouvir'}>{fazendo === 'ouvir' ? 'Parar' : 'Ouvir como ficou'}</button>
              {tr && mel.some(x => x.b >= tr.ini && x.b < tr.fim) && <button className="nm-bt" onClick={() => confirm(`Apagar a melodia de ${tr.id === 'tudo' ? 'toda a música' : tr.nome}?`) && setMel(trocarMelodia(mel, [], tr.ini, tr.fim))}>Apagar a melodia</button>}</div></>}
          <h2>A original</h2><label>Faixa no Spotify<input value={link} onChange={e => setLink(e.target.value)} placeholder="Cole o link" inputMode="url" /></label>
          {link.trim() && <div><p style={{ fontWeight: 650, fontSize: 15, marginBottom: 6 }}>O primeiro acorde entra em</p><div className="nm-ops"><button className="nm-bt" onClick={() => setIni(v => Math.max(0, Math.round((v - .1) * 10) / 10))} aria-label="Um décimo antes">−</button><b className="tq-tom nm-num">{ini.toFixed(1).replace('.', ',')} s</b><button className="nm-bt" onClick={() => setIni(v => Math.round((v + .1) * 10) / 10)} aria-label="Um décimo depois">+</button>
            {sp?.tocando && <button className="nm-bt" onClick={() => setIni(Math.round(posAgora(sp.tocando!) / 100) / 10)}>Marcar agora</button>}</div></div>}
          <button className="nm-op nm-perigo" disabled={ocupado} onClick={() => confirm(`Apagar “${m.titulo}” do Teclado?`) && rodar(() => apagarMusica(m.id), 'Música apagada.', () => router.push('/teclado'))}>Apagar do Teclado</button>
        </div>
      </div>
    </div></main>)
}
