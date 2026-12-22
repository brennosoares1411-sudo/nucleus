'use client'
// Teclado · tocar. Uma parte por vez, em três passos que o app escolhe: ouvir, tocar sem pressa (ele espera) e tocar no ritmo.
// O acorde de agora fica gigante, com os próximos chegando pela direita e as teclas embaixo. "Tocar livre" repete a parte em laço.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, ChevronDown, ChevronLeft, Ellipsis, Mic, Pause, Play, RotateCcw, X } from 'lucide-react'
import { useRodar } from '../../mundo-comum'
import { cor, Cores, Escolha, Painel } from '../../base-musica'
import { useSom } from '../../musica/som'
import { linkNoPonto } from '@/lib/estudio-refs'
import { acordeEm, acordeFinal, lerCifra, linhaDoTempo, passoFeito, passosDaAula, subir, totalDe, toques as calcToques, trechosDe, type Cifra, type Progresso } from '@/lib/teclado'
import { abcDe } from '@/lib/teclado-abc'
import { classesNoQuadro, faixaValida, tomFacil, type Faixa } from '@/lib/teclado-mic'
import { transporTom } from '@/lib/teoria'
import { marcarConferido, mudarCor, mudarEstado, rascunhoIA, registrarVolta, tocou } from '../acoes'
import type { MusicaTeclado } from '../dados'
import { lerVoz, useMic } from '../mic'
import { Partitura } from '../partitura'
import { usePratica } from '../pratica'
import { Montar } from './montar'
import * as som from './som'
import { Caindo, faixaDeTeclas, Teclas, type Acesa } from './teclas'
import { Tutorial } from './tutorial'

type Vista = 'acorde' | 'cifra' | 'caindo' | 'partitura'
type Prefs = { vista: Vista; maos: 'direita' | 'duas'; melodia: boolean; facil: boolean; transp: number; tempo: number; contagem: boolean; metronomo: boolean; mic: boolean }
const PADRAO: Prefs = { vista: 'acorde', maos: 'direita', melodia: false, facil: false, transp: 0, tempo: .7, contagem: true, metronomo: false, mic: false }
const PASSOS = [['Ouça', 'Eu toco, você só olha as teclas'], ['Sem pressa', 'Toque o acorde. Eu espero você'], ['No ritmo', 'Toque junto comigo']] as const
const espera = (ms: number) => new Promise(r => setTimeout(r, ms))

function usePrefs(id: string) {
  const [p, setP] = useState(PADRAO)
  useEffect(() => { try { const s = localStorage.getItem('teclado-tocar:' + id); if (s) setP({ ...PADRAO, ...JSON.parse(s) }) } catch {} }, [id])
  return [p, useCallback((m: Partial<Prefs>) => setP(v => { const n = { ...v, ...m }; try { localStorage.setItem('teclado-tocar:' + id, JSON.stringify(n)) } catch {} return n }), [id])] as const
}

export function TelaTocar({ m, trecho, semLetra }: { m: MusicaTeclado; trecho?: string; semLetra?: boolean }) {
  const [montar, setMontar] = useState(false)
  if (montar) return <Montar m={m} voltar={() => setMontar(false)} />
  return lerCifra(m.letra).acordes.length ? <Tocar m={m} trecho={trecho} semLetra={semLetra} montar={() => setMontar(true)} /> : <SemCifra m={m} montar={() => setMontar(true)} />
}

function SemCifra({ m, montar }: { m: MusicaTeclado; montar: () => void }) {
  const { rodar, ocupado } = useRodar(), router = useRouter()
  return (
    <main className="nm" data-faixa="teclado"><div className="nm-cheia nm-cor" style={cor(m.cor)}>
      <header className="nm-cab"><Link className="nm-ic" href="/teclado" aria-label="Voltar"><ChevronLeft size={26} /></Link><span className="titulo">{m.titulo}</span></header>
      <div className="nm-vazio"><h1 className="titulo">Falta a cifra</h1><p>{m.letra.trim() ? 'A letra já está aqui. Com os acordes, dá para começar.' : 'Com os acordes, dá para começar.'}</p>
        <div className="nm-acts"><button className="nm-bt cheio" disabled={ocupado} onClick={() => rodar(() => rascunhoIA(m.id), undefined, () => router.refresh())}>{ocupado ? 'Perguntando à IA' : 'Pedir os acordes à IA'}</button><button className="nm-bt" onClick={montar}>Colar a cifra</button></div>
        <p className="nm-pq nm-sv">A IA recebe só o título, o artista e o tom. Você confere antes de confiar.</p></div>
    </div></main>)
}

function Tocar({ m, trecho, semLetra, montar }: { m: MusicaTeclado; trecho?: string; semLetra?: boolean; montar: () => void }) {
  const [p, mudar] = usePrefs(m.id)
  const { rodar, avisar, ocupado } = useRodar(), router = useRouter(), sp = useSom()
  const cifra = useMemo(() => lerCifra(m.letra), [m.letra])
  const ev = useMemo(() => linhaDoTempo(cifra.acordes, m.duracoes), [cifra, m.duracoes])
  const total = totalDe(ev, m.melodia), trechos = useMemo(() => trechosDe(cifra, ev, total), [cifra, ev, total])
  const partes = useMemo(() => trechos.length > 1 ? trechos.filter(t => t.id !== 'tudo') : trechos, [trechos])
  const [progresso, setProgresso] = useState<Progresso>(m.progresso)
  const [sei, setSei] = useState(m.sei)
  const primeiraFalta = () => Math.max(0, partes.findIndex(t => !progresso[t.nome]))
  const [sec, setSec] = useState(() => { const i = partes.findIndex(t => t.nome === trecho); return i >= 0 ? i : primeiraFalta() }) // partes.length = a música inteira (só no livre)
  const [livre, setLivre] = useState(() => m.sei || partes.every(t => m.progresso[t.nome]))
  const [passo, setPasso] = useState(0)
  const [i, setI] = useState(0) // no "sem pressa": qual acorde estou esperando
  const [fim, setFim] = useState<null | 'parte' | 'tudo'>(null)
  const [tocando, setTocando] = useState(false), [abrindo, setAbrindo] = useState(false)
  const [quadro, setQuadro] = useState<{ k: number; batida: number; conta: number; acesas: Map<number, Acesa> }>({ k: 0, batida: 0, conta: 0, acesas: new Map() })
  const [painel, setPainel] = useState<null | 'partes' | 'ver' | 'velocidade' | 'mais' | 'tutorial'>(null)
  const [conferido, setConferido] = useState(m.conferido)
  const [original, setOriginal] = useState(false)
  const [voz, setVoz] = useState<Faixa | null>(null)
  useEffect(() => setVoz(faixaValida(lerVoz())), [])

  const tr = partes[sec] ?? trechos[trechos.length - 1]
  const temMelodia = m.melodia.length > 0, melodia = temMelodia && p.melodia
  const lista = useMemo(() => calcToques(ev, m.melodia, { modo: melodia ? 'melodia' : 'acordes', nivel: p.maos === 'duas' ? 2 : 1, arpejo: false, comAcordes: p.maos === 'duas', transp: p.transp, facil: p.facil, porCompasso: m.compasso }), [ev, m.melodia, melodia, p.maos, p.transp, p.facil, m.compasso])
  const daParte = useMemo(() => lista.filter(t => t.b >= tr.ini && t.b < tr.fim), [lista, tr])
  const nomes = useMemo(() => ev.map(e => ({ e, nome: acordeFinal(e.acorde, p.transp, p.facil) })), [ev, p.transp, p.facil])
  const [lo, hi] = useMemo(() => faixaDeTeclas(daParte.map(t => t.n), p.maos === 'duas' ? 24 : 17), [daParte, p.maos])
  const passos = useMemo(() => passosDaAula(lista, tr.ini, tr.fim), [lista, tr])
  const esperando = !livre && passo === 1 && !fim, bpm = m.bpm * p.tempo
  const pr = usePratica(m.id, m.hojeSeg, tocando || esperando)

  // ---------- som ----------
  const batidas = useRef<(() => number) | null>(null), pos = useRef(tr.ini), cont = useRef(0), ultima = useRef(0), avisado = useRef(false), comOrig = useRef(false), vez = useRef(0)
  const metro = useRef(p.metronomo); metro.current = p.metronomo
  const acesasEm = useCallback((x: number) => { const a = new Map<number, Acesa>(); for (const t of daParte) if (t.b <= x && x < t.b + t.d - .03) a.set(t.n, { mao: t.mao, dedo: t.dedo }); return a }, [daParte])
  const parar = useCallback(() => {
    vez.current++; setAbrindo(false)
    if (batidas.current) { batidas.current = null; void som.parar() }
    setTocando(false)
    if (comOrig.current) { comOrig.current = false; setOriginal(false); if (sp?.tocando && !sp.tocando.pausado) void sp.alternar() }
  }, [sp])
  useEffect(() => () => { void som.parar() }, [])
  const tocar = async (opcoes?: { deOriginal: boolean }) => {
    if (!avisado.current) { avisado.current = true; void tocou(m.id) }
    const deOrig = Boolean(opcoes?.deOriginal), n = deOrig || !p.contagem ? 0 : m.compasso, minha = ++vez.current
    cont.current = n; ultima.current = -Infinity
    setAbrindo(true)
    const f = await som.tocar({ toques: lista, ini: tr.ini, fim: tr.fim, bpm: deOrig ? m.bpm : bpm, contagem: n, porCompasso: m.compasso, metronomo: deOrig ? { current: false } : metro, mudo: { current: { d: deOrig, e: deOrig } } })
    if (minha !== vez.current) return
    setAbrindo(false)
    batidas.current = f; setTocando(true)
  }
  const chegou = useRef(() => {})
  chegou.current = () => {
    if (livre) { if (comOrig.current && sp) void sp.ir(iniOriginal() * 1000); return }
    parar()
    if (passo === 0) { setI(0); setPasso(1); return }
    concluir()
  }
  useEffect(() => {
    if (!tocando) return
    let raf = 0
    const cada = () => {
      const f = batidas.current
      if (!f) return
      const b = f(), x = tr.ini + b - cont.current
      // no guiado a parte toca uma vez só; no livre ela volta sozinha
      if ((!livre && x >= tr.fim - .06) || x < ultima.current - 1) { ultima.current = x; chegou.current(); if (!livre) return }
      ultima.current = x; pos.current = x
      const k = Math.max(0, acordeEm(ev, Math.max(x, tr.ini))), batida = x < tr.ini ? -1 : Math.floor(x - (ev[k]?.b ?? 0) + 1e-6), conta = x < tr.ini ? Math.ceil(tr.ini - x) : 0, acesas = acesasEm(Math.max(x, tr.ini))
      setQuadro(v => v.k === k && v.batida === batida && v.conta === conta && [...v.acesas.keys()].join() === [...acesas.keys()].join() ? v : { k, batida, conta, acesas })
      raf = requestAnimationFrame(cada)
    }
    raf = requestAnimationFrame(cada)
    return () => cancelAnimationFrame(raf)
  }, [tocando, tr, livre, ev, acesasEm])
  // parado: o começo da parte, ou o acorde que estou esperando
  useEffect(() => {
    if (tocando) return
    const alvo = esperando ? passos[Math.min(i, passos.length - 1)] : null, b = alvo?.b ?? tr.ini
    pos.current = b
    setQuadro({ k: Math.max(0, acordeEm(ev, b)), batida: esperando ? 0 : -1, conta: 0, acesas: alvo ? new Map(alvo.notas.map(t => [t.n, { mao: t.mao, dedo: t.dedo }] as const)) : acesasEm(b) })
  }, [tocando, esperando, i, passos, tr, ev, acesasEm])

  // ---------- caminho da aula ----------
  const irPara = (n: number, solto = livre) => { parar(); setSec(n); setLivre(solto); setPasso(0); setI(0); setFim(null) }
  const comeco = () => { parar(); setI(0) }
  const concluir = () => {
    const tempo = p.tempo, novo: Progresso = { ...progresso, [tr.nome]: { melhor: Math.max(progresso[tr.nome]?.melhor ?? 0, tempo), voltas: (progresso[tr.nome]?.voltas ?? 0) + 1, em: '' } }
    setProgresso(novo); if (tempo < 1) mudar({ tempo: subir(tempo) })
    const todas = partes.every(t => novo[t.nome])
    setFim(todas ? 'tudo' : 'parte')
    void registrarVolta(m.id, tr.nome, tempo).then(r => { if (r.erro) avisar(r.erro) })
    if (todas && !sei) { setSei(true); void mudarEstado(m.id, 3) }
  }
  const proxima = partes.findIndex((t, n) => n > sec && !progresso[t.nome]) >= 0 ? partes.findIndex((t, n) => n > sec && !progresso[t.nome]) : partes.findIndex(t => !progresso[t.nome])
  const tocadas = useRef<number[]>([]), silencio = useRef(0), acerto = useRef(0)
  const avancar = (soar: boolean) => {
    pr.sinal(); tocadas.current = []
    if (soar && !p.mic) void som.acorde(passos[i]?.notas.map(t => t.n) ?? [])
    if (i + 1 < passos.length) return setI(i + 1)
    setI(0); setPasso(2); avisar('Agora no ritmo. Aperte tocar quando estiver pronto.')
  }
  const apertar = (n: number) => {
    void som.nota(n); pr.sinal()
    if (!esperando || !passos[i]) return
    tocadas.current.push(n)
    if (passoFeito(passos[i], tocadas.current)) avancar(false)
  }
  const acao = () => { if (esperando) avancar(true); else if (tocando) parar(); else void tocar() }

  // ---------- microfone: ouve o teclado de verdade enquanto espera ----------
  const mic = useMic(p.mic && esperando && !painel, (b, taxa) => {
    const ps = passos[i]
    if (!ps || Date.now() < silencio.current) return
    const pcs = classesNoQuadro(b, taxa, .015)
    if (!pcs.length) { acerto.current = 0; return }
    pr.sinal()
    acerto.current = (ps.notas.length === 1 ? pcs[0] === ps.notas[0].n % 12 : ps.notas.every(t => pcs.includes(t.n % 12))) ? acerto.current + 1 : 0
    if (acerto.current >= 2) { acerto.current = 0; silencio.current = Date.now() + 400; avancar(false) }
  }, 4096)
  useEffect(() => { if (mic.erro) { avisar(mic.erro); mudar({ mic: false }) } }, [mic.erro]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- a original, no Spotify do PC ----------
  const iniOriginal = () => m.originalIni + tr.ini * 60 / m.bpm
  const tocarOriginal = async () => {
    if (!m.original) return
    setPainel(null); parar()
    if (!(sp?.conectado && sp.pc)) {
      window.open(linkNoPonto({ fonte: 'spotify', externo: m.original, tempo: Math.floor(iniOriginal()) }), '_blank', 'noopener')
      return avisar(sp?.conectado ? 'No celular a original abre no app do Spotify. Toque junto de ouvido.' : 'Conecte o Spotify em Música, no PC, para as teclas acenderem junto.')
    }
    setLivre(true); setFim(null)
    if (!await sp.tocar('spotify:track:' + m.original)) return avisar('O Spotify não tocou. Confira em Música.')
    await espera(900); await sp.ir(iniOriginal() * 1000); await espera(300)
    comOrig.current = true; setOriginal(true); await tocar({ deOriginal: true })
  }

  const abrir = (n: NonNullable<typeof painel>) => { parar(); setPainel(n) }
  const espaco = useRef(acao); espaco.current = acao
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.code === 'Space' || e.code === 'ArrowRight') && !e.repeat && !(e.target as HTMLElement).closest('input, textarea, select, [role=dialog], :is(button, a):focus-visible')) { if (e.code === 'ArrowRight' && !esperando) return; e.preventDefault(); if (!fim) espaco.current() } }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [esperando, fim])

  // ---------- tela ----------
  const letras = useMemo(() => { const l: string[] = []; for (const x of cifra.linhas) if (x.tipo === 'linha') for (const s of x.segs) { if (s.k != null) l[s.k] = s.texto; else if (l.length) l[l.length - 1] += ' ' + s.texto } return l.map(x => x.replace(/\s+/g, ' ').trim()) }, [cifra])
  const { k } = quadro, atual = nomes[k], prox = nomes.slice(k + 1).filter(x => x.e.b < tr.fim).slice(0, 4)
  const abc = useMemo(() => p.vista === 'partitura' ? abcDe({ toques: lista, acordes: nomes.map(x => ({ b: x.e.b, nome: x.nome })), ini: tr.ini, fim: tr.fim, porCompasso: m.compasso, bpm, tom: m.tom, transp: p.transp, porLinha: innerWidth < 700 ? 2 : 4 }) : '', [p.vista, lista, nomes, tr, m.compasso, bpm, m.tom, p.transp])
  const facilVoz = useMemo(() => voz && temMelodia ? tomFacil(m.melodia.map(n => n.n), voz) : null, [voz, temMelodia, m.melodia])
  const nomeTom = (t: number) => m.tom ? transporTom(m.tom, t) : t ? `${t > 0 ? '+' : ''}${t}` : 'Original'

  if (fim) return (
    <main className="nm" data-faixa="teclado"><div className="nm-cheia nm-cor" style={cor(m.cor)}>
      <header className="nm-cab"><Link className="nm-ic" href="/teclado" aria-label="Sair"><X size={24} /></Link></header>
      <div className="nm-vazio" role="status"><p style={{ fontWeight: 650 }}>{fim === 'tudo' ? 'A música inteira' : 'Parte pronta'}</p><h1 className="titulo">{fim === 'tudo' ? 'Você tocou' : tr.nome}</h1>
        <p>{fim === 'tudo' ? 'Todas as partes estão prontas.' : `Agora vem ${partes[proxima]?.nome}.`}</p>
        <div className="nm-acts">{fim === 'tudo' ? <><button className="nm-bt cheio" onClick={() => irPara(partes.length > 1 ? partes.length : 0, true)}>Tocar do começo ao fim</button><Link className="nm-bt" href="/teclado">Escolher outra</Link></> : <button className="nm-bt cheio" autoFocus onClick={() => irPara(proxima, false)}>Continuar</button>}
          <button className="nm-bt" onClick={() => irPara(sec, false)}>Repetir esta</button></div></div>
    </div></main>)

  return (
    <main className="nm" data-faixa="teclado">
      <div className="nm-cheia nm-cor" style={cor(m.cor)}>
        <header className="nm-cab">
          <Link className="nm-ic" href="/teclado" aria-label="Sair"><X size={24} /></Link>
          <button className="tq-onde" onClick={() => abrir('partes')}><b>{m.titulo}</b><span>{tr.nome}, {original ? 'com a original' : livre ? 'tocar livre' : PASSOS[passo][0].toLowerCase()}<ChevronDown size={16} /></span></button>
          {!tocando && <><button className="nm-bt" onClick={() => abrir('ver')}>Ver</button><button className="nm-ic" onClick={() => abrir('mais')} aria-label="Mais desta música"><Ellipsis size={24} /></button></>}
        </header>
        {!livre && <div className="tq-passos" role="img" aria-label={`Passo ${passo + 1} de 3`}>{PASSOS.map((_, n) => <i key={n} className={n <= passo ? 'f' : undefined} />)}</div>}
        {!conferido && !tocando && <div className="tq-faixa"><span>{semLetra ? 'Não achei a letra. ' : ''}Acordes sugeridos pela IA. Confira com a original.</span><button className="nm-bt" onClick={() => { setConferido(true); void marcarConferido(m.id) }}>Conferi</button></div>}
        <div className="tq-meio">
          <div className={'tq-visor ' + p.vista} onClick={esperando ? () => avancar(true) : undefined}>
            {p.vista === 'cifra' ? <LetraComCifra cifra={cifra} nomes={nomes.map(x => x.nome)} k={k} ini={tr.ini} fim={tr.fim} ev={ev} />
              : p.vista === 'partitura' ? <><div className="tq-pauta nm-rola"><Partitura abc={abc} /></div><p className="tq-verso">{atual?.nome} <span>{prox[0]?.nome}</span></p></>
              : p.vista === 'caindo' ? <Caindo lo={lo} hi={hi} toques={lista} eventos={nomes} pos={pos} ini={tr.ini} fim={tr.fim} porCompasso={m.compasso} />
              : <><div className="tq-giga"><b className={(atual?.nome.length ?? 0) > 3 ? 'l' : undefined}>{atual?.nome}</b><div key={k} className="tq-prox">{prox.map(x => <span key={x.e.k}>{x.nome}<small>{letras[x.e.k]}</small></span>)}{!prox.length && <em>Fim da parte</em>}</div></div>
                <div className="tq-batidas" aria-hidden>{Array.from({ length: Math.max(1, Math.min(16, Math.round(atual?.e.d ?? 4))) }, (_, n) => <i key={n} className={n <= quadro.batida ? 'f' : undefined} />)}</div>
                <p className="tq-verso">{letras[k]} <span>{letras[k + 1] && prox.length ? letras[k + 1] : ''}</span></p></>}
            {quadro.conta > 0 && <div className="tq-conta" aria-live="assertive">{quadro.conta}</div>}
          </div>
          {!livre && <p className="tq-dica nm-sv">{abrindo ? 'Carregando o piano' : PASSOS[passo][1]}{esperando && <button className="nm-bt" aria-pressed={p.mic} onClick={() => mudar({ mic: !p.mic })}><Mic size={16} />{p.mic ? mic.ligado ? 'Ouvindo você' : 'Abrindo' : 'Me ouvir'}</button>}</p>}
          <div className="tq-ctl">
            <button className="nm-bt" onClick={comeco} aria-label="Voltar ao começo da parte"><RotateCcw size={20} /><span>Voltar</span></button>
            <button className="nm-play" onClick={acao} aria-busy={abrindo} aria-label={esperando ? 'Próximo acorde' : tocando ? 'Parar' : 'Tocar'}>{esperando ? <ArrowRight size={34} style={{ fill: 'none' }} /> : tocando ? <Pause size={32} /> : <Play size={32} />}</button>
            <button className="nm-bt nm-num" onClick={() => abrir('velocidade')} aria-label={`Velocidade ${Math.round(p.tempo * 100)}%`}>{Math.round(p.tempo * 100)}%</button>
          </div>
        </div>
        <Teclas lo={lo} hi={hi} acesas={quadro.acesas} aoTocar={apertar} />
      </div>

      {painel === 'partes' && <Painel titulo="Partes" fechar={() => setPainel(null)}>
        <Escolha rotulo="Jeito de tocar" valor={livre} mudar={v => irPara(v ? sec : Math.min(sec, partes.length - 1), v)} opcoes={[[false, 'Guiado'], [true, 'Tocar livre']]} />
        <p className="nm-sv nm-pq">{livre ? 'A parte toca e volta sozinha, para você tocar junto.' : 'Eu toco, depois espero você, depois tocamos juntos.'}</p>
        {partes.map((t, n) => <button key={t.id} className="nm-op" aria-current={n === sec} onClick={() => { irPara(n); setPainel(null) }}>{t.nome}<small>{n === sec ? 'agora' : progresso[t.nome] ? 'pronta' : ''}</small></button>)}
        {partes.length > 1 && <button className="nm-op" onClick={() => { irPara(partes.length, true); setPainel(null) }}>A música inteira<small>{sec === partes.length ? 'agora' : 'tocar livre'}</small></button>}
      </Painel>}
      {painel === 'ver' && <Painel titulo="Ver" fechar={() => setPainel(null)}>
        <h3>O que aparece</h3><Escolha rotulo="O que aparece" valor={p.vista} mudar={v => mudar({ vista: v })} opcoes={[['acorde', 'Acorde gigante'], ['cifra', 'Letra com cifra'], ['caindo', 'Notas caindo'], ['partitura', 'Partitura']]} />
        {temMelodia && <><h3>O que tocar</h3><Escolha rotulo="O que tocar" valor={p.melodia} mudar={v => { mudar({ melodia: v }); setI(0) }} opcoes={[[false, 'Só os acordes'], [true, 'Com a melodia']]} /></>}
        <h3>Mãos</h3><Escolha rotulo="Mãos" valor={p.maos} mudar={v => { mudar({ maos: v }); setI(0) }} opcoes={[['direita', 'Só a direita'], ['duas', 'As duas']]} />
        <h3>Acordes</h3><Escolha rotulo="Acordes" valor={p.facil} mudar={v => mudar({ facil: v })} opcoes={[[false, 'Como na cifra'], [true, 'Mais fáceis']]} />
        <h3>Tom</h3><div className="nm-ops"><button className="nm-bt" onClick={() => mudar({ transp: Math.max(-11, p.transp - 1) })} aria-label="Meio tom abaixo">−</button><b className="tq-tom">{nomeTom(p.transp)}</b><button className="nm-bt" onClick={() => mudar({ transp: Math.min(11, p.transp + 1) })} aria-label="Meio tom acima">+</button>
          {p.transp !== 0 && <button className="nm-bt" onClick={() => mudar({ transp: 0 })}>Voltar ao tom</button>}{facilVoz && facilVoz.transp !== p.transp && <button className="nm-bt" onClick={() => mudar({ transp: facilVoz.transp })}>Bom para a sua voz: {nomeTom(facilVoz.transp)}</button>}</div>
      </Painel>}
      {painel === 'velocidade' && <Painel titulo="Velocidade" fechar={() => setPainel(null)}>
        <Escolha rotulo="Velocidade" valor={Math.round(p.tempo * 100)} mudar={v => mudar({ tempo: v / 100 })} opcoes={[...new Set([50, 60, 70, 80, 90, 100, Math.round(p.tempo * 100)])].sort((a, b) => a - b).map(v => [v, `${v}%`] as const)} />
        <p className="nm-sv">{Math.round(bpm)} batidas por minuto. No guiado, ela sobe sozinha a cada parte que você termina.</p>
        <button className="nm-op" aria-pressed={p.contagem} onClick={() => mudar({ contagem: !p.contagem })}>Contagem antes de começar<small>{p.contagem ? 'ligada' : 'desligada'}</small></button>
        <button className="nm-op" aria-pressed={p.metronomo} onClick={() => mudar({ metronomo: !p.metronomo })}>Metrônomo<small>{p.metronomo ? 'ligado' : 'desligado'}</small></button>
      </Painel>}
      {painel === 'mais' && <Painel titulo={m.titulo} fechar={() => setPainel(null)}>
        <h3>Cor da música</h3><Cores atual={m.cor} escolher={c => rodar(() => mudarCor(m.id, c))} />
        <div>
          <button className="nm-op" onClick={montar}>Montar<small>cifra, tempo e melodia</small></button>
          {m.original && <button className="nm-op" onClick={() => void tocarOriginal()}>Tocar com a original<small>Spotify, no PC</small></button>}
          <button className="nm-op" onClick={() => setPainel('tutorial')}>{m.tutorial ? 'Ver o tutorial' : 'Procurar tutorial'}<small>YouTube</small></button>
          <button className="nm-op" aria-pressed={p.mic} onClick={() => mudar({ mic: !p.mic })}>Ouvir meu teclado<small>{p.mic ? 'ligado' : 'desligado'}</small></button>
          <button className="nm-op" disabled={ocupado} onClick={() => rodar(() => mudarEstado(m.id, sei ? 0 : 3), undefined, () => { setSei(!sei); irPara(sei ? primeiraFalta() : sec, !sei); setPainel(null) })}>{sei ? 'Ainda não sei tocar' : 'Já sei tocar'}</button>
        </div>
        <p className="nm-sv nm-pq">O microfone só serve para saber se você acertou o acorde. O som não sai do aparelho.</p>
      </Painel>}
      {painel === 'tutorial' && <Painel titulo="Tutorial" fechar={() => { setPainel(null); router.refresh() }}><Tutorial m={m} /></Painel>}
    </main>
  )
}

/** A letra da parte com os acordes em cima; o de agora fica marcado e a linha dele sempre à vista. */
function LetraComCifra({ cifra, nomes, k, ini, fim, ev }: { cifra: Cifra; nomes: string[]; k: number; ini: number; fim: number; ev: { b: number }[] }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => { ref.current?.closest('p')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [k])
  const naParte = (n: number) => ev[n].b >= ini && ev[n].b < fim
  let dentro = false
  return <div className="tq-letra nm-rola">{cifra.linhas.map((l, y) => {
    if (l.tipo === 'secao') { dentro = false; return null }
    const ks = l.segs.filter(s => s.k != null).map(s => s.k!)
    if (ks.length) dentro = ks.some(naParte)
    if (!dentro) return null
    return <p key={y}>{l.segs.map((s, z) => <span key={z} ref={s.k === k ? ref : undefined} className={s.k === k ? 'on' : undefined}><i>{s.k != null && nomes[s.k]}</i>{s.texto || ' '}</span>)}</p>
  })}</div>
}
