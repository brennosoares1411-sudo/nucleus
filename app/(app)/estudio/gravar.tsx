'use client'
// Estúdio · gravar. Um toque abre e já grava; outro para e guarda. A gravação vai primeiro para o aparelho (IndexedDB) e sobe
// para o Drive pela fila; sem internet, espera. Fora de uma música, a gravação já nasce como música nova.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Mic, Square, X } from 'lucide-react'
import { useItens } from '../itens'
import { escolherFormato, MAX_SEGUNDOS, picos as calcularPicos, tituloPadrao } from '@/lib/estudio-audio'
import type { Analise } from '@/lib/fila-audio'
import { Painel, tempo, useMontado } from '../base-musica'
import { juntarMusicas, mudarMusica } from './acoes'
import { analisar, decodificar } from './analise'
import { guardarFita, mudarNaFila, rodarFila } from './fila'
import { noBanco, useFonte, type ComAudio } from './fonte'

type Curta = { id: string; titulo: string }
type Props = { musica?: Curta | null; beat?: (ComAudio & { titulo: string; grade: number }) | null; outras?: Curta[]; auto?: boolean; fechar: () => void }
type Pronta = { id: string; musica: string; titulo: string; duracao: number }

export function Gravar({ musica = null, beat = null, outras = [], auto = true, fechar }: Props) {
  const { avisar } = useItens()
  const router = useRouter()
  const montado = useMontado()
  const fonteBeat = useFonte(beat)
  const tocador = useRef<HTMLAudioElement>(null)
  const [estado, setEstado] = useState<'parado' | 'pedindo' | 'gravando' | 'guardando' | 'pronta'>(auto ? 'pedindo' : 'parado')
  const [seg, setSeg] = useState(0)
  const [pronta, setPronta] = useState<Pronta | null>(null)
  const [nome, setNome] = useState('')
  const [juntar, setJuntar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const viva = useRef<HTMLCanvasElement>(null)
  const r = useRef<{ rec?: MediaRecorder; stream?: MediaStream; ctx?: AudioContext; an?: AnalyserNode; raf?: number; timer?: number; wake?: WakeLockSentinel | null; t0: number; partes: Blob[] }>({ t0: 0, partes: [] })

  const limpar = () => {
    const x = r.current
    cancelAnimationFrame(x.raf ?? 0); clearInterval(x.timer)
    x.stream?.getTracks().forEach(t => t.stop()); x.stream = undefined
    void x.wake?.release().catch(() => null); x.wake = null
    void x.ctx?.close().catch(() => null); x.ctx = undefined; x.an = undefined
    tocador.current?.pause()
  }
  // sair da tela gravando fecha a gravação e guarda
  useEffect(() => () => { if (r.current.rec?.state === 'recording') r.current.rec.stop(); else limpar() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const volta = async () => { if (document.visibilityState === 'visible' && r.current.rec?.state === 'recording' && !r.current.wake) r.current.wake = await navigator.wakeLock?.request('screen').catch(() => null) ?? null }
    document.addEventListener('visibilitychange', volta)
    return () => document.removeEventListener('visibilitychange', volta)
  }, [])

  const desenhar = () => {
    const x = r.current, cv = viva.current
    if (!x.an || !cv) return
    const d = new Uint8Array(x.an.fftSize); x.an.getByteTimeDomainData(d)
    const w = cv.width = cv.clientWidth * 2, h = cv.height = cv.clientHeight * 2, g = cv.getContext('2d')!
    const n = 56, passo = Math.floor(d.length / n)
    g.fillStyle = '#fff'
    for (let i = 0; i < n; i++) {
      let p = 0
      for (let k = 0; k < passo; k++) p = Math.max(p, Math.abs(d[i * passo + k] - 128) / 128)
      const a = Math.max(6, Math.min(1, p * 1.8) * h)
      g.beginPath(); g.roundRect(i * w / n + 2, (h - a) / 2, w / n - 5, a, 4); g.fill()
    }
    x.raf = requestAnimationFrame(desenhar)
  }
  useEffect(() => {
    if (estado !== 'gravando') return
    desenhar()
    return () => cancelAnimationFrame(r.current.raf ?? 0)
  }, [estado]) // eslint-disable-line react-hooks/exhaustive-deps

  const comecar = async () => {
    const semMic = (m: string) => { avisar(m); setEstado('parado') }
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) return semMic('Este navegador não grava áudio. No iPhone, use o app instalado.')
    setEstado('pedindo'); setPronta(null); setNome('')
    const x = r.current
    let stream: MediaStream
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }) }
    catch { return semMic('Sem acesso ao microfone. Libere o microfone para o Nucleus nos ajustes do aparelho.') }
    if (!vivo.current) { stream.getTracks().forEach(t => t.stop()); return }
    x.stream = stream
    const formato = escolherFormato(t => MediaRecorder.isTypeSupported(t))
    const rec = x.rec = new MediaRecorder(stream, { ...(formato && { mimeType: formato }), audioBitsPerSecond: 128_000 })
    x.partes = []
    rec.ondataavailable = e => { if (e.data.size) x.partes.push(e.data) }
    rec.onstop = () => void terminar(rec.mimeType || formato || 'audio/mp4')
    rec.start(1000)
    if (beat && tocador.current) { tocador.current.currentTime = beat.grade || 0; tocador.current.play().catch(() => avisar('O beat não tocou.')) }
    try {
      x.ctx = new AudioContext(); x.an = x.ctx.createAnalyser(); x.an.fftSize = 2048
      x.ctx.createMediaStreamSource(stream).connect(x.an); x.ctx.resume().catch(() => null)
    } catch { /* sem onda ao vivo: a gravação segue */ }
    x.t0 = Date.now(); setSeg(0); setEstado('gravando')
    x.timer = window.setInterval(() => {
      const s = (Date.now() - x.t0) / 1000
      setSeg(s)
      if (s >= MAX_SEGUNDOS) { parar(); avisar('Chegou a 15 minutos: a gravação foi fechada.') }
    }, 250)
    x.wake = await navigator.wakeLock?.request('screen').catch(() => null) ?? null
  }
  // abre gravando: o toque que abriu a tela é o que libera o microfone
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    const t = auto && (!beat || fonteBeat !== undefined) && estado === 'pedindo' && !r.current.rec ? setTimeout(() => void comecar(), 0) : 0
    return () => { vivo.current = false; clearTimeout(t) }
  }, [fonteBeat === undefined]) // eslint-disable-line react-hooks/exhaustive-deps

  const parar = () => {
    clearInterval(r.current.timer)
    if (r.current.rec?.state === 'recording') { setEstado('guardando'); r.current.rec.stop() }
  }
  const descartar = () => {
    const x = r.current
    if (x.rec?.state === 'recording' && seg > 5 && !confirm('Descartar esta gravação?')) return
    if (x.rec) { x.rec.onstop = null; if (x.rec.state === 'recording') x.rec.stop() }
    limpar(); fechar()
  }

  const terminar = async (mime: string) => {
    const x = r.current, decorrido = (Date.now() - x.t0) / 1000
    limpar(); x.rec = undefined
    const audio = new Blob(x.partes, { type: mime.split(';')[0] || 'audio/mp4' })
    if (!audio.size) { setEstado('parado'); return avisar('A gravação veio vazia. Tente de novo.') }
    const id = crypto.randomUUID(), titulo = beat ? `Voz sobre ${beat.titulo}`.slice(0, 120) : tituloPadrao(new Date(x.t0)), mid = musica?.id ?? crypto.randomUUID()
    // onda, tom e BPM saem aqui mesmo, no aparelho. Se ele não decodifica o próprio formato, fica sem: o áudio está salvo.
    let duracao = decorrido, pk: number[] = [], analise: Analise | null = null
    const buf = await decodificar(audio)
    if (buf) try { if (beat) { duracao = buf.duration; pk = calcularPicos(buf.getChannelData(0)) } else { const a = await analisar(buf); duracao = a.duracao; pk = a.picos; analise = a.analise } } catch { /* segue sem análise */ }
    try { await guardarFita({ id, titulo, audio, duracao, picos: pk, musica_id: mid, analise, nova: !musica, papel: beat ? 'voz' : null }) }
    catch { setEstado('parado'); return avisar('Não deu para guardar no aparelho (espaço cheio ou navegação privada).') }
    setPronta({ id, musica: mid, titulo, duracao }); setEstado('pronta')
    void rodarFila().then(() => router.refresh())
  }

  /** O nome digitado: na fila, se ainda não subiu; e no banco, se já chegou. */
  const guardarNome = async () => {
    const t = nome.trim()
    if (!pronta || !t || musica) return
    await mudarNaFila(pronta.id, { titulo: t })
    if (await noBanco(pronta.id)) { const x = await mudarMusica(pronta.musica, { titulo: t }); if (x.erro) avisar(x.erro) }
  }
  const sair = async () => { await guardarNome(); fechar(); router.refresh() }
  const escrever = async () => {
    if (!pronta) return
    if (musica) return sair()
    setOcupado(true)
    await guardarNome()
    if (await noBanco(pronta.id)) router.push(`/estudio/musica/${pronta.musica}`)
    else { avisar('Sem internet: a gravação está guardada. Abra a música quando a conexão voltar.'); setOcupado(false) }
  }
  const juntarEm = async (m: Curta) => {
    if (!pronta) return
    setOcupado(true)
    if (await noBanco(pronta.id)) { const x = await juntarMusicas(pronta.musica, m.id); if (x.erro) { setOcupado(false); return avisar(x.erro) } }
    else await mudarNaFila(pronta.id, { musica_id: m.id, nova: false })
    router.push(`/estudio/musica/${m.id}`)
  }

  if (!montado) return null
  const gravando = estado === 'gravando'
  return createPortal(
    <div className="nm-grav" role="dialog" aria-modal aria-label="Gravar">
      {fonteBeat && <audio ref={tocador} src={fonteBeat} preload="auto" />}
      {estado === 'pronta' && pronta ? <>
        <p style={{ fontWeight: 700, fontSize: 18 }}>Guardada {musica ? `em ${musica.titulo}` : 'como música nova'}</p>
        <div className="titulo n">{tempo(pronta.duracao)}</div>
        <div className="f">
          {!musica && <input value={nome} onChange={e => setNome(e.target.value)} placeholder={pronta.titulo} maxLength={120} aria-label="Nome da música" />}
          <button className="nm-bt cheio" onClick={escrever} disabled={ocupado}>{musica ? 'Voltar para a música' : 'Escrever a letra agora'}</button>
          <div className="d"><button className="nm-bt" onClick={async () => { await guardarNome(); void comecar() }}>Gravar outra</button><button className="nm-bt" onClick={sair}>Pronto</button></div>
          {!musica && outras.length > 0 && <button className="nm-bt" onClick={() => setJuntar(true)}>Juntar a uma música que já existe</button>}
        </div>
      </> : <>
        <div className="nm-topo"><button className="nm-ic" onClick={descartar} aria-label={gravando ? 'Descartar' : 'Fechar'}><X size={24} /></button>
          <b>{gravando ? musica ? `Gravando em ${musica.titulo}` : 'Gravando' : estado === 'guardando' ? 'Guardando' : estado === 'pedindo' ? 'Abrindo o microfone' : 'Gravar'}</b><span style={{ width: 44 }} /></div>
        <div className="titulo n">{tempo(seg)}</div>
        <canvas ref={viva} aria-hidden />
        <div style={{ display: 'grid', gap: 10 }}>
          <button className="par" onClick={gravando ? parar : () => void comecar()} disabled={estado === 'pedindo' || estado === 'guardando'} aria-label={gravando ? 'Parar e guardar' : 'Gravar'}>{gravando ? <Square size={36} /> : <Mic size={38} />}</button>
          <span>{gravando ? beat ? 'Use fones. Toque para parar e guardar' : 'Toque para parar e guardar' : estado === 'parado' ? 'Toque para gravar' : ' '}</span>
        </div>
      </>}
      {juntar && <Painel titulo="Juntar" fechar={() => setJuntar(false)}><p>A gravação vai para a música escolhida.</p>{outras.slice(0, 60).map(m => <button key={m.id} className="nm-op" disabled={ocupado} onClick={() => void juntarEm(m)}>{m.titulo}</button>)}</Painel>}
    </div>, document.body)
}
