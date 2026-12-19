'use client'
// Sala de teclado · a música aberta, no jeito mínimo escolhido (protótipo D, sem a sala): título, "só acordes" ou
// "acordes + melodia", cifra ou rolo, o teclado acendendo e a barra (tocar, andamento, trecho). O resto fica em "Ajustes".
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { Disc3, Sparkles, ArrowLeft, ArrowRight, Check, Volume2, X, Minus, Pause, Play, Plus, SlidersHorizontal, Undo2 } from 'lucide-react'
import { estrelasDe, passoFeito, passosDaAula, subir, type Progresso, duracoesDoToque, melodiaGravada, moverTroca, trocarMelodia, type Nota, acordeEm, acordeFinal, COR_ESTADO, ESTADOS, janela, lerCifra, lerDuracoes, linhaDoTempo, toques as calcToques, totalDe, trechosDe, type Opcoes } from '@/lib/teclado'
import { transporTom } from '@/lib/teoria'
import { marcarConferido, rascunhoIA, salvarOriginal, registrarVolta, apagarMusica, mudarEstado, salvarDuracoes, salvarMelodia, salvarMusica, tocou } from '../acoes'
import type { MusicaTeclado } from '../dados'
import { Rolo, Teclas, type Acesa } from './teclas'
import * as som from './som'
import { usePratica } from '../pratica'
import { Gravacoes } from './gravacoes'
import { META } from '@/lib/teclado-pratica'
import { abcDe } from '@/lib/teclado-abc'
import { melodiaDaVoz, classesNoQuadro, faixaValida, midiDe, notasCantadas, rms, tomFacil, yin, type Amostra, type Faixa } from '@/lib/teclado-mic'
import { linkNoPonto } from '@/lib/estudio-refs'
import { buscaCifraClub } from '@/lib/letra-busca'
import { faixaDaMelodia, faixaDaTranscricao, lerMidi, notasNoRitmo, vozDoCentro, melodiaDoMidi, type FaixaMidi } from '@/lib/midi'
import { gravarMic, transcrever } from './transcrever'
import { Videos } from './videos'
import { Partitura } from '../partitura'
import { lerVoz, useMic } from '../mic'
import { posAgora, useSom, type Som } from '../../musica/som'
import '../teclado.css'

type Prefs = { modo: 'acordes' | 'melodia'; nivel: 1 | 2 | 3; arpejo: boolean; comAcordes: boolean; transp: number; facil: boolean; tempo: number
  trecho: string; contagem: boolean; metronomo: boolean; vista: 'cifra' | 'rolo' | 'partitura'; nomes: boolean; todas: boolean; aula: 'seguir' | 'esperar'; subir: boolean
  micAula: boolean; cantar: boolean; latencia: number }
const PADRAO: Prefs = { modo: 'acordes', nivel: 1, arpejo: false, comAcordes: true, transp: 0, facil: false, tempo: 0.8, trecho: 'tudo', contagem: true, metronomo: false, vista: 'cifra', nomes: true, todas: false, aula: 'seguir', subir: false, micAula: false, cantar: false, latencia: 150 }

function usePrefs(id: string) {
  const [p, setP] = useState<Prefs>(PADRAO)
  useEffect(() => { try { const s = localStorage.getItem('teclado:' + id); if (s) setP({ ...PADRAO, ...JSON.parse(s) }) } catch {} }, [id])
  const mudar = useCallback((m: Partial<Prefs>) => setP(v => { const n = { ...v, ...m }; try { localStorage.setItem('teclado:' + id, JSON.stringify(n)) } catch {} return n }), [id])
  return [p, mudar] as const
}

export function TelaTocar({ m, trecho, gravar, semLetra }: { m: MusicaTeclado; trecho?: string; gravar?: boolean; semLetra?: boolean }) {
  const [p, mudar] = usePrefs(m.id)
  const [ajustes, setAjustes] = useState(Boolean(gravar))
  const [tocando, setTocando] = useState(false)
  const [k, setK] = useState(-1)
  const [conta, setConta] = useState(0)
  const [acesas, setAcesas] = useState<Map<number, Acesa>>(new Map())
  const pos = useRef(0)
  const batidas = useRef<(() => number) | null>(null)
  const metro = useRef(p.metronomo), mudo = useRef({ d: false, e: false })
  const [mudoV, setMudoV] = useState({ d: false, e: false })
  const avisado = useRef(false)
  const router = useRouter()
  // T2: tempo e melodia ainda não salvos, e a gravação em curso (tocar no ritmo ou tocar a melodia)
  const [durLocal, setDurLocal] = useState<number[] | null>(null)
  const [melLocal, setMelLocal] = useState<Nota[] | null>(null)
  const [gravando, setGravando] = useState<null | 'tempo' | 'melodia' | 'voz' | 'ritmo'>(null)
  const [batidos, setBatidos] = useState(0)
  const tapas = useRef<number[]>([])
  const apertos = useRef<{ b0: number; b1: number; n: number }[]>([])
  const abertos = useRef(new Map<number, number>())
  const fimGrav = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [salvando, iniciarSalvar] = useTransition()
  const vozGrav = useRef<Amostra[]>([])
  const [msgSalvo, setMsgSalvo] = useState('')
  const [aviso, setAviso] = useState('') // erros de ouvir, cantar e MIDI (aparecem na seção da melodia)
  // T3: aula "esperar e confirmar" e progresso por trecho
  const [progresso, setProgresso] = useState<Progresso>(m.progresso)
  const [passo, setPasso] = useState<number | null>(null)
  const [voltaAula, setVoltaAula] = useState(1)
  const tocadas = useRef<number[]>([])
  const [avisoVolta, setAvisoVolta] = useState('')
  const pr = usePratica(m.id, m.hojeSeg, tocando || !!gravando || passo != null)
  metro.current = p.metronomo
  // T7/T8: contagem do que está tocando, voz cantada, a original no Spotify
  const cont = useRef(0), ultX = useRef(0), aoVoltar = useRef(() => {}), aoParar = useRef(() => {})
  const amostras = useRef<Amostra[]>([]), silencio = useRef(0), acerto = useRef(0)
  const [cantada, setCantada] = useState<{ n: number; cents: number } | null>(null)
  const [voz, setVoz] = useState<Faixa | null>(null)
  useEffect(() => setVoz(faixaValida(lerVoz())), [])
  const sp = useSom()
  const comOrig = useRef(false)
  const [comOriginal, setComOriginal] = useState(false)
  const [conferido, setConferido] = useState(m.conferido)
  const [iaMsg, setIaMsg] = useState('')
  const [iaOcupado, iniciarIA] = useTransition()

  const cifra = useMemo(() => lerCifra(m.letra), [m.letra])
  const dur = durLocal ?? m.duracoes, mel = melLocal ?? m.melodia
  const ev = useMemo(() => linhaDoTempo(cifra.acordes, dur), [cifra, dur])
  const total = totalDe(ev, mel)
  const trechos = useMemo(() => trechosDe(cifra, ev, total), [cifra, ev, total])
  const tr = trechos.find(t => t.id === p.trecho) ?? trechos[trechos.length - 1] ?? { id: 'tudo', nome: 'Inteira', ini: 0, fim: 0 }
  const temMelodia = mel.length > 0
  // veio da lição de hoje com um trecho: abre nele
  useEffect(() => { const t = trechos.find(x => x.nome === trecho); if (t) mudar({ trecho: t.id }) }, [trecho]) // eslint-disable-line react-hooks/exhaustive-deps
  const modo = temMelodia ? p.modo : 'acordes'
  const opcoes: Opcoes = { modo, nivel: p.nivel, arpejo: p.arpejo, comAcordes: p.comAcordes, transp: p.transp, facil: p.facil, porCompasso: m.compasso }
  const chave = JSON.stringify(opcoes)
  const lista = useMemo(() => calcToques(ev, mel, opcoes), [ev, mel, chave]) // eslint-disable-line react-hooks/exhaustive-deps
  const nomes = useMemo(() => ev.map(e => ({ e, nome: acordeFinal(e.acorde, p.transp, p.facil) })), [ev, p.transp, p.facil])
  const [lo, hi] = p.todas ? [36, 97] : janela(lista.filter(t => t.b >= tr.ini && t.b < tr.fim).map(t => t.n))
  const bpm = m.bpm * p.tempo

  // a cada quadro: posição, acorde atual e teclas acesas
  const quadro = useCallback((b: number) => {
    const contagem = cont.current
    const x = b < contagem ? tr.ini + b - contagem : tr.ini + (b - contagem)
    if (x < ultX.current - 1) aoVoltar.current()
    ultX.current = x
    pos.current = x
    setConta(x < tr.ini ? Math.ceil(tr.ini - x) : 0)
    setK(acordeEm(ev, Math.max(x, tr.ini)))
    const a = new Map<number, Acesa>()
    for (const t of lista) if (t.b <= x && x < t.b + t.d - 0.03 && t.b >= tr.ini && t.b < tr.fim && !mudo.current[t.mao]) a.set(t.n, { mao: t.mao, dedo: t.dedo })
    setAcesas(v => { const s = (mp: Map<number, Acesa>) => [...mp].map(([n, q]) => n + q.mao).join(); return s(v) === s(a) ? v : a })
  }, [tr.ini, tr.fim, ev, lista])

  useEffect(() => {
    if (!tocando) return
    let raf = 0
    const passo = () => { const f = batidas.current; if (f) quadro(f()); raf = requestAnimationFrame(passo) }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [tocando, quadro])

  // parado: mostra o começo do trecho (o primeiro acorde aceso, para preparar a mão)
  useEffect(() => {
    if (tocando) return
    pos.current = tr.ini
    setConta(0)
    setK(acordeEm(ev, tr.ini))
    const a = new Map<number, Acesa>()
    for (const t of lista) if (t.b === tr.ini || (t.b < tr.ini && tr.ini < t.b + t.d)) a.set(t.n, { mao: t.mao, dedo: t.dedo })
    setAcesas(a)
  }, [tocando, tr.ini, ev, lista])

  const comecar = useCallback(async () => {
    if (!avisado.current) { avisado.current = true; void tocou(m.id) }
    cont.current = p.contagem ? m.compasso : 0; ultX.current = -Infinity; amostras.current = []
    batidas.current = await som.tocar({ toques: lista, ini: tr.ini, fim: tr.fim, bpm, contagem: p.contagem ? m.compasso : 0, porCompasso: m.compasso, metronomo: metro, mudo })
    setTocando(true)
  }, [lista, tr.ini, tr.fim, bpm, p.contagem, m.compasso, m.id])
  const pausar = useCallback(() => { aoParar.current(); void som.parar(); batidas.current = null; setTocando(false) }, [])

  // mudou o que toca ou o trecho: recomeça do início do trecho
  const antes = useRef('')
  useEffect(() => {
    const agora = chave + tr.id + p.contagem
    if (tocando && antes.current && antes.current !== agora) { if (comOrig.current) pausar(); else void comecar() }
    antes.current = agora
  }, [chave, tr.id, p.contagem]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tocando && !comOrig.current) void som.mudarAndamento(bpm) }, [bpm]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { void som.parar() }, [])
  // espaço: bate o tempo, avança a aula ou toca/para (a função muda a cada render; o ouvinte chama a mais nova)
  const espaco = useRef<() => void>(() => {})
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat && !(e.target as HTMLElement).closest('input, textarea, select, button')) { e.preventDefault(); espaco.current() } }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [])


  // ---------- T2: marcar as trocas no ritmo ----------
  const marcarTempo = async () => {
    pausar(); setAjustes(false)
    tapas.current = []; setBatidos(0)
    batidas.current = await som.tocar({ toques: [], ini: 0, fim: 4096, bpm, contagem: m.compasso, porCompasso: m.compasso, metronomo: { current: true }, mudo })
    setGravando('tempo'); mudar({ vista: 'cifra' })
  }
  const bater = () => {
    const f = batidas.current
    if (!f) return
    const b = f() - m.compasso
    if (b < -0.75) return
    tapas.current.push(Math.max(0, b))
    setBatidos(tapas.current.length); setK(tapas.current.length - 1)
    if (tapas.current.length >= cifra.acordes.length) terminarTempo()
  }
  const terminarTempo = () => {
    void som.parar(); batidas.current = null; setGravando(null)
    if (tapas.current.length >= 2) setDurLocal(duracoesDoToque(tapas.current, dur))
  }
  useEffect(() => {
    if (gravando !== 'tempo') return
    let raf = 0
    const passo = () => { const f = batidas.current; if (f) { const b = f(); setConta(b < m.compasso ? Math.ceil(m.compasso - b) : 0) } raf = requestAnimationFrame(passo) }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [gravando, m.compasso])

  // ---------- T2: gravar a melodia tocando o teclado da tela ----------
  const gravarMelodia = async () => {
    pausar(); setAjustes(false)
    apertos.current = []; abertos.current.clear()
    const guia = calcToques(ev, [], { ...opcoes, modo: 'acordes', nivel: 2, arpejo: false }).filter(t => t.mao === 'e')
    const contagem = m.compasso
    cont.current = contagem; ultX.current = -Infinity
    batidas.current = await som.tocar({ toques: guia, ini: tr.ini, fim: tr.fim, bpm, contagem, porCompasso: m.compasso, metronomo: { current: true }, mudo: { current: { d: false, e: false } } })
    setGravando('melodia'); setTocando(true); mudar({ vista: 'rolo' })
    fimGrav.current = setTimeout(terminarMelodia, ((contagem + tr.fim - tr.ini) * 60 / bpm) * 1000 + 150)
  }
  const cantarMelodia = async () => {
    pausar(); setAjustes(false)
    vozGrav.current = []
    const guia = calcToques(ev, [], { ...opcoes, modo: 'acordes', nivel: 2, arpejo: false })
    cont.current = m.compasso; ultX.current = -Infinity
    batidas.current = await som.tocar({ toques: guia, ini: tr.ini, fim: tr.fim, bpm, contagem: m.compasso, porCompasso: m.compasso, metronomo: { current: true }, mudo: { current: { d: false, e: false } } })
    setGravando('voz'); setTocando(true); mudar({ vista: 'rolo' })
    fimGrav.current = setTimeout(() => terminarVozRef.current(), ((m.compasso + tr.fim - tr.ini) * 60 / bpm) * 1000 + 150)
  }
  const terminarVoz = () => {
    if (fimGrav.current) clearTimeout(fimGrav.current)
    void som.parar(); batidas.current = null; setTocando(false); setGravando(null)
    const nova = melodiaDaVoz(vozGrav.current, tr.ini, tr.fim, (p.latencia / 1000) * bpm / 60)
    vozGrav.current = []
    if (nova.length) { setMelLocal(trocarMelodia(mel, nova, tr.ini, tr.fim)); mudar({ modo: 'melodia', comAcordes: true }); setAviso('') }
    else setAviso('Não ouvi notas firmes. Cante mais perto do aparelho, de preferência com fones.')
  }
  const terminarVozRef = useRef(terminarVoz)
  terminarVozRef.current = terminarVoz
  // ---------- importar MIDI ----------
  // sequência do tutorial (só as notas, na ordem) e onde parou; fica no aparelho
  const [seq, setSeqEstado] = useState<{ notas: number[]; pos: number } | null>(null)
  useEffect(() => { try { const x = localStorage.getItem('teclado-seq:' + m.id); if (x) setSeqEstado(JSON.parse(x)) } catch {} }, [m.id])
  const setSeq = (v: { notas: number[]; pos: number } | null) => { setSeqEstado(v); try { if (v) localStorage.setItem('teclado-seq:' + m.id, JSON.stringify(v)); else localStorage.removeItem('teclado-seq:' + m.id) } catch {} }
  const toquesRitmo = useRef<{ b0: number; b1: number }[]>([])
  const ritmoAbertos = useRef(new Map<number, number>())
  const posAntes = useRef<number | null>(null)
  const gravarRitmo = async () => {
    if (!seq || seq.pos >= seq.notas.length) return
    pausar(); setAjustes(false)
    toquesRitmo.current = []; ritmoAbertos.current.clear(); posAntes.current = seq.pos
    const guia = calcToques(ev, [], { ...opcoes, modo: 'acordes', nivel: 2, arpejo: false })
    cont.current = m.compasso; ultX.current = -Infinity
    batidas.current = await som.tocar({ toques: guia, ini: tr.ini, fim: tr.fim, bpm, contagem: m.compasso, porCompasso: m.compasso, metronomo: { current: true }, mudo: { current: { d: false, e: false } } })
    setGravando('ritmo'); setTocando(true); mudar({ vista: 'rolo' })
    fimGrav.current = setTimeout(() => terminarRitmoRef.current(), ((m.compasso + tr.fim - tr.ini) * 60 / bpm) * 1000 + 150)
  }
  const terminarRitmo = () => {
    if (fimGrav.current) clearTimeout(fimGrav.current)
    for (const [, b0] of ritmoAbertos.current) toquesRitmo.current.push({ b0, b1: tr.fim })
    ritmoAbertos.current.clear()
    void som.parar(); batidas.current = null; setTocando(false); setGravando(null)
    if (!seq) return
    const r = notasNoRitmo(toquesRitmo.current.filter(t => t.b0 >= tr.ini && t.b0 < tr.fim), seq.notas, seq.pos)
    const nova = melodiaGravada(r.apertos, tr.ini, tr.fim)
    if (nova.length) { setMelLocal(trocarMelodia(mel, nova, tr.ini, tr.fim)); mudar({ modo: 'melodia', comAcordes: true }); setSeq({ ...seq, pos: r.pos }) }
  }
  const terminarRitmoRef = useRef(terminarRitmo)
  terminarRitmoRef.current = terminarRitmo
  const [midi, setMidi] = useState<{ faixas: FaixaMidi[]; escolha: number; deslocar: number; nome: string } | null>(null)
  const abrirMidi = async (f: File | undefined) => {
    if (!f) return
    const r = lerMidi(new Uint8Array(await f.arrayBuffer()))
    if (!r?.faixas.length) { setAviso('Não consegui ler este arquivo MIDI.'); setMidi(null); return }
    setMidi({ faixas: r.faixas, escolha: faixaDaMelodia(r.faixas), deslocar: 0, nome: f.name })
  }
  // ---------- ouvir a música no aparelho (Basic Pitch): prévia de 30 s ou a música tocando perto ----------
  const [ouvindo, setOuvindo] = useState('')
  const ouvirAudio = async (de: 'previa' | 'mic') => {
    setAviso('')
    try {
      let audio: Blob
      if (de === 'previa') {
        setOuvindo('Buscando a prévia de 30 segundos…')
        const r = await fetch(`/api/teclado/previa?titulo=${encodeURIComponent(m.titulo)}&artista=${encodeURIComponent(m.artista ?? '')}`)
        if (!r.ok) { setOuvindo(''); setAviso(await r.text()); return }
        audio = await r.blob()
      } else {
        audio = await gravarMic(45, resta => setOuvindo(`Ouvindo a música… ${resta}s. Dê o play na original perto do aparelho.`))
      }
      setOuvindo('Tirando as notas… 0%')
      let ouvidas: Awaited<ReturnType<typeof transcrever>>
      try { ouvidas = await transcrever(audio, x => setOuvindo(`Tirando as notas… ${Math.round(x * 100)}%`)) }
      catch (e) { setOuvindo(''); setAviso(`Não deu para tirar as notas neste aparelho: ${e instanceof Error ? e.message : String(e)}`); return }
      const nome = de === 'previa' ? 'prévia' : 'microfone'
      const faixas = [
        ...(ouvidas.lados ? [faixaDaTranscricao(vozDoCentro(ouvidas.meio, ouvidas.lados), m.bpm, `Voz (centro) · ${nome}`, [53, 84])] : []),
        faixaDaTranscricao(ouvidas.meio, m.bpm, `Nota mais forte · ${nome}`),
      ].filter(f => f.notas.length >= 4)
      setOuvindo('')
      if (!faixas.length) { setAviso(`Não saiu melodia clara deste áudio (ouvi ${ouvidas.meio.length} notas no centro${ouvidas.lados ? `, ${ouvidas.lados.length} nos lados` : ''}). Tente cantar para gravar.`); return }
      const mm = { faixas, escolha: 0, deslocar: 0, nome: de === 'previa' ? 'Prévia de 30 s' : 'Gravação do microfone' }
      setMidi(mm); porMidi(mm)
    } catch (e) { setOuvindo(''); setAviso(`Não deu para ouvir este áudio: ${e instanceof Error ? e.message : String(e)}`) }
  }
  const porMidi = (mm = midi) => { if (!mm) return; setMelLocal(melodiaDoMidi(mm.faixas[mm.escolha], mm.deslocar)); mudar({ modo: 'melodia', comAcordes: true }) }
  const agoraNaMusica = () => { const f = batidas.current; return f ? tr.ini + f() - m.compasso : null }
  const apertar = (n: number) => {
    if (gravando === 'ritmo') {
      const b = agoraNaMusica(), k = seq ? seq.pos + toquesRitmo.current.length + ritmoAbertos.current.size : 0
      void som.nota(seq?.notas[k] ?? n)
      if (b != null) ritmoAbertos.current.set(n, b)
      return
    }
    void som.nota(n)
    pr.sinal()
    if (passo != null && passos[passo]) { tocadas.current.push(n); if (passoFeito(passos[passo], tocadas.current)) avancar() }
    if (gravando !== 'melodia') return
    const b = agoraNaMusica()
    if (b != null) abertos.current.set(n, b)
  }
  const soltar = (n: number) => {
    if (gravando === 'ritmo') {
      const b0 = ritmoAbertos.current.get(n), b1 = agoraNaMusica()
      if (b0 != null && b1 != null) { ritmoAbertos.current.delete(n); toquesRitmo.current.push({ b0, b1 }) }
      return
    }
    const b0 = abertos.current.get(n), b1 = agoraNaMusica()
    if (b0 == null || b1 == null) return
    abertos.current.delete(n)
    apertos.current.push({ b0, b1, n })
  }
  const terminarMelodia = () => {
    if (fimGrav.current) clearTimeout(fimGrav.current)
    for (const [n, b0] of abertos.current) apertos.current.push({ b0, b1: tr.fim, n })
    abertos.current.clear()
    void som.parar(); batidas.current = null; setTocando(false); setGravando(null)
    const nova = melodiaGravada(apertos.current, tr.ini, tr.fim)
    if (nova.length) { setMelLocal(trocarMelodia(mel, nova, tr.ini, tr.fim)); mudar({ modo: 'melodia', comAcordes: true }) }
  }
  const apagarMelodiaTrecho = () => { if (confirm(`Apagar a melodia de “${tr.nome}”?`)) setMelLocal(trocarMelodia(mel, [], tr.ini, tr.fim)) }

  const salvarPendentes = () => iniciarSalvar(async () => {
    const r1: { erro?: string } = durLocal ? await salvarDuracoes(m.id, durLocal) : {}
    const r2: { erro?: string } = melLocal ? await salvarMelodia(m.id, melLocal) : {}
    const erro = r1.erro ?? r2.erro
    if (erro) { setMsgSalvo(erro); return }
    setMsgSalvo(''); router.refresh(); setDurLocal(null); setMelLocal(null); posAntes.current = null
  })
  const moverRef = useRef(dur)
  moverRef.current = dur
  const aoMover = useCallback((kk: number, b: number) => setDurLocal(moverTroca(moverRef.current, kk, b)), [])


  // ---------- T3: esperar e confirmar ----------
  const passos = useMemo(() => passosDaAula(lista, tr.ini, tr.fim), [lista, tr.ini, tr.fim])
  useEffect(() => {
    if (passo == null) return
    const ps = passos[Math.min(passo, passos.length - 1)]
    if (!ps) return
    pos.current = ps.b
    setK(acordeEm(ev, ps.b))
    setAcesas(new Map(ps.notas.map(t => [t.n, { mao: t.mao, dedo: t.dedo }] as const)))
  }, [passo, passos, ev])
  const comecarAula = () => { pausar(); tocadas.current = []; setVoltaAula(1); setPasso(0) }
  const sairAula = () => { setPasso(null); tocadas.current = [] }
  const avancar = useCallback((delta = 1) => {
    tocadas.current = []
    pr.sinal()
    setPasso(i => {
      if (i == null) return i
      const n = i + delta
      if (n >= passos.length) { setVoltaAula(v => v + 1); return 0 }
      return Math.max(0, n)
    })
  }, [passos.length, pr.sinal])
  useEffect(() => { if (passo != null && passo >= passos.length) setPasso(0) }, [passos.length, passo])

  // ---------- T3: volta limpa (e subir aos poucos) ----------
  const voltaLimpa = () => {
    pr.sinal()
    const tempo = p.tempo
    if (p.subir) mudar({ tempo: subir(tempo) })
    setAvisoVolta(p.subir && tempo < 1 ? `Volta limpa a ${Math.round(tempo * 100)}%. Agora ${Math.round(subir(tempo) * 100)}%.` : `Volta limpa a ${Math.round(tempo * 100)}%.`)
    setProgresso(v => ({ ...v, [tr.nome]: { melhor: Math.max(v[tr.nome]?.melhor ?? 0, tempo), voltas: (v[tr.nome]?.voltas ?? 0) + 1, em: '' } }))
    void registrarVolta(m.id, tr.nome, tempo).then(r => { if (r.erro) setAvisoVolta(r.erro); else if (r.progresso) setProgresso(r.progresso) })
  }

  // ---------- T7: microfone (aula pelo teclado de verdade, cantar a melodia) ----------
  const micLig = (p.micAula && passo != null) || (p.cantar && tocando && modo === 'melodia') || gravando === 'voz'
  const mic = useMic(micLig, (b, taxa) => {
    if (gravando === 'voz') {
      const r = rms(b) > 0.01 ? yin(b, taxa) : null, agora = agoraNaMusica()
      if (!r || r.clareza < 0.85 || agora == null) { setCantada(null); return }
      const mm = midiDe(r.freq)
      vozGrav.current.push({ b: agora, n: mm.n }); setCantada(mm)
      return
    }
    if (passo != null && p.micAula) {
      const ps = passos[passo]
      if (!ps || Date.now() < silencio.current) return
      const pcs = classesNoQuadro(b, taxa, 0.015)
      if (!pcs.length) { acerto.current = 0; return }
      pr.sinal()
      const ok = ps.notas.length === 1 ? pcs[0] === ps.notas[0].n % 12 : ps.notas.every(t => pcs.includes(t.n % 12))
      acerto.current = ok ? acerto.current + 1 : 0
      if (acerto.current >= 2) { acerto.current = 0; silencio.current = Date.now() + 400; avancar() }
      return
    }
    if (p.cantar && tocando) {
      const r = rms(b) > 0.01 ? yin(b, taxa) : null
      if (!r || r.clareza < 0.85) { setCantada(null); return }
      const mm = midiDe(r.freq)
      amostras.current.push({ b: pos.current, n: mm.n })
      setCantada(mm)
    }
  }, 4096)
  const avaliarVoz = () => {
    if (!p.cantar || amostras.current.length < 5) { amostras.current = []; return }
    const alvos = lista.filter(t => t.mao === 'd' && t.b >= tr.ini && t.b < tr.fim)
    const r = notasCantadas(alvos, amostras.current, (p.latencia / 1000) * bpm / 60)
    amostras.current = []
    if (r.total) setAvisoVolta(`Voz: ${r.certas} de ${r.total} notas da melodia${r.certas === r.total ? '. Perfeito.' : '.'}`)
  }
  const voz0 = useMemo(() => voz && temMelodia ? tomFacil(m.melodia.map(n => n.n), voz) : null, [voz, temMelodia, m.melodia])

  // ---------- T8: tocar com a original (Spotify, no PC) ----------
  const iniOriginal = () => m.originalIni + tr.ini * 60 / m.bpm
  const comecarOriginal = async () => {
    if (!m.original) return
    if (!(sp?.conectado && sp.pc)) {
      window.open(linkNoPonto({ fonte: 'spotify', externo: m.original, tempo: Math.floor(iniOriginal()) }), '_blank', 'noopener')
      setAvisoVolta(sp?.conectado ? 'No celular a original abre no app do Spotify, sem sincronia: toque junto de ouvido.' : 'Para tocar junto aqui, conecte o Spotify em Música (no PC). Abrindo no app.')
      return
    }
    pausar(); setAvisoVolta('Carregando a original…')
    if (!await sp.tocar('spotify:track:' + m.original)) { setAvisoVolta('O Spotify não tocou. Confira em Música.'); return }
    await espera(900); await sp.ir(iniOriginal() * 1000); await espera(300)
    comOrig.current = true; setComOriginal(true); setAvisoVolta('')
    cont.current = 0; ultX.current = -Infinity; amostras.current = []
    batidas.current = await som.tocar({ toques: lista, ini: tr.ini, fim: tr.fim, bpm: m.bpm, contagem: 0, porCompasso: m.compasso, metronomo: { current: false }, mudo: { current: { d: true, e: true } } })
    setTocando(true)
  }
  aoVoltar.current = () => { avaliarVoz(); if (comOrig.current && sp) void sp.ir(iniOriginal() * 1000) }
  aoParar.current = () => {
    avaliarVoz(); setCantada(null)
    if (comOrig.current) { comOrig.current = false; setComOriginal(false); if (sp?.tocando && !sp.tocando.pausado) void sp.alternar() }
  }
  const pedirIA = () => {
    if (cifra.acordes.length && !confirm('Trocar a cifra atual pelo rascunho da IA?')) return
    setIaMsg('Perguntando à IA…')
    iniciarIA(async () => {
      const r = await rascunhoIA(m.id)
      if (r.erro) { setIaMsg(r.erro); return }
      setIaMsg(`${r.acordes} acordes no rascunho. Confira com a original.`); setConferido(false); setDurLocal(null); router.refresh()
    })
  }

  espaco.current = () => { if (gravando === 'tempo') bater(); else if (gravando) return; else if (passo != null) avancar(); else if (tocando) pausar(); else if (p.aula === 'esperar') comecarAula(); else void comecar() }
  const partitura = useMemo(() => p.vista === 'partitura' ? abcDe({ toques: lista, acordes: nomes.map(x => ({ b: x.e.b, nome: x.nome })), ini: tr.ini, fim: tr.fim, porCompasso: m.compasso, bpm, tom: m.tom, transp: p.transp }) : '', [p.vista, lista, nomes, tr.ini, tr.fim, m.compasso, bpm, m.tom, p.transp])
  const trocarMudo = (h: 'd' | 'e') => { mudo.current = { ...mudo.current, [h]: !mudo.current[h] }; setMudoV(mudo.current) }

  return (
    <div className="tk tk-tocar">
      <header className="tk-topo">
        <Link className="tk-voltar" href="/teclado" aria-label="Voltar ao caderno"><ArrowLeft size={18} /></Link>
        <h1 className="titulo">{m.titulo}</h1>
        {pr.pronto && <span className={'tk-relogio' + (pr.segundos >= META * 60 ? ' ok' : '')} title="Prática de hoje: conta sozinho enquanto você toca"><i style={{ '--p': Math.min(1, pr.segundos / (META * 60)) } as React.CSSProperties} />{Math.floor(pr.segundos / 60)}:{String(Math.floor(pr.segundos % 60)).padStart(2, '0')}<small>de {META} min</small></span>}
        <button className={'botao secundario tk-aj-bt' + (ajustes ? ' on' : '')} aria-expanded={ajustes} onClick={() => setAjustes(!ajustes)}><SlidersHorizontal size={16} />Ajustes</button>
      </header>

      {!conferido && cifra.acordes.length > 0 && <div className="tk-gravando tk-ia" role="status"><Sparkles size={16} />
        <span>Acordes <b>não conferidos</b>.{semLetra ? ' Não achei a letra: são só acordes sugeridos.' : ' A letra é a oficial (LRCLIB); os acordes são sugestão da IA.'} Para a cifra de quem transcreveu: <a className="tk-link" href={buscaCifraClub(m.titulo, m.artista ?? '')} target="_blank" rel="noreferrer">procure no Cifra Club</a>, copie e cole em Editar.</span>
        <button className="botao secundario" onClick={() => { setConferido(true); void marcarConferido(m.id) }}><Check size={16} />Conferi</button></div>}
      <div className="tk-barra-modo">
        <div className="tk-modo" role="tablist" aria-label="O que toca">
          <button role="tab" aria-selected={modo === 'acordes'} className={modo === 'acordes' ? 'on' : ''} onClick={() => mudar({ modo: 'acordes' })}>Só acordes</button>
          <button role="tab" aria-selected={modo === 'melodia'} className={modo === 'melodia' ? 'on' : ''} disabled={!temMelodia} title={temMelodia ? undefined : 'Esta música ainda não tem melodia'} onClick={() => mudar({ modo: 'melodia' })}>Acordes + melodia</button>
        </div>
        <div className="tk-seg" role="tablist" aria-label="Vista">
          {(['cifra', 'rolo', 'partitura'] as const).map(v => <button key={v} role="tab" aria-selected={p.vista === v} className={p.vista === v ? 'on' : ''} onClick={() => mudar({ vista: v })}>{v === 'cifra' ? 'Cifra' : v === 'rolo' ? 'Rolo' : 'Partitura'}</button>)}
        </div>
      </div>

      <div className="tk-palco">
        <div className="tk-vista">
          {p.vista === 'cifra'
            ? <Cifra cifra={cifra} nomes={nomes.map(x => x.nome)} k={k} />
            : p.vista === 'partitura' ? <div className="tk-pt-vista">{total ? <Partitura abc={partitura} /> : null}</div>
            : <Rolo lo={lo} hi={hi} toques={lista} eventos={nomes} nomes={p.nomes} pos={pos} ini={tr.ini} fim={tr.fim} porCompasso={m.compasso} parado={!tocando && !gravando} aoMover={aoMover} />}
          {conta > 0 && <div className="tk-conta" aria-live="assertive">{conta}</div>}
          {passo != null && <button className="tk-avancar" onClick={() => avancar()} aria-label="Avançar para o próximo passo"><small>toque para avançar</small></button>}
          {gravando === 'tempo' && conta === 0 && <button className="tk-bater" onPointerDown={e => { e.preventDefault(); bater() }}>
            <b>Troca!</b><small>toque aqui (ou espaço) quando entrar cada acorde · {batidos} de {cifra.acordes.length}{cifra.acordes[batidos] ? ' · próximo: ' + nomes[batidos]?.nome : ''}</small></button>}
          {!cifra.acordes.length && <div className="tk-vazio"><b>Sem acordes ainda.</b> Abra “Ajustes” e cole a cifra, ou <button className="tk-chip" onClick={pedirIA} disabled={iaOcupado}><Sparkles size={13} /> peça um rascunho à IA</button>{iaMsg && <small>{iaMsg}</small>}</div>}
          {((p.cantar && tocando && modo === 'melodia') || gravando === 'voz') && <div className="tk-cantada" aria-live="polite">{mic.erro || (cantada ? <><b>{NOTA_VOZ[((cantada.n % 12) + 12) % 12]}</b><small>{cantada.cents > 0 ? '+' : ''}{cantada.cents}</small></> : <small>cante…</small>)}</div>}
        </div>
        <Teclas lo={lo} hi={hi} acesas={acesas} nomes={p.nomes} aoTocar={apertar} aoSoltar={soltar} />
      </div>

      {gravando && <div className="tk-gravando" role="status">
        <span className="tk-rec" />{gravando === 'tempo'
          ? <span>Marcando o tempo: comece no primeiro acorde, cante ou toque e bata em cada troca.</span>
          : gravando === 'voz' ? <span>Cante a melodia de “{tr.nome}” junto com os acordes. Com fones fica melhor.</span>
          : gravando === 'ritmo' ? <span>Bata qualquer tecla no ritmo do canto de “{tr.nome}”: cada toque põe a próxima nota do tutorial.</span>
          : <span>Gravando a melodia de “{tr.nome}”: toque as notas no teclado da tela no tempo do metrônomo.</span>}
        <button className="botao" onClick={gravando === 'tempo' ? terminarTempo : gravando === 'voz' ? terminarVoz : gravando === 'ritmo' ? terminarRitmo : terminarMelodia}><Check size={16} />Pronto</button>
      </div>}
      {!gravando && (durLocal || melLocal) && <div className="tk-gravando tk-pendente" role="status">
        <span>{durLocal && melLocal ? 'Tempo e melodia mudaram.' : durLocal ? 'O tempo dos acordes mudou.' : 'A melodia mudou.'} Ouça antes de salvar.</span>
        <button className="botao" onClick={salvarPendentes} disabled={salvando}><Check size={16} />Salvar</button>
        <button className="botao secundario" onClick={() => { setDurLocal(null); setMelLocal(null); if (seq && posAntes.current != null) setSeq({ ...seq, pos: posAntes.current }); posAntes.current = null }}><Undo2 size={16} />Desfazer</button>
        {msgSalvo && <span className="tk-erro">{msgSalvo}</span>}
      </div>}
      {passo != null ? <div className="tk-transporte tk-aula-barra">
        <button className="tk-ic" onClick={sairAula} aria-label="Sair da aula"><X size={18} /></button>
        <button className="tk-ic" onClick={() => avancar(-1)} aria-label="Passo anterior"><ArrowLeft size={18} /></button>
        <div className="tk-aula-info"><b>Passo {Math.min(passo, passos.length - 1) + 1} de {passos.length}</b><small>{tr.nome} · volta {voltaAula} · toque as teclas acesas e confirme</small></div>
        <button className="tk-ic" onClick={() => { silencio.current = Date.now() + 1500; void som.acorde((passos[passo]?.notas ?? []).map(t => t.n)) }} aria-label="Ouvir este passo"><Volume2 size={18} /></button>
        <button className="tk-play" onClick={() => avancar()} aria-label="Próximo passo"><ArrowRight size={24} /></button>
      </div> : <div className="tk-transporte">
        <button className="tk-play" onClick={() => tocando ? pausar() : p.aula === 'esperar' ? comecarAula() : void comecar()} disabled={!total || !!gravando} aria-label={tocando ? 'Parar' : 'Tocar'}>{tocando ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}</button>
        <label className="tk-andamento"><span className="tk-rot">Andamento</span>
          <input type="range" min={40} max={100} step={5} value={Math.round(p.tempo * 100)} onChange={e => mudar({ tempo: Number(e.target.value) / 100 })} />
          <b>{Math.round(p.tempo * 100)}%</b><small>{Math.round(bpm)} bpm</small></label>
        <div className="tk-trechos" role="group" aria-label="Trecho em laço">
          {trechos.map(t => <button key={t.id} className={'tk-chip' + (t.id === tr.id ? ' on' : '')} onClick={() => mudar({ trecho: t.id })}>{t.nome}</button>)}
        </div>
        {m.original && <button className={'tk-chip tk-orig' + (comOriginal ? ' on' : '')} onClick={() => comOriginal ? pausar() : void comecarOriginal()} disabled={!!gravando || !total}><Disc3 size={13} /> Com a original</button>}
        {tocando && !gravando && !comOriginal && <button className="botao tk-volta" onClick={voltaLimpa}><Check size={16} />Volta limpa{p.subir && p.tempo < 1 ? ' · +5%' : ''}</button>}
        {avisoVolta && <span className="tk-dica tk-aviso-volta">{avisoVolta}</span>}
      </div>}

      {ajustes && <div className="tk-ajustes">
        <section><h3>Mãos</h3>
          {modo === 'acordes' ? <div className="tk-niveis">
            {([[1, 'Nível 1', 'acorde na direita'], [2, 'Nível 2', 'baixo na esquerda + acorde'], [3, 'Nível 3', 'acorde no ritmo']] as const).map(([n, t, d]) =>
              <button key={n} className={p.nivel === n && !p.arpejo ? 'on' : ''} onClick={() => mudar({ nivel: n, arpejo: false })}><b>{t}</b><small>{d}</small></button>)}
            <button className={p.arpejo ? 'on' : ''} onClick={() => mudar({ arpejo: true })}><b>Arpejo</b><small>baixo + notas uma a uma</small></button>
          </div> : <div className="tk-niveis">
            <button className={!p.comAcordes ? 'on' : ''} onClick={() => mudar({ comAcordes: false })}><b>Só a melodia</b><small>mão direita</small></button>
            <button className={p.comAcordes ? 'on' : ''} onClick={() => mudar({ comAcordes: true })}><b>Melodia + acordes</b><small>direita e esquerda</small></button>
          </div>}
          <div className="tk-lin">{(['e', 'd'] as const).map(h => <button key={h} className={'tk-chip' + (mudoV[h] ? ' on' : '')} onClick={() => trocarMudo(h)}>{mudoV[h] ? 'Sem' : 'Com'} a {h === 'e' ? 'esquerda' : 'direita'}</button>)}</div>
          <p className="tk-dica">Desligue a mão que você está tocando: o Nucleus toca só a outra.</p>
        </section>
        <section><h3>Tom e versão</h3>
          <div className="tk-lin"><button className="tk-ic" onClick={() => mudar({ transp: Math.max(-11, p.transp - 1) })} aria-label="Meio tom abaixo"><Minus size={16} /></button>
            <b className="tk-tom">{m.tom ? transporTom(m.tom, p.transp) : p.transp ? (p.transp > 0 ? '+' : '') + p.transp : 'Original'}</b>
            <button className="tk-ic" onClick={() => mudar({ transp: Math.min(11, p.transp + 1) })} aria-label="Meio tom acima"><Plus size={16} /></button>
            {p.transp !== 0 && <button className="tk-chip" onClick={() => mudar({ transp: 0 })}>Voltar ao tom</button>}</div>
          {voz0 ? <button className="tk-chip tk-voz" onClick={() => mudar({ transp: voz0.transp })}>Tom fácil para sua voz: {m.tom ? transporTom(m.tom, voz0.transp) : (voz0.transp > 0 ? '+' : '') + voz0.transp}{voz0.fora ? ` · ${voz0.fora} notas ainda fora` : ''}</button>
            : temMelodia && !voz && <Link className="tk-link" href="/teclado/exercicios">Meça sua extensão (Exercícios → Voz) para o tom fácil de cantar →</Link>}
          <div className="tk-seg" style={{ marginTop: 10 }}>{([[false, 'Original'], [true, 'Fácil']] as const).map(([v, n]) => <button key={n} className={p.facil === v ? 'on' : ''} onClick={() => mudar({ facil: v })}>{n}</button>)}</div>
          <p className="tk-dica">{p.facil ? 'Só tríades, sem baixo trocado: C7M vira C, G7sus4 vira G.' : 'Como está na cifra.'}</p>
        </section>
        <section><h3>Tocar</h3>
          <label className="tk-chk"><input type="checkbox" checked={p.contagem} onChange={e => mudar({ contagem: e.target.checked })} /> Contagem de um compasso</label>
          <label className="tk-chk"><input type="checkbox" checked={p.metronomo} onChange={e => mudar({ metronomo: e.target.checked })} /> Metrônomo</label>
          <label className="tk-chk"><input type="checkbox" checked={p.nomes} onChange={e => mudar({ nomes: e.target.checked })} /> Nome das notas (Dó, Ré, Mi)</label>
          <label className="tk-chk"><input type="checkbox" checked={p.todas} onChange={e => mudar({ todas: e.target.checked })} /> Ver as 61 teclas</label>
          <p className="tk-dica">Espaço toca e para.</p>
        </section>
        <section><h3>Aula</h3>
          <div className="tk-seg">{([['seguir', 'Seguir o andamento'], ['esperar', 'Esperar e confirmar']] as const).map(([v, n]) => <button key={v} className={p.aula === v ? 'on' : ''} onClick={() => mudar({ aula: v })}>{n}</button>)}</div>
          <p className="tk-dica">{p.aula === 'seguir' ? 'O Nucleus toca no andamento e você acompanha. Ao terminar uma volta sem erro, toque em “Volta limpa”.' : 'Ele acende o próximo acorde ou nota e espera. Toque na tela (ou espaço) para avançar, ou toque as teclas certas na tela.'}</p>
          <label className="tk-chk"><input type="checkbox" checked={p.subir} onChange={e => mudar({ subir: e.target.checked })} /> Subir aos poucos (+5% a cada volta limpa)</label>
          <div className="tk-progresso">{trechos.filter(t => t.id !== 'tudo' || trechos.length === 1).map(t => { const g = progresso[t.nome]; return (
            <div key={t.id}><span>{t.nome}</span><span className="tk-estrelas" aria-label={`${estrelasDe(g?.melhor)} de 5`}>{[1, 2, 3, 4, 5].map(i => <i key={i} className={i <= estrelasDe(g?.melhor) ? 'on' : ''} />)}</span>
              <small>{g ? `${Math.round(g.melhor * 100)}% · ${g.voltas} ${g.voltas === 1 ? 'volta' : 'voltas'}` : 'sem voltas'}</small></div>) })}</div>
        </section>
        <section><h3>Tempo e melodia</h3>
          <button className="botao secundario" onClick={() => void marcarTempo()} disabled={!cifra.acordes.length}>Marcar as trocas no ritmo</button>
          <p className="tk-dica">Com o metrônomo, bata (espaço ou na tela) a cada troca de acorde, do começo da música. No Rolo, parado, arraste a linha tracejada de um acorde para acertar a troca.</p>
          {seq && <div className="tk-midi" id="tk-seq">
            <b>Sequência do tutorial · {seq.pos}/{seq.notas.length} notas</b>
            <p className="tk-seq">{seq.notas.slice(seq.pos, seq.pos + 10).map((n, i) => <span key={i} className={i === 0 ? 'on' : ''}>{NOTA_VOZ[n % 12]}</span>)}{seq.pos >= seq.notas.length && <span>acabou</span>}</p>
            <div className="tk-lin"><span className="tk-rot">Começar da nota</span>
              {[-5, -1, 1, 5].map(d => <button key={d} className="tk-chip" onClick={() => setSeq({ ...seq, pos: Math.max(0, Math.min(seq.notas.length, seq.pos + d)) })}>{d > 0 ? '+' : ''}{d}</button>)}
              <button className="tk-chip" onClick={() => setSeq({ ...seq, pos: 0 })}>Início</button></div>
            <div className="tk-lin"><button className="botao" onClick={() => void gravarRitmo()} disabled={!total || seq.pos >= seq.notas.length}>Bater o ritmo em “{tr.nome}”</button>
              <button className="tk-chip" onClick={() => { if (confirm('Apagar a sequência do tutorial?')) setSeq(null) }}>Apagar</button></div>
            <p className="tk-dica">Toca os acordes e o metrônomo de “{tr.nome}”. Bata qualquer tecla no ritmo do canto; cada toque põe a próxima nota (destacada). Quem ensina às vezes repete trechos: pule com os botões. Entra pendente para ouvir e salvar.</p>
          </div>}
          <button className="botao secundario" onClick={() => void gravarMelodia()} disabled={!total}>Gravar a melodia em “{tr.nome}”</button>
          <p className="tk-dica">Toca o baixo e o metrônomo; você toca a melodia no teclado da tela. Grava por cima só deste trecho.</p>
          <button className="botao secundario" onClick={() => void cantarMelodia()} disabled={!total}>Cantar a melodia de “{tr.nome}”</button>
          <p className="tk-dica">Você canta junto com os acordes e o microfone vira notas (na oitava do teclado). Depois, ajuste no Rolo e ouça antes de salvar. O atraso do microfone fica em “Microfone”.</p>
          <div className="tk-lin">
            <button className="botao secundario" onClick={() => void ouvirAudio('previa')} disabled={!!ouvindo}>Tirar da prévia (30 s)</button>
            <button className="botao secundario" onClick={() => void ouvirAudio('mic')} disabled={!!ouvindo}>Ouvir a música tocando</button>
          </div>
          {aviso && !ouvindo && <p className="tk-erro" role="alert">{aviso}</p>}
          {ouvindo ? <p className="tk-dica tk-ouvindo">{ouvindo}</p> : <p className="tk-dica">O aparelho ouve o áudio e tira as notas (Basic Pitch). Pega a melodia misturada com os instrumentos: é um rascunho. A prévia costuma ser o refrão; acerte o começo com os botões.</p>}
          <label className="botao secundario tk-arquivo">Importar MIDI<input type="file" accept=".mid,.midi,audio/midi" onChange={e => { void abrirMidi(e.target.files?.[0]); e.target.value = '' }} /></label>
          <p className="tk-dica">Arquivo .mid com a melodia (no MuseScore.com muitas músicas têm, baixe como MIDI).</p>
          {midi && <div className="tk-midi">
            <b>{midi.nome}</b>
            <select value={midi.escolha} onChange={e => setMidi({ ...midi, escolha: Number(e.target.value) })} aria-label="Faixa da melodia">
              {midi.faixas.map((f, i) => <option key={i} value={i}>{f.nome} · {f.notas.length} notas</option>)}</select>
            <div className="tk-lin"><span className="tk-rot">Começa na batida</span>
              {[-4, -1, 1, 4].map(d => <button key={d} className="tk-chip" onClick={() => { const n = { ...midi, deslocar: midi.deslocar + d }; setMidi(n); porMidi(n) }}>{d > 0 ? '+' : ''}{d}</button>)}
              <b className="tk-tom">{midi.deslocar}</b></div>
            <div className="tk-lin"><button className="botao" onClick={() => porMidi()}>Pôr na música</button><button className="tk-chip" onClick={() => setMidi(null)}>Fechar</button></div>
            <p className="tk-dica">Substitui a melodia inteira, pendente: ouça e acerte o começo com os botões (o MIDI costuma ter introdução).</p>
          </div>}
          {mel.some(n => n.b >= tr.ini && n.b < tr.fim) && <button className="tk-chip" onClick={apagarMelodiaTrecho}>Apagar a melodia deste trecho</button>}
        </section>
        <section><h3>Microfone</h3>
          <label className="tk-chk"><input type="checkbox" checked={p.micAula} onChange={e => mudar(e.target.checked ? { micAula: true, aula: 'esperar' } : { micAula: false })} /> Aula pelo microfone: avança quando ouvir as teclas certas no seu teclado</label>
          <label className="tk-chk"><input type="checkbox" checked={p.cantar} disabled={!temMelodia} onChange={e => { mudar({ cantar: e.target.checked }); if (e.target.checked && !mudo.current.d) trocarMudo('d') }} /> Cantar a melodia: no fim de cada volta, conta as notas certas</label>
          <label className="tk-andamento"><span className="tk-rot">Atraso</span><input type="range" min={0} max={400} step={10} value={p.latencia} onChange={e => mudar({ latencia: Number(e.target.value) })} /><b>{p.latencia} ms</b></label>
          <p className="tk-dica">Use fones se puder: o som do Nucleus no alto-falante confunde o microfone. Se acertar tudo um pouco depois, aumente o atraso. O áudio não sai do aparelho.</p>
          {mic.erro && <p className="tk-erro">{mic.erro}</p>}
        </section>
        <Videos m={m} aoSequencia={x => { setSeq({ notas: x, pos: 0 }); setTimeout(() => document.getElementById('tk-seq')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }), 60) }} />
        <Original m={m} sp={sp} aoIA={pedirIA} iaMsg={iaMsg} iaOcupado={iaOcupado} />
        <Gravacoes musica={m.id} titulo={m.titulo} inicial={m.gravacoes} />
        <Nivel id={m.id} estado={m.estado} />
        <Editar m={m} />
      </div>}
    </div>
  )
}

function Cifra({ cifra, nomes, k }: { cifra: ReturnType<typeof lerCifra>; nomes: string[]; k: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current?.querySelector('.tk-cf-a.agora')
    if (el) el.closest('.tk-cf-l')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [k])
  return (
    <div className="tk-cifra" ref={ref}>
      {cifra.linhas.map((l, i) => l.tipo === 'secao'
        ? <div key={i} className="tk-cf-sec">{l.nome}</div>
        : <div key={i} className="tk-cf-l">{l.segs.map((s, j) => (
          <span key={j} className={'tk-cf-s' + (s.k != null && s.k === k ? ' agora' : '') + (s.k != null && s.k < k ? ' passou' : '')}>
            {s.k != null && <i className={'tk-cf-a' + (s.k === k ? ' agora' : '')}>{nomes[s.k]}</i>}
            <span>{s.texto || '\u00a0'}</span>
          </span>))}</div>)}
    </div>
  )
}

function Nivel({ id, estado }: { id: string; estado: number }) {
  const [e, setE] = useState(estado)
  const [, iniciar] = useTransition()
  return (
    <section><h3>Como você está nela</h3>
      <div className="tk-estados">{ESTADOS.map((n, i) => (
        <button key={n} className={i === e ? 'on' : ''} style={{ '--ec': COR_ESTADO[i] } as React.CSSProperties} onClick={() => { setE(i); iniciar(async () => { await mudarEstado(id, i) }) }}>{n}</button>
      ))}</div>
    </section>
  )
}

function Editar({ m }: { m: MusicaTeclado }) {
  const router = useRouter()
  const [d, setD] = useState({ titulo: m.titulo, artista: m.artista ?? '', tom: m.tom ?? '', bpm: String(m.bpm), compasso: m.compasso, letra: m.letra })
  const [dur, setDur] = useState(m.duracoes.join(' '))
  const [msg, setMsg] = useState('')
  const [ocupado, iniciar] = useTransition()
  const n = lerCifra(d.letra).acordes.length
  const lidas = lerDuracoes(dur)
  const salvar = () => iniciar(async () => {
    const r = await salvarMusica(m.id, { ...d, bpm: Number(d.bpm.replace(',', '.')), duracoes: lidas })
    setMsg(r.erro ?? 'Salvo.')
    if (!r.erro) router.refresh()
  })
  const apagar = () => { if (confirm(`Apagar “${m.titulo}”?`)) iniciar(async () => { const r = await apagarMusica(m.id); if (r.erro) setMsg(r.erro); else router.push('/teclado') }) }
  return (
    <section className="tk-editar"><h3>Editar</h3>
      <div className="tk-form-lin">
        <label>Título<input value={d.titulo} onChange={e => setD({ ...d, titulo: e.target.value })} maxLength={120} /></label>
        <label>Artista<input value={d.artista} onChange={e => setD({ ...d, artista: e.target.value })} maxLength={120} /></label>
      </div>
      <div className="tk-form-lin">
        <label>Tom<input value={d.tom} onChange={e => setD({ ...d, tom: e.target.value })} maxLength={4} /></label>
        <label>BPM<input value={d.bpm} onChange={e => setD({ ...d, bpm: e.target.value })} inputMode="decimal" /></label>
        <label>Compasso<select value={d.compasso} onChange={e => setD({ ...d, compasso: Number(e.target.value) })}>{[2, 3, 4, 6].map(c => <option key={c} value={c}>{c} tempos</option>)}</select></label>
      </div>
      <label>Cifra (ChordPro: “# Seção” numa linha e [Acorde] antes da sílaba)<textarea value={d.letra} onChange={e => setD({ ...d, letra: e.target.value })} rows={8} /></label>
      <label>Batidas de cada acorde, na ordem ({lidas.length} de {n})<input value={dur} onChange={e => setDur(e.target.value)} placeholder={Array(Math.min(n, 8)).fill(d.compasso).join(' ')} /></label>
      <p className="tk-dica">Um compasso = {d.compasso}. Faltando, o acorde dura um compasso. Mais fácil: “Marcar as trocas no ritmo”.</p>
      <div className="tk-form-lin"><button className="botao" onClick={salvar} disabled={ocupado}>Salvar</button><button className="botao secundario" onClick={apagar} disabled={ocupado}>Apagar música</button>{msg && <span className="tk-dica">{msg}</span>}</div>
    </section>
  )
}

const NOTA_VOZ = ['Dó', 'Dó♯', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si']
const espera = (ms: number) => new Promise(r => setTimeout(r, ms))

/** T8: a faixa do Spotify, onde entra o primeiro acorde, e o rascunho de acordes pela IA. */
function Original({ m, sp, aoIA, iaMsg, iaOcupado }: { m: MusicaTeclado; sp: Som | null; aoIA: () => void; iaMsg: string; iaOcupado: boolean }) {
  const router = useRouter()
  const [link, setLink] = useState(m.original ? `https://open.spotify.com/track/${m.original}` : '')
  const [ini, setIni] = useState(m.originalIni)
  const [msg, setMsg] = useState('')
  const [ocupado, iniciar] = useTransition()
  const salvar = () => iniciar(async () => { const r = await salvarOriginal(m.id, link, ini); setMsg(r.erro ?? 'Salvo.'); if (!r.erro) router.refresh() })
  const tocandoEsta = sp?.tocando && m.original && sp.tocando.uri === 'spotify:track:' + m.original
  return (
    <section><h3>Original e IA</h3>
      <label className="tk-campo">Faixa no Spotify<input value={link} onChange={e => setLink(e.target.value)} placeholder="https://open.spotify.com/track/…" inputMode="url" /></label>
      <div className="tk-lin">
        <span className="tk-rot">Primeiro acorde em</span>
        <button className="tk-ic" onClick={() => setIni(v => Math.max(0, Math.round((v - 0.1) * 10) / 10))} aria-label="Um décimo antes"><Minus size={14} /></button>
        <b className="tk-tom">{ini.toFixed(1)} s</b>
        <button className="tk-ic" onClick={() => setIni(v => Math.round((v + 0.1) * 10) / 10)} aria-label="Um décimo depois"><Plus size={14} /></button>
        {tocandoEsta && <button className="tk-chip" onClick={() => setIni(Math.round(posAgora(sp!.tocando) / 100) / 10)}>Marcar agora</button>}
      </div>
      <button className="botao secundario" onClick={salvar} disabled={ocupado}>Salvar a original</button>
      {msg && <span className="tk-dica"> {msg}</span>}
      <p className="tk-dica">“Com a original” toca a faixa no PC (Spotify conectado em Música) e acende as teclas no BPM da música, em silêncio. O BPM precisa ser o da gravação; se escorregar, ajuste o primeiro acorde. No celular, abre o app.</p>
      <button className="botao secundario" onClick={aoIA} disabled={iaOcupado}><Sparkles size={15} />Rascunho de acordes pela IA</button>
      {iaMsg && <span className="tk-dica"> {iaMsg}</span>}
      <p className="tk-dica">Vai ao Gemini só o título, o artista e o tom. Volta só a cifra (sem letra), marcada “não conferida” até você ouvir e confirmar.</p>
    </section>
  )
}
