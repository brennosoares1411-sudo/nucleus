'use client'
// Sala de teclado · gravação do mês: uma por música por mês, guardada no aparelho primeiro e enviada ao Drive pela
// fila de fitas do Estúdio (pasta "Nucleus Estúdio"). A/B: a primeira contra a mais recente, no mesmo ponto (tecla X).
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Mic, Pause, Play, Square, Trash2 } from 'lucide-react'
import { escolherFormato, picos, duracaoTexto } from '@/lib/estudio-audio'
import { hojeSP } from '@/lib/linguagem'
import { faltaGravar, mesDe, nomeMes, nomeMesLongo, parAB, pontoNaTroca, porMes, tituloGravacao, type Gravacao } from '@/lib/teclado-gravacao'
import { apagarFita } from '../../estudio/acoes-fitas'
import { audioLocal, guardarFita, rodarFila } from '../../estudio/fila'
import { apagarGravacao, criarGravacao } from '../acoes'

const fonte = async (g: Gravacao) => { const b = await audioLocal(g.fita_id); return b ? URL.createObjectURL(b) : `/api/estudio/audio/${g.fita_id}` }

export function Gravacoes({ musica, titulo, inicial }: { musica: string; titulo: string; inicial: Gravacao[] | null }) {
  const router = useRouter()
  const [lista, setLista] = useState<Gravacao[]>(inicial ?? [])
  const [estado, setEstado] = useState<'parado' | 'gravando' | 'pronta'>('parado')
  const [seg, setSeg] = useState(0)
  const [take, setTake] = useState<{ blob: Blob; url: string; dur: number; mime: string } | null>(null)
  const [msg, setMsg] = useState('')
  const r = useRef<{ rec?: MediaRecorder; stream?: MediaStream; partes: Blob[]; t0: number; timer?: number }>({ partes: [], t0: 0 })
  useEffect(() => () => { r.current.stream?.getTracks().forEach(t => t.stop()); clearInterval(r.current.timer) }, [])

  if (inicial == null) return <section><h3>Gravação do mês</h3><p className="tk-dica">Falta rodar a migração <code>0050_teclado_gravacoes.sql</code> no Supabase.</p></section>
  const hoje = hojeSP().data, meses = porMes(lista), ab = parAB(lista)

  const gravar = async () => {
    setMsg('')
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) return setMsg('Este navegador não grava áudio. No iPhone, use o app instalado.')
    const x = r.current
    try { x.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }) }
    catch { return setMsg('Sem acesso ao microfone. Libere o microfone para o Nucleus nos ajustes do aparelho.') }
    const formato = escolherFormato(t => MediaRecorder.isTypeSupported(t))
    x.rec = new MediaRecorder(x.stream, { ...(formato && { mimeType: formato }), audioBitsPerSecond: 128_000 })
    x.partes = []
    x.rec.ondataavailable = e => { if (e.data.size) x.partes.push(e.data) }
    x.rec.onstop = () => {
      const mime = x.rec?.mimeType || formato || 'audio/mp4', blob = new Blob(x.partes, { type: mime })
      x.stream?.getTracks().forEach(t => t.stop())
      setTake({ blob, url: URL.createObjectURL(blob), dur: (Date.now() - x.t0) / 1000, mime }); setEstado('pronta')
    }
    x.rec.start(1000)
    x.t0 = Date.now(); setSeg(0); setEstado('gravando')
    x.timer = window.setInterval(() => setSeg((Date.now() - x.t0) / 1000), 250)
  }
  const parar = () => { clearInterval(r.current.timer); r.current.rec?.stop() }
  const descartar = () => { if (take) URL.revokeObjectURL(take.url); setTake(null); setEstado('parado') }
  const guardar = async () => {
    if (!take) return
    const id = crypto.randomUUID()
    let pk: number[] = []
    try { const ctx = new AudioContext(); const buf = await ctx.decodeAudioData(await take.blob.arrayBuffer()); pk = picos(buf.getChannelData(0)); void ctx.close() } catch { /* sem onda: o áudio segue */ }
    try { await guardarFita({ id, titulo: tituloGravacao(titulo, mesDe(hoje)), audio: take.blob, mime: take.mime, duracao: take.dur, picos: pk, origem: 'nucleus', papel: 'teclado' }) }
    catch { return setMsg('Não deu para guardar no aparelho. Tente de novo.') }
    const res = await criarGravacao({ musica, fita: id, duracao: take.dur })
    if (res.erro) return setMsg(res.erro)
    setLista(v => [...v, { id: 'novo-' + id, fita_id: id, mes: mesDe(hoje), duracao: take.dur, nota: null, criada_em: new Date().toISOString() }])
    setTake(null); setEstado('parado'); setMsg('Guardada no aparelho; subindo para o Drive.')
    void rodarFila().then(() => router.refresh())
  }
  const apagar = async (g: Gravacao) => {
    if (!confirm(`Apagar a gravação de ${nomeMes(g.mes)}?`)) return
    const a: { erro?: string } = g.id.startsWith('novo-') ? {} : await apagarGravacao(g.id)
    if (a.erro) return setMsg(a.erro)
    void apagarFita(g.fita_id)
    setLista(v => v.filter(x => x.id !== g.id))
  }

  return (
    <section className="tk-gravacoes"><h3>Gravação do mês</h3>
      {faltaGravar(lista, hoje) && estado === 'parado' && <p className="tk-falta-grav">Falta a gravação de {nomeMesLongo(mesDe(hoje))}.</p>}
      {estado === 'parado' && <button className="botao" onClick={() => void gravar()}><Mic size={16} />Gravar agora</button>}
      {estado === 'gravando' && <div className="tk-lin"><span className="tk-rec" /><b className="tk-tom">{duracaoTexto(seg)}</b><button className="botao" onClick={parar}><Square size={14} fill="currentColor" />Parar</button></div>}
      {estado === 'pronta' && take && <div className="tk-take">
        <audio src={take.url} controls preload="metadata" />
        <div className="tk-lin"><button className="botao" onClick={() => void guardar()}>Guardar</button><button className="botao secundario" onClick={descartar}>Descartar</button></div>
      </div>}
      <p className="tk-dica">Toque a música inteira no teclado de verdade, perto do aparelho. Uma por mês; vai para o Google Drive.</p>
      {ab && <AB a={ab[0]} b={ab[1]} />}
      {meses.length > 0 && <div className="tk-meses">{meses.map(g => (
        <div key={g.id}><b>{nomeMes(g.mes)}</b><small>{duracaoTexto(g.duracao)}</small><Tocador g={g} /><button className="tk-ic" onClick={() => void apagar(g)} aria-label={`Apagar ${nomeMes(g.mes)}`}><Trash2 size={15} /></button></div>
      ))}</div>}
      {msg && <p className="tk-dica">{msg}</p>}
    </section>
  )
}

function Tocador({ g }: { g: Gravacao }) {
  const el = useRef<HTMLAudioElement | null>(null)
  const [tocando, setTocando] = useState(false)
  const alternar = async () => {
    if (!el.current) { el.current = new Audio(await fonte(g)); el.current.onended = () => setTocando(false) }
    if (tocando) { el.current.pause(); setTocando(false) } else { void el.current.play().catch(() => setTocando(false)); setTocando(true) }
  }
  useEffect(() => () => { el.current?.pause() }, [])
  return <button className="tk-ic" onClick={() => void alternar()} aria-label={tocando ? 'Pausar' : 'Ouvir'}>{tocando ? <Pause size={15} /> : <Play size={15} />}</button>
}

/** A/B: um só tocador; trocar mantém o ponto (tecla X). */
function AB({ a, b }: { a: Gravacao; b: Gravacao }) {
  const el = useRef<HTMLAudioElement | null>(null)
  const urls = useRef<Record<string, string>>({})
  const [lado, setLado] = useState<'a' | 'b'>('b')
  const [tocando, setTocando] = useState(false)
  const src = async (g: Gravacao) => (urls.current[g.id] ??= await fonte(g))
  const trocar = async (para?: 'a' | 'b') => {
    const novo = para ?? (lado === 'a' ? 'b' : 'a'), g = novo === 'a' ? a : b
    setLado(novo)
    const au = el.current ??= new Audio()
    const t = au.currentTime, tocava = !au.paused
    au.src = await src(g)
    au.onloadedmetadata = () => { au.currentTime = pontoNaTroca(t, g.duracao ?? au.duration); if (tocava) void au.play() }
  }
  const alternar = async () => {
    const au = el.current ??= new Audio()
    if (!au.src) au.src = await src(lado === 'a' ? a : b)
    au.onended = () => setTocando(false)
    if (au.paused) { void au.play(); setTocando(true) } else { au.pause(); setTocando(false) }
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'x' && !(e.target as HTMLElement).closest('input, textarea')) void trocar() }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })
  useEffect(() => () => { el.current?.pause() }, [])
  return (
    <div className="tk-ab">
      <button className="tk-ic" onClick={() => void alternar()} aria-label={tocando ? 'Pausar' : 'Ouvir'}>{tocando ? <Pause size={16} /> : <Play size={16} />}</button>
      {([['a', a], ['b', b]] as const).map(([l, g]) => <button key={l} className={'tk-ab-lado' + (lado === l ? ' on' : '')} onClick={() => void trocar(l)}><small>{l.toUpperCase()}</small><b>{nomeMes(g.mes)}</b></button>)}
      <span className="tk-dica">A primeira contra a mais recente, no mesmo ponto (tecla X).</span>
    </div>
  )
}
