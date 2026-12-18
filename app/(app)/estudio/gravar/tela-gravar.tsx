'use client'
// Estúdio · gravar uma ideia. Dois estados: o botão grande (gravando: tempo, onda ao vivo, tela acesa)
// e a fita pronta (onda, ouvir, título, virar música / juntar). A gravação vai primeiro para o aparelho
// (IndexedDB) e sobe para o Drive pela fila; sem internet, fica guardada até voltar.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CassetteTape, ChevronLeft, Mic, PenLine } from 'lucide-react'
import { Campo, useRodar } from '../../mundo-comum'
import { duracaoTexto, escolherFormato, MAX_SEGUNDOS, tituloPadrao } from '@/lib/estudio-audio'
import type { Analise } from '@/lib/fila-audio'
import { escreverIdeia } from '../acoes-fitas'
import { guardarFita, rodarFila } from '../fila'
import { FitaEsperta } from '../fita-esperta'
import { analisar, decodificar } from '../analise'
import type { Fita } from '../dados'
import { AcoesFita, TituloFita, type MusicaCurta } from '../fita-acoes'
import '../estudio.css'

type Pronta = { id: string; titulo: string; duracao: number; picos: number[]; musica_id: string | null; analise: Analise | null }
type Props = { pronto: boolean; musicas: MusicaCurta[]; escrever: boolean; musicaId: string | null }

export function TelaGravar(p: Props) {
  const [modo, setModo] = useState<'gravar' | 'escrever'>(p.escrever ? 'escrever' : 'gravar')
  return (
    <main className="est" data-faixa="estudio">
      <Link href="/estudio/fitas" className="est-volta"><ChevronLeft size={16} /> Fitas</Link>
      <div className="fi-cab">
        <h1 className="titulo">{modo === 'gravar' ? 'Gravar' : 'Escrever'}</h1>
        <div className="fi-seg">
          <button aria-pressed={modo === 'gravar'} onClick={() => setModo('gravar')}><Mic size={14} /> Gravar</button>
          <button aria-pressed={modo === 'escrever'} onClick={() => setModo('escrever')}><PenLine size={14} /> Escrever</button>
        </div>
      </div>
      {!p.pronto
        ? <div className="est-vazio"><b>Falta um passo</b>Rode a migração <code>0041_estudio_fitas.sql</code> no Supabase para as fitas funcionarem.</div>
        : modo === 'gravar' ? <Gravador musicas={p.musicas} musicaId={p.musicaId} /> : <Escrever musicaId={p.musicaId} />}
    </main>
  )
}

function Gravador({ musicas, musicaId }: { musicas: MusicaCurta[]; musicaId: string | null }) {
  const { avisar } = useRodar()
  const [estado, setEstado] = useState<'parado' | 'pedindo' | 'gravando' | 'guardando'>('parado')
  const [seg, setSeg] = useState(0)
  const [pronta, setPronta] = useState<Pronta | null>(null)
  const viva = useRef<HTMLCanvasElement>(null)
  const r = useRef<{ rec?: MediaRecorder; stream?: MediaStream; ctx?: AudioContext; an?: AnalyserNode; raf?: number; timer?: number; wake?: WakeLockSentinel | null; t0: number; partes: Blob[] }>({ t0: 0, partes: [] })

  const limpar = () => {
    const x = r.current
    cancelAnimationFrame(x.raf ?? 0); clearInterval(x.timer)
    x.stream?.getTracks().forEach(t => t.stop())
    x.wake?.release().catch(() => null); x.wake = null
    x.ctx?.close().catch(() => null); x.ctx = undefined; x.an = undefined
  }
  useEffect(() => () => { if (r.current.rec?.state === 'recording') r.current.rec.stop(); limpar() }, [])
  // A tela pode ter apagado e voltado: pede o Wake Lock de novo enquanto grava.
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
    g.clearRect(0, 0, w, h); g.strokeStyle = '#ff4fb0'; g.lineWidth = 3; g.beginPath()
    for (let i = 0; i < d.length; i += 4) { const px = i / d.length * w, py = d[i] / 255 * h; if (i) g.lineTo(px, py); else g.moveTo(px, py) }
    g.stroke()
    x.raf = requestAnimationFrame(desenhar)
  }

  // A onda ao vivo começa quando o quadro dela já está na tela.
  useEffect(() => {
    if (estado !== 'gravando') return
    desenhar()
    return () => cancelAnimationFrame(r.current.raf ?? 0)
  }, [estado]) // eslint-disable-line react-hooks/exhaustive-deps

  const comecar = async () => {
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) return avisar('Este navegador não grava áudio. No iPhone, use o app instalado (Safari).')
    setEstado('pedindo'); setPronta(null)
    const x = r.current
    try { x.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }) }
    catch { setEstado('parado'); return avisar('Sem acesso ao microfone. Libere o microfone para o Nucleus nos ajustes do aparelho.') }
    const formato = escolherFormato(t => MediaRecorder.isTypeSupported(t))
    x.rec = new MediaRecorder(x.stream, { ...(formato && { mimeType: formato }), audioBitsPerSecond: 128_000 })
    x.partes = []
    x.rec.ondataavailable = e => { if (e.data.size) x.partes.push(e.data) }
    x.rec.onstop = () => terminar(x.rec?.mimeType || formato || 'audio/mp4')
    x.rec.start(1000)
    try {
      x.ctx = new AudioContext(); x.an = x.ctx.createAnalyser(); x.an.fftSize = 2048
      x.ctx.createMediaStreamSource(x.stream).connect(x.an); x.ctx.resume().catch(() => null)
    } catch { /* sem onda ao vivo: a gravação segue */ }
    x.wake = await navigator.wakeLock?.request('screen').catch(() => null) ?? null
    x.t0 = Date.now(); setSeg(0); setEstado('gravando')
    x.timer = window.setInterval(() => {
      const s = (Date.now() - x.t0) / 1000
      setSeg(s)
      if (s >= MAX_SEGUNDOS) { parar(); avisar('Chegou a 15 minutos: a fita foi fechada.') }
    }, 250)
  }
  const parar = () => {
    const x = r.current
    clearInterval(x.timer)
    if (x.rec?.state === 'recording') { setEstado('guardando'); x.rec.stop() }
  }

  const terminar = async (mime: string) => {
    const x = r.current, decorrido = (Date.now() - x.t0) / 1000
    limpar()
    const audio = new Blob(x.partes, { type: mime.split(';')[0] || 'audio/mp4' })
    if (!audio.size) { setEstado('parado'); return avisar('A gravação veio vazia. Tente de novo.') }
    let duracao = decorrido, pk: number[] = [], analise: Analise | null = null
    // Onda, tom e BPM saem aqui mesmo, no aparelho. Se ele não decodifica o próprio formato, fica sem: o áudio está salvo.
    const buf = await decodificar(audio)
    if (buf) { try { const a = await analisar(buf); duracao = a.duracao; pk = a.picos; analise = a.analise } catch { /* segue sem análise */ } }
    const id = crypto.randomUUID(), titulo = tituloPadrao(new Date(x.t0))
    try { await guardarFita({ id, titulo, audio, duracao, picos: pk, musica_id: musicaId, analise }) }
    catch { setEstado('parado'); return avisar('Não deu para guardar no aparelho (espaço cheio ou navegação privada).') }
    setPronta({ id, titulo, duracao, picos: pk, musica_id: musicaId, analise })
    setEstado('parado')
    avisar('Fita guardada. Sobe para o Drive quando houver internet.')
    rodarFila()
  }

  const gravando = estado === 'gravando'
  return (
    <section className={`fi-gravar${pronta ? ' feito' : ''}`}>
      <div className="fi-rec-col">
        <button className={`bt-rec${gravando ? ' gravando' : ''}`} onClick={gravando ? parar : comecar} disabled={estado === 'pedindo' || estado === 'guardando'}
          aria-label={gravando ? 'Parar e guardar' : 'Gravar'}><span className="miolo-rec" /></button>
        <div className="rel-rec" aria-live="off">{estado === 'guardando' ? '…' : duracaoTexto(gravando ? seg : pronta?.duracao ?? 0)}</div>
        {gravando && <>
          <canvas className="onda-viva" ref={viva} aria-hidden />
          <p className="aviso-tela">Tela acesa enquanto grava. Não bloqueie: o iPhone corta o microfone.</p>
        </>}
        {!gravando && !pronta && estado === 'parado' && <p className="est-dica">Um toque para gravar, outro para parar. Até 15 minutos.</p>}
      </div>
      {pronta && !gravando && (
        <div className="fi-res">
          <div className="fi-res-cab"><span className="est-rot">Fita nova</span><Link href={`/estudio/fitas?fita=${pronta.id}`} className="est-volta"><CassetteTape size={15} /> Ver nas fitas</Link></div>
          <TituloFita key={pronta.id} id={pronta.id} titulo={pronta.titulo} />
          <FitaEsperta key={`e${pronta.id}`} noDrive={false} f={comoFita(pronta)} />
          <AcoesFita id={pronta.id} musicaId={pronta.musica_id} musicas={musicas} aoApagar={() => setPronta(null)} />
        </div>
      )}
    </section>
  )
}

/** A fita recém-gravada no formato das fitas do banco (o tom e o BPM ainda são palpites). */
function comoFita(p: Pronta): Fita {
  return { id: p.id, tipo: 'audio', titulo: p.titulo, texto: null, origem: 'nucleus', duracao: p.duracao, mime: '', tamanho: 0, picos: p.picos, drive_id: null,
    musica_id: p.musica_id, criada_em: new Date().toISOString(), tom: p.analise?.tom ?? null, tom_alt: p.analise?.tom_alt ?? null, tom_ok: false,
    bpm: p.analise?.bpm ?? null, bpm_alt: p.analise?.bpm_alt ?? null, bpm_ok: false, sem_tempo: false, aparar_ini: null, aparar_fim: null, marcadores: [], analisada: Boolean(p.analise) }
}

function Escrever({ musicaId }: { musicaId: string | null }) {
  const { rodar, ocupado } = useRodar()
  const router = useRouter()
  const [d, setD] = useState({ titulo: '', texto: '' })
  return (
    <form className="fi-escrever est-form" onSubmit={e => { e.preventDefault(); rodar(async () => { const r = await escreverIdeia({ ...d, musica_id: musicaId }); if (r.id) router.push(`/estudio/fitas?fita=${r.id}`); return r }, 'Ideia guardada.') }}>
      <Campo nome="Título (opcional)"><input value={d.titulo} onChange={e => setD({ ...d, titulo: e.target.value })} maxLength={120} placeholder="Ex.: refrão do ônibus" /></Campo>
      <Campo nome="A ideia"><textarea value={d.texto} onChange={e => setD({ ...d, texto: e.target.value })} rows={8} maxLength={20000} autoFocus required placeholder="Um verso, um título, uma progressão (Am F C G), um jeito de cantar…" /></Campo>
      <div className="est-bts"><button className="botao" disabled={ocupado || !d.texto.trim()}>Guardar ideia</button></div>
    </form>
  )
}
