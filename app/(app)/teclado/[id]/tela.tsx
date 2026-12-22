'use client'
// Teclado · a aula. Uma parte por vez, em três passos (acordes, melodia, juntas): o vídeo em cima, as teclas embaixo e a
// explicação ao lado. Você avança com um toque; as teclas acendem na cor da mão e a próxima nota aparece mais fraca.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, AudioLines, Check, ChevronLeft, Ellipsis, Pause, Pencil, Play, Repeat, Send, Square, Volume2 } from 'lucide-react'
import { useRodar } from '../../mundo-comum'
import { cor, Cores, Escolha, Painel } from '../../base-musica'
import { useSom } from '../../musica/som'
import { linkNoPonto } from '@/lib/estudio-refs'
import * as A from '@/lib/aula'
import { acordeEm, acordeFinal, lerCifra, linhaDoTempo, passosDaAula, totalDe, trechosDe, type Cifra, type Nota, type Progresso, type Trecho } from '@/lib/teclado'
import { abcDe } from '@/lib/teclado-abc'
import { faixaValida, tomFacil, type Faixa } from '@/lib/teclado-mic'
import { campo, NOTA_PT, transpor, transporTom } from '@/lib/teoria'
import { apagarMusica, marcarConferido, mudarCor, mudarEstado, rascunhoIA, registrarVolta, tocou } from '../acoes'
import { corrigirNotas, explicarParte, perguntarAula, salvarOuvido, trocarAcorde } from '../acoes-aula'
import type { MusicaTeclado } from '../dados'
import { lerParteDuasVezes } from '../ler-parte'
import { lerVoz } from '../mic'
import { Partitura } from '../partitura'
import { usePratica } from '../pratica'
import { Montar } from './montar'
import { ouvirParte, podeOuvir } from './ouvir'
import * as som from './som'
import { Caindo, faixaDeTeclas, Teclas, type Acesa } from './teclas'
import { Tutorial } from './tutorial'
import { useVideo } from './video'

type Vista = 'video' | 'caindo' | 'cifra' | 'partitura'
type Prefs = { vista: Vista | null; facil: boolean; transp: number; tempo: number; repetir: boolean; contagem: boolean; metronomo: boolean }
const PADRAO: Prefs = { vista: null, facil: true, transp: 0, tempo: .75, repetir: false, contagem: true, metronomo: false }
const VELOCIDADES = [.5, .75, 1]
const espera = (ms: number) => new Promise(r => setTimeout(r, ms))

function usePrefs(id: string) {
  const chave = 'teclado-aula:' + id, [p, setP] = useState(PADRAO)
  useEffect(() => { try { const s = localStorage.getItem(chave); if (s) setP({ ...PADRAO, ...JSON.parse(s) }) } catch {} }, [chave])
  return [p, useCallback((m: Partial<Prefs>) => setP(v => { const n = { ...v, ...m }; try { localStorage.setItem(chave, JSON.stringify(n)) } catch {} return n }), [chave])] as const
}

export function TelaTocar({ m, trecho }: { m: MusicaTeclado; trecho?: string }) {
  const [montar, setMontar] = useState(false)
  if (montar) return <Montar m={m} voltar={() => setMontar(false)} />
  return lerCifra(m.letra).acordes.length || m.aula?.video ? <Aula m={m} trecho={trecho} montar={() => setMontar(true)} /> : <SemCifra m={m} montar={() => setMontar(true)} />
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

type Item = { chave: string; nome: string; tr: Trecho | null; pa: A.ParteAula | undefined }
function Aula({ m: daPagina, trecho, montar }: { m: MusicaTeclado; trecho?: string; montar: () => void }) {
  const [m, setM] = useState(daPagina)
  useEffect(() => setM(daPagina), [daPagina]) // a correção aparece na hora; depois vale o que o banco devolveu
  const [p, mudar] = usePrefs(m.id), { rodar, avisar, ocupado } = useRodar(), router = useRouter(), sp = useSom()
  const cifra = useMemo(() => lerCifra(m.letra), [m.letra]), ev = useMemo(() => linhaDoTempo(cifra.acordes, m.duracoes), [cifra, m.duracoes])
  const partes = useMemo((): Item[] => {
    const ts = trechosDe(cifra, ev, totalDe(ev, m.melodia)), soltos = ts.filter(t => t.id !== 'tudo' || ts.length === 1), pas = m.aula?.fonte !== 'cifra' ? m.aula?.partes ?? [] : []
    const doVideo = pas.map((pa): Item => ({ chave: 'v' + pa.nome, nome: pa.nome, tr: soltos.find(t => t.nome === pa.nome) ?? null, pa }))
    const resto = soltos.filter(t => !pas.some(x => x.nome === t.nome)).map((t): Item => ({ chave: t.id, nome: t.nome, tr: t, pa: m.aula?.partes.find(x => x.nome === t.nome) }))
    return [...doVideo, ...resto, ...(soltos.length > 1 ? [{ chave: 'tudo', nome: 'Inteira', tr: ts[ts.length - 1], pa: undefined }] : [])]
  }, [cifra, ev, m.melodia, m.aula])
  const [progresso, setProgresso] = useState<Progresso>(m.progresso), [sei, setSei] = useState(m.sei)
  const contam = partes.filter(x => x.chave !== 'tudo')
  const [sec, setSec] = useState(() => { const i = partes.findIndex(x => x.nome === trecho); return i >= 0 ? i : Math.max(0, partes.findIndex(x => x.chave !== 'tudo' && !m.progresso[x.nome])) })
  const temMelodia = m.melodia.length > 0
  const [passo, setPassoCru] = useState<A.Passo>(() => { const n = partes[sec]?.nome; return m.melodia.length && m.progresso[`${n} · 0`] ? m.progresso[`${n} · 1`] ? 2 : 1 : 0 })
  const [mi, setMi] = useState(0), [tocando, setTocando] = useState(false), [abrindo, setAbrindo] = useState(false), [original, setOriginal] = useState(false)
  const [corr, setCorr] = useState(false), [outro, setOutro] = useState(''), [painel, setPainel] = useState<null | 'mais' | 'tutorial'>(null)
  const [duvida, setDuvida] = useState(''), [resp, setResp] = useState<{ q: string; r: string; teclas: number[] } | null>(null), [mostra, setMostra] = useState(false), [pensando, setPensando] = useState<null | 'pergunta' | 'ler' | 'texto'>(null)
  const [ouvindo, setOuvindo] = useState<string | null>(null), cancelado = useRef(false), [falando, setFalando] = useState(false), [podeExato, setPodeExato] = useState(false), [estreita, setEstreita] = useState(false), [voz, setVoz] = useState<Faixa | null>(null)
  useEffect(() => { setPodeExato(podeOuvir()); setVoz(faixaValida(lerVoz())); const q = matchMedia('(max-width: 700px)'), f = () => setEstreita(q.matches); f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, [])

  const item = partes[Math.min(sec, partes.length - 1)], tr = item.tr, pa = item.pa
  const melodiaAqui = Boolean(tr && m.melodia.some(n => n.b >= tr.ini && n.b < tr.fim))
  const ts = useMemo(() => tr ? A.notasDoPasso({ ev, melodia: m.melodia, esquerda: m.esquerda, compasso: m.compasso }, tr, passo, p.facil, p.transp) : [], [ev, m.melodia, m.esquerda, m.compasso, tr, passo, p.facil, p.transp])
  const passos = useMemo(() => tr ? passosDaAula(ts, tr.ini, tr.fim) : [], [ts, tr]), j = Math.min(mi, Math.max(0, passos.length - 1))
  const nomes = useMemo(() => ev.map(e => ({ e, nome: acordeFinal(e.acorde, p.transp, p.facil && passo !== 1) })), [ev, p.transp, p.facil, passo])
  const [lo, hi] = useMemo(() => faixaDeTeclas(ts.map(t => t.n), estreita ? 17 : 36), [ts, estreita])
  const videoId = m.aula?.video ?? m.tutorial, vista: Vista = p.vista === 'video' && !videoId ? 'caindo' : p.vista ?? (videoId ? 'video' : 'caindo')
  const marcas = useMemo(() => tr && pa?.tempos.length ? A.marcasDe(pa, ev, tr) : null, [tr, pa, ev])
  const video = useVideo(videoId, pa?.t0 ?? 0), comVideo = vista === 'video' && Boolean(marcas) && !p.transp
  const pr = usePratica(m.id, m.hojeSeg, tocando), bpm = (pa?.bpm ?? m.bpm) * p.tempo

  // ---------- o que está aceso ----------
  const pos = useRef(0), [agora, setAgora] = useState({ b: 0, conta: 0 }), acende = useRef('')
  const emQue = useCallback((x: number) => { let i = -1; for (const q of passos) { if (q.b > x + 1e-6) break; i++ } return i }, [passos])
  useEffect(() => { if (!tocando) { const b = passos[j]?.b ?? tr?.ini ?? 0; pos.current = b; setAgora({ b, conta: 0 }) } }, [tocando, passos, j, tr])
  const acesas = useMemo(() => {
    const a = new Map<number, Acesa>()
    if (mostra && resp) { for (const n of resp.teclas) a.set(n, { mao: 'd' }); return a }
    const prox = passos.find(q => q.b > agora.b + 1e-6)
    for (const t of prox?.notas ?? []) a.set(t.n, { mao: t.mao, prox: true })
    if (!agora.conta) for (const t of ts) if (t.b <= agora.b + 1e-6 && t.b + t.d - .03 > agora.b) a.set(t.n, { mao: t.mao })
    return a
  }, [agora, ts, passos, mostra, resp])

  // ---------- tocar ----------
  const batidas = useRef<(() => number) | null>(null), cont = useRef(0), de = useRef(0), vez = useRef(0), avisado = useRef(false), comOrig = useRef(false), metro = useRef(p.metronomo), ultima = useRef(-Infinity)
  metro.current = p.metronomo
  const modoVideo = useRef(false)
  const parar = useCallback(() => {
    vez.current++; setAbrindo(false); setTocando(false)
    if (batidas.current) { batidas.current = null; void som.parar() }
    if (modoVideo.current) { modoVideo.current = false; video.parar() }
    if (comOrig.current) { comOrig.current = false; setOriginal(false); if (sp?.tocando && !sp.tocando.pausado) void sp.alternar() }
  }, [sp, video.parar]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { void som.parar(); speechSynthesis?.cancel() }, [])
  const marcarAberta = () => { if (!avisado.current) { avisado.current = true; void tocou(m.id) } }
  const tocar = async (deOriginal = false) => {
    if (!tr || !passos.length) return
    marcarAberta(); setMostra(false)
    const ini = p.repetir || deOriginal || j >= passos.length - 1 ? tr.ini : passos[j].b
    de.current = ini; ultima.current = -Infinity; acende.current = ''
    if (comVideo && marcas && !deOriginal) {
      if (!video.pronto) return avisar('O vídeo ainda está abrindo.')
      modoVideo.current = true; setTocando(true); return video.tocar(A.segundoEm(marcas, ini), p.tempo)
    }
    const n = deOriginal || !p.contagem ? 0 : m.compasso, minha = ++vez.current
    cont.current = n; setAbrindo(true)
    const f = await som.tocar({ toques: ts, ini, fim: tr.fim, bpm: deOriginal ? m.bpm : bpm, contagem: n, porCompasso: m.compasso, metronomo: deOriginal ? { current: false } : metro, mudo: { current: { d: deOriginal, e: deOriginal } } })
    if (minha !== vez.current) return
    setAbrindo(false); batidas.current = f; setTocando(true)
  }
  const acabou = useRef(() => {})
  acabou.current = () => {
    if (comOrig.current) return void sp?.ir(iniOriginal() * 1000)
    if (p.repetir) { if (modoVideo.current && marcas && tr) video.tocar(A.segundoEm(marcas, tr.ini), p.tempo); return }
    parar(); setMi(0)
  }
  useEffect(() => {
    if (!tocando || !tr) return
    let raf = 0, visto = false
    const cada = () => {
      raf = requestAnimationFrame(cada)
      let x: number
      if (modoVideo.current) {
        const t = video.agora()
        if (t == null) { if (visto && video.estado() === 2) { setMi(Math.max(0, emQue(pos.current))); parar() } return }
        visto = true; x = A.batidaEm(marcas!, t)
        if (x < tr.ini - 2 || x > tr.fim + 2) return // foi para outro ponto do vídeo
        if (x >= tr.fim) return acabou.current()
      } else {
        if (!batidas.current) return
        x = de.current + batidas.current() - cont.current
        if (!p.repetir && !comOrig.current && x >= tr.fim - .06 || x < ultima.current - 1) { ultima.current = x; acabou.current(); if (!batidas.current) return }
        ultima.current = x
      }
      pos.current = x
      const conta = !modoVideo.current && x < de.current ? Math.ceil(de.current - x) : 0, b = Math.max(x, tr.ini), chave = `${conta}|${emQue(b)}|${acordeEm(ev, b)}|${Math.floor(b)}|${ts.filter(t => t.b <= b && t.b + t.d - .03 > b).length}`
      if (chave !== acende.current) { acende.current = chave; setAgora({ b, conta }) }
    }
    raf = requestAnimationFrame(cada)
    return () => cancelAnimationFrame(raf)
  }, [tocando, tr, marcas, ts, ev, emQue, p.repetir, parar]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- caminho da aula ----------
  const irPara = (n: number, q: A.Passo = 0) => { parar(); setSec(n); setPassoCru(q); setMi(0); setResp(null); setMostra(false); setCorr(false) }
  const setPasso = (q: A.Passo) => irPara(sec, q)
  const ultimo: A.Passo = melodiaAqui ? 2 : 0
  const concluir = () => {
    const chave = passo === ultimo ? item.nome : `${item.nome} · ${passo}`
    const novo: Progresso = { ...progresso, [chave]: { melhor: Math.max(progresso[chave]?.melhor ?? 0, p.tempo), voltas: (progresso[chave]?.voltas ?? 0) + 1, em: '' } }
    setProgresso(novo)
    void registrarVolta(m.id, chave, p.tempo).then(r => { if (r.erro) avisar(r.erro) })
    if (passo !== ultimo) { const q = (passo + 1) as A.Passo; irPara(sec, q); return avisar(`Boa. Agora ${q === 1 ? 'a melodia' : 'as duas juntas'}.`) }
    const prox = partes.findIndex((x, n) => n > sec && x.chave !== 'tudo' && !novo[x.nome]), volta = prox >= 0 ? prox : partes.findIndex(x => x.chave !== 'tudo' && !novo[x.nome])
    if (volta >= 0) { irPara(volta); return avisar(`Parte pronta. Agora vem ${partes[volta].nome}.`) }
    if (!sei) { setSei(true); void mudarEstado(m.id, 3) }
    const tudo = partes.findIndex(x => x.chave === 'tudo')
    irPara(tudo >= 0 ? tudo : sec, ultimo); avisar('Todas as partes prontas. Toque do começo ao fim.')
  }
  const avancar = (d: 1 | -1) => {
    if (tocando) { setMi(Math.max(0, emQue(pos.current))); return parar() }
    if (!passos.length) return
    pr.sinal(); marcarAberta(); setMostra(false)
    if (d > 0 && j >= passos.length - 1) return concluir()
    const n = Math.max(0, j + d); setMi(n); void som.acorde(passos[n].notas.map(t => t.n))
  }

  // ---------- corrigir ----------
  const k = Math.max(0, acordeEm(ev, agora.b)), atual = nomes[k]
  const mexeEsq = passo === 0 && !p.facil && Boolean(tr && m.esquerda.some(n => n.b >= tr.ini && n.b < tr.fim)), soAcorde = passo === 0 && !mexeEsq
  const guardarNotas = (qual: 'melodia' | 'esquerda', ns: Nota[]) => { const antes = m; setM({ ...m, [qual]: ns }); rodar(async () => { const r = await corrigirNotas(m.id, qual, ns); if (r.erro) setM(antes); return r }) }
  const corrigir = (n: number | null) => {
    if (soAcorde) return avisar('Aqui a mão segue o acorde. Escolha o certo na faixa amarela.')
    const qual = mexeEsq ? 'esquerda' : 'melodia', das = passos[j]?.notas.filter(t => t.mao === (mexeEsq ? 'e' : 'd')) ?? []
    if (!das.length) return avisar('Nenhuma nota desta mão começa aqui. Avance até ela.')
    const alvo = das.reduce((a, t) => n != null && Math.abs(t.n - n) < Math.abs(a.n - n) ? t : a), i = m[qual].findIndex(x => x.b === alvo.b && x.n === alvo.n - p.transp)
    if (i < 0) return
    guardarNotas(qual, n == null ? m[qual].filter((_, q) => q !== i) : m[qual].map((x, q) => q === i ? { b: x.b, d: x.d, n: n - p.transp } : x))
  }
  const porAcorde = (a: string) => { const antes = m, c = p.transp ? transpor(a, -p.transp) : a; setOutro(''); setM({ ...m, letra: A.trocarAcordeNaLetra(m.letra, k, c) }); rodar(async () => { const r = await trocarAcorde(m.id, k, c); if (r.erro) setM(antes); return r }) }
  const opcoes = useMemo(() => [...new Set([...campo(m.tom).map(g => g.acorde), ...ev.map(e => e.acorde)].map(a => p.transp ? transpor(a, p.transp) : a))].slice(0, 14), [m.tom, ev, p.transp])
  const apertar = (n: number) => { void som.nota(n); pr.sinal(); if (corr && !tocando) corrigir(n) }

  // ---------- IA e escuta ----------
  const pensar = async <T extends { erro?: string }>(que: NonNullable<typeof pensando>, f: () => Promise<T>) => { setPensando(que); const r = await f(); setPensando(null); if (r.erro) { avisar(r.erro); return null } return r }
  const perguntar = async () => { const q = duvida.trim(); if (!q || pensando) return; const r = await pensar('pergunta', () => perguntarAula(m.id, item.nome, passo, q)); if (r?.resposta) { setResp({ q, r: r.resposta, teclas: r.teclas ?? [] }); setDuvida('') } }
  const exatidao = async () => {
    if (!marcas || !tr || !pa) return
    parar(); mudar({ vista: 'video' }); cancelado.current = false; setOuvindo('Escolha esta aba, com o som')
    try {
      const ns = await ouvirParte(video, marcas[0][1], marcas[marcas.length - 1][1], setOuvindo, () => cancelado.current)
      if (!ns) return
      const c = A.corrigirPeloSom(ns, marcas, ev, tr)
      if (!c.melodia.length && !c.esquerda.length) return avisar('Não achei notas de piano no som desta parte. Nada mudou.')
      const r = await salvarOuvido(m.id, item.nome, c)
      avisar(r.erro ?? `${item.nome}: ${c.melodia.length + c.esquerda.length} notas ouvidas${c.acordes.length ? ` e ${c.acordes.length} ${c.acordes.length === 1 ? 'acorde corrigido' : 'acordes corrigidos'}` : ''}.`)
    } catch (e) { avisar((e as Error).message) } finally { setOuvindo(null) }
  }
  const texto = useMemo(() => tr ? A.textoDe(pa, passo) ?? A.explicacaoBase(passo, item.nome, ev.filter(e => e.b >= tr.ini && e.b < tr.fim), ts, melodiaAqui) : null, [tr, pa, passo, item.nome, ev, ts, melodiaAqui]), daIA = Boolean(A.textoDe(pa, passo))
  const falar = () => {
    if (falando) { speechSynthesis.cancel(); return setFalando(false) }
    if (!texto) return
    const f = new SpeechSynthesisUtterance([texto.titulo, texto.ritmo, texto.dedos, texto.trava].filter(Boolean).join('. ')); f.lang = 'pt-BR'
    const v = speechSynthesis.getVoices().find(x => x.lang.replace('_', '-').startsWith('pt-BR')); if (v) f.voice = v
    f.onend = f.onerror = () => setFalando(false); speechSynthesis.cancel(); speechSynthesis.speak(f); setFalando(true)
  }
  useEffect(() => { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); setFalando(false) }, [sec, passo])

  // ---------- a original, no Spotify do PC ----------
  const iniOriginal = () => m.originalIni + (tr?.ini ?? 0) * 60 / m.bpm
  const tocarOriginal = async () => {
    if (!m.original) return
    setPainel(null); parar()
    if (!(sp?.conectado && sp.pc)) {
      window.open(linkNoPonto({ fonte: 'spotify', externo: m.original, tempo: Math.floor(iniOriginal()) }), '_blank', 'noopener')
      return avisar(sp?.conectado ? 'No celular a original abre no app do Spotify. Toque junto de ouvido.' : 'Conecte o Spotify em Música, no PC, para as teclas acenderem junto.')
    }
    if (!await sp.tocar('spotify:track:' + m.original)) return avisar('O Spotify não tocou. Confira em Música.')
    await espera(900); await sp.ir(iniOriginal() * 1000); await espera(300)
    comOrig.current = true; setOriginal(true); await tocar(true)
  }

  const atalho = useRef({ avancar, tocar: () => { if (tocando) parar(); else void tocar() } }); atalho.current = { avancar, tocar: () => { if (tocando) parar(); else void tocar() } }
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, [role=dialog]') || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { e.preventDefault(); atalho.current.avancar(e.code === 'ArrowRight' ? 1 : -1) }
      else if (e.code === 'Space' && !e.repeat && !(e.target as HTMLElement).closest(':is(button, a):focus-visible')) { e.preventDefault(); atalho.current.avancar(1) }
    }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])

  // ---------- tela ----------
  const abc = useMemo(() => vista === 'partitura' && tr ? abcDe({ toques: ts, acordes: nomes.map(x => ({ b: x.e.b, nome: x.nome })), ini: tr.ini, fim: tr.fim, porCompasso: m.compasso, bpm: m.bpm, tom: m.tom, transp: p.transp, porLinha: innerWidth < 700 ? 2 : 4 }) : '', [vista, ts, nomes, tr, m.compasso, m.bpm, m.tom, p.transp])
  const vozBoa = useMemo(() => voz && temMelodia ? tomFacil(m.melodia.map(n => n.n), voz) : null, [voz, temMelodia, m.melodia])
  const nomeTom = (t: number) => m.tom ? transporTom(m.tom, t) : t ? `${t > 0 ? '+' : ''}${t}` : 'Original'
  const doTrecho = nomes.filter(x => tr && x.e.b >= tr.ini && x.e.b < tr.fim), temLetra = cifra.linhas.some(l => l.tipo === 'linha' && l.segs.some(s => s.k != null && /\p{L}{2}/u.test(s.texto)))
  const mao = passo === 0 && ts[0]?.mao === 'e' ? 'e' : 'd', soando = ts.filter(t => t.mao === mao && t.b <= agora.b + 1e-6 && t.b + t.d > agora.b), direita = passo === 1 ? soando[0] : undefined
  const sequencia = passo === 1 ? [...new Set(ts.slice(0, 5).map(t => NOTA_PT[t.n % 12]))].join(', ') : doTrecho.map(x => x.nome).filter((x, i, l) => x !== l[i - 1]).slice(0, 8).join(', ')
  return (
    <main className="nm" data-faixa="teclado">
      <div className="nm-cheia tq-aula" style={cor(m.cor)}>
        <header className="tq-acab"><Link className="nm-ic" href="/teclado" aria-label="Voltar"><ChevronLeft size={26} /></Link><h1 className="titulo">{m.titulo}</h1>
          {pa?.exato ? <span className="tq-pc nm-pq tq-exato"><Check size={17} />Notas conferidas pelo som</span> : podeExato && marcas && m.aula?.fonte !== 'original' && <button className="nm-bt tq-pc" disabled={Boolean(ouvindo)} onClick={() => void exatidao()}><AudioLines size={18} />Ouvir com precisão</button>}
          {tr && <button className="nm-bt" aria-pressed={corr} aria-label="Corrigir" onClick={() => { parar(); setCorr(!corr) }}><Pencil size={17} /><span className="tq-pc">Corrigir</span></button>}
          <button className="nm-ic" onClick={() => { parar(); setPainel('mais') }} aria-label="Mais desta música"><Ellipsis size={24} /></button></header>

        <div className="tq-palco">
          <div className="tq-vista" role="group" aria-label="O que aparece">{([['video', 'Vídeo'], ['caindo', 'Notas caindo'], ['cifra', temLetra ? 'Letra' : 'Cifra'], ['partitura', 'Partitura']] as const).filter(([v]) => v !== 'video' || videoId).map(([v, n]) => <button key={v} aria-pressed={vista === v} onClick={() => { parar(); mudar({ vista: v }) }}>{n}</button>)}</div>
          <div className={'tq-cena ' + vista}>
            {videoId && <div className="tq-yt" ref={video.caixa} hidden={vista !== 'video'} />}
            {vista !== 'video' && tr && (vista === 'caindo' ? <Caindo lo={lo} hi={hi} toques={ts} eventos={passo === 1 ? [] : nomes} pos={pos} ini={tr.ini} fim={tr.fim} porCompasso={m.compasso} />
              : vista === 'partitura' ? <div className="tq-pauta nm-rola"><Partitura abc={abc} /></div>
              : temLetra ? <LetraComCifra cifra={cifra} nomes={nomes.map(x => x.nome)} k={k} ini={tr.ini} fim={tr.fim} ev={ev} />
              : <div className="tq-chips nm-rola">{doTrecho.map(x => <span key={x.e.k} className={x.e.k === k ? 'on' : undefined}>{x.nome}<small>{String(x.e.d).replace('.', ',')} {x.e.d === 1 ? 'tempo' : 'tempos'}</small></span>)}</div>)}
          </div>
          {tr && (vista === 'video' || vista === 'caindo') && <div className="tq-gigante" aria-live="off">{agora.conta || (passo === 1 ? direita && NOTA_PT[direita.n % 12] : atual?.nome)}</div>}
          {ouvindo && <div className="tq-ouvindo" role="status"><AudioLines size={34} /><b>{ouvindo}</b><p>O vídeo toca e eu tiro as notas aqui no computador. O som não é guardado nem enviado.</p><button className="nm-bt" onClick={() => { cancelado.current = true }}>Cancelar</button></div>}
          {corr && tr && <div className="tq-corr"><span>{soAcorde ? `Qual é o acorde no lugar de ${atual?.nome}?` : `Toque na tecla certa para trocar ${passos[j]?.notas.filter(t => t.mao === (mexeEsq ? 'e' : 'd')).map(t => NOTA_PT[t.n % 12]).join(' ou ') || 'a nota'}.`}</span>
            {passo !== 1 && opcoes.map(a => <button key={a} className="nm-bt" aria-pressed={a === atual?.nome} disabled={ocupado} onClick={() => porAcorde(a)}>{a}</button>)}
            {passo !== 1 && <form onSubmit={e => { e.preventDefault(); if (outro.trim()) porAcorde(outro.trim()) }}><input value={outro} onChange={e => setOutro(e.target.value)} placeholder="Outro" aria-label="Outro acorde" maxLength={12} autoCapitalize="off" autoCorrect="off" /></form>}
            {!soAcorde && <button className="nm-bt" disabled={ocupado} onClick={() => corrigir(null)}>Tirar a nota</button>}<button className="nm-bt" onClick={() => setCorr(false)}>Pronto</button></div>}
        </div>

        <div className="tq-exp">
          <div className="tq-partes">{partes.map((x, n) => <button key={x.chave} className="nm-bt" aria-pressed={n === sec} onClick={() => irPara(n)}>{progresso[x.nome] && x.chave !== 'tudo' ? <Check size={16} /> : null}{x.nome}</button>)}</div>
          {tr && melodiaAqui && <div className="tq-abas" role="group" aria-label="O que praticar">{A.PASSOS.map((n, q) => <button key={n} aria-pressed={passo === q} onClick={() => setPasso(q as A.Passo)}>{n}</button>)}</div>}
          {!tr || !texto ? <div className="tq-txt nm-rola"><h2>Esta parte ainda não foi lida</h2><p>A IA assiste a este trecho do vídeo e escreve os acordes, a melodia e a explicação. Leva perto de um minuto.</p><button className="nm-bt cheio" disabled={Boolean(pensando)} onClick={() => void pensar('ler', () => lerParteDuasVezes(m.id, item.nome))}>{pensando === 'ler' ? 'Lendo o vídeo' : `Ler ${item.nome}`}</button></div>
            : <><div className="tq-txt nm-rola">
              {!m.conferido && !pa?.exato && <p className="tq-aviso">A IA leu estas notas e pode ter errado. <button onClick={() => { setM({ ...m, conferido: true }); void marcarConferido(m.id) }}>Já conferi</button></p>}
              <h2>{texto.titulo}</h2><p>{passo === 1 ? 'Começa em' : 'A sequência é'} <b>{sequencia}</b>.</p>
              <div><h3>Conte assim</h3><div className="tq-contar">{A.contagem(ts, tr.ini, Math.max(tr.ini, agora.b), m.compasso).map((x, i) => <span key={i} className={x.d ? x.e ? 'd e' : 'd' : x.e ? 'e' : undefined}>{x.r}</span>)}</div><p>{texto.ritmo}</p></div>
              <div><h3>Dedos</h3><Mao lado={mao} usa={soando.map(t => t.dedo).filter((x): x is number => x != null)} /><p>{texto.dedos}</p></div>
              {texto.trava && <div><h3>Onde costuma travar</h3><p>{texto.trava}</p></div>}
              {resp && <div className="tq-resp"><b>{resp.q}</b><p>{resp.r}</p>{resp.teclas.length > 0 && <button className="nm-bt" aria-pressed={mostra} onClick={() => { parar(); if (!mostra) void som.acorde(resp.teclas); setMostra(!mostra) }}>Mostrar nas teclas</button>}</div>}
              <div className="nm-ops"><button className="nm-bt" onClick={falar}>{falando ? <Square size={16} /> : <Volume2 size={18} />}{falando ? 'Parar' : 'Ouvir a explicação'}</button>
                {!daIA && item.chave !== 'tudo' && <button className="nm-bt" disabled={Boolean(pensando)} onClick={() => void pensar('texto', () => explicarParte(m.id, item.nome))}>{pensando === 'texto' ? 'Escrevendo' : 'Explicar com mais detalhe'}</button>}</div>
              {!melodiaAqui && item.chave !== 'tudo' && <p className="nm-sv nm-pq">{m.aula?.video ? 'Não deu para ler a melodia desta parte. ' : 'Esta música ainda não tem melodia. '}<button className="tq-liga" onClick={montar}>Tocar a melodia para o app gravar</button></p>}
            </div>
            <form className="tq-perg" onSubmit={e => { e.preventDefault(); void perguntar() }}><input value={duvida} onChange={e => setDuvida(e.target.value)} placeholder={pensando === 'pergunta' ? 'Pensando' : 'Pergunte sobre este trecho'} aria-label="Pergunte sobre este trecho" maxLength={500} autoComplete="off" /><button className="nm-ic" disabled={Boolean(pensando) || !duvida.trim()} aria-label="Perguntar"><Send size={20} /></button></form></>}
        </div>

        <Teclas lo={lo} hi={hi} acesas={acesas} nomes aoTocar={apertar} />
        <div className="tq-ctl">
          <button className="nm-play" onClick={() => { if (tocando) { setMi(Math.max(0, emQue(pos.current))); parar() } else void tocar() }} disabled={!tr || Boolean(ouvindo)} aria-busy={abrindo} aria-label={tocando ? 'Parar' : comVideo ? 'Tocar o vídeo deste ponto' : 'Tocar o trecho'}>{tocando ? <Pause size={26} /> : <Play size={26} />}</button>
          <button className="nm-bt nm-num" onClick={() => { const v = VELOCIDADES[(VELOCIDADES.indexOf(p.tempo) + 1) % 3]; mudar({ tempo: v }); if (modoVideo.current) video.velocidade(v); else if (tocando && !original) void som.mudarAndamento((pa?.bpm ?? m.bpm) * v) }} aria-label={`Velocidade ${Math.round(p.tempo * 100)}%`}>{Math.round(p.tempo * 100)}%</button>
          <button className="nm-bt tq-pc" aria-pressed={p.repetir} onClick={() => { parar(); mudar({ repetir: !p.repetir }) }}><Repeat size={17} />Repetir</button>
          <button className="nm-bt" onClick={() => { parar(); setMi(0); mudar({ facil: !p.facil }) }} aria-label={`Nível: ${p.facil ? 'fácil' : 'completo'}`}>{p.facil ? 'Fácil' : m.aula?.video ? 'Como no vídeo' : 'Completo'}</button>
          <button className="nm-ic" onClick={() => avancar(-1)} disabled={!tr || !j && !tocando} aria-label="Nota anterior"><ChevronLeft size={24} /></button>
          <button className="nm-bt tq-av" onClick={() => avancar(1)} disabled={!tr}>{tocando ? 'Parar aqui' : j >= passos.length - 1 ? 'Terminei' : 'Próxima'}<ArrowRight size={20} /></button>
        </div>
      </div>

      {painel === 'mais' && <Painel titulo={m.titulo} fechar={() => setPainel(null)}>
        <h3>Tom</h3><div className="nm-ops"><button className="nm-bt" onClick={() => mudar({ transp: Math.max(-11, p.transp - 1) })} aria-label="Meio tom abaixo">−</button><b className="tq-tom">{nomeTom(p.transp)}</b><button className="nm-bt" onClick={() => mudar({ transp: Math.min(11, p.transp + 1) })} aria-label="Meio tom acima">+</button>
          {p.transp !== 0 && <button className="nm-bt" onClick={() => mudar({ transp: 0 })}>Voltar ao tom</button>}{vozBoa && vozBoa.transp !== p.transp && <button className="nm-bt" onClick={() => mudar({ transp: vozBoa.transp })}>Bom para a sua voz: {nomeTom(vozBoa.transp)}</button>}</div>
        {p.transp !== 0 && m.aula?.video && <p className="nm-sv nm-pq">Fora do tom do vídeo, quem toca é o piano do app.</p>}
        <h3>Velocidade</h3><Escolha rotulo="Velocidade" valor={p.tempo} mudar={v => { parar(); mudar({ tempo: v }) }} opcoes={VELOCIDADES.map(v => [v, `${v * 100}%`] as const)} />
        <div>
          <button className="nm-op" aria-pressed={p.repetir} onClick={() => mudar({ repetir: !p.repetir })}>Repetir a parte<small>{p.repetir ? 'ligado' : 'desligado'}</small></button>
          <button className="nm-op" aria-pressed={p.contagem} onClick={() => mudar({ contagem: !p.contagem })}>Contagem antes de começar<small>{p.contagem ? 'ligada' : 'desligada'}</small></button>
          <button className="nm-op" aria-pressed={p.metronomo} onClick={() => mudar({ metronomo: !p.metronomo })}>Metrônomo<small>{p.metronomo ? 'ligado' : 'desligado'}</small></button>
          {pa && m.aula?.video && tr && <button className="nm-op" disabled={Boolean(pensando)} onClick={() => { if (confirm(`Ler ${item.nome} de novo? As correções desta parte se perdem.`)) { setPainel(null); avisar('Lendo o vídeo de novo.'); void pensar('ler', () => lerParteDuasVezes(m.id, item.nome)) } }}>Ler esta parte de novo<small>{item.nome}</small></button>}
          <button className="nm-op" onClick={montar}>Montar<small>cifra, tempo e melodia</small></button>
          {m.original && <button className="nm-op" onClick={() => void tocarOriginal()}>Tocar com a original<small>Spotify, no PC</small></button>}
          <button className="nm-op" onClick={() => setPainel('tutorial')}>{m.tutorial ? 'O vídeo' : 'Procurar vídeo'}<small>YouTube</small></button>
          <button className="nm-op" disabled={ocupado} onClick={() => rodar(() => mudarEstado(m.id, sei ? 0 : 3), undefined, () => { setSei(!sei); setPainel(null) })}>{sei ? 'Ainda não sei tocar' : 'Já sei tocar'}</button>
        </div>
        <h3>Cor da música</h3><Cores atual={m.cor} escolher={c => rodar(() => mudarCor(m.id, c))} />
        <button className="nm-op nm-perigo" disabled={ocupado} onClick={() => confirm(`Apagar a aula de ${m.titulo}? Não dá para desfazer.`) && rodar(() => apagarMusica(m.id), 'Aula apagada.', () => router.push('/teclado'))}>Apagar esta aula</button>
        <p className="nm-sv nm-pq">{contam.filter(x => progresso[x.nome]).length} de {contam.length} partes prontas. No PC, as setas voltam e avançam.</p>
      </Painel>}
      {painel === 'tutorial' && <Painel titulo="Vídeo" fechar={() => { setPainel(null); router.refresh() }}><Tutorial m={m} /></Painel>}
    </main>
  )
}

/** A mão com os dedos numerados; os que tocam agora ficam na cor dela. */
function Mao({ lado, usa }: { lado: 'd' | 'e'; usa: number[] }) {
  const e = lado === 'e', nums = e ? [5, 4, 3, 2, 1] : [1, 2, 3, 4, 5], alt = e ? [46, 70, 80, 72, 34] : [34, 72, 80, 70, 46]
  return <svg className="tq-mao" viewBox="0 0 250 122" role="img" aria-label={`Mão ${e ? 'esquerda' : 'direita'}${usa.length ? `, dedo ${usa.join(', ')}` : ''}`}><path d="M36 122V92q0-14 18-14h142q18 0 18 14v30z" />{nums.map((n, k) => <g key={n} className={usa.includes(n) ? lado : undefined}><rect x={38 + k * 36} y={96 - alt[k]} width="29" height={alt[k] + 14} rx="14.5" /><text x={52.5 + k * 36} y={117 - alt[k]} textAnchor="middle" fontSize="17" fontWeight="800">{n}</text></g>)}</svg>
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
