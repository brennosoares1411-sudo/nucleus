'use client'
// Estúdio · desenhos das fitas: o cassete, a onda (com o ponto tocando e o toque para pular) e o player.
import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { duracaoTexto } from '@/lib/estudio-audio'
import { audioLocal } from './fila'

const ORIGEM = { nucleus: 'NUCLEUS', importada: 'IMPORTADA', whats: 'WHATSAPP' } as const
const CORES = ['#ff4fb0', '#ffb51f', '#34d27f', '#5b8cff', '#2de1ff', '#ff7a45', '#b98aff']
/** Cor da etiqueta: a do projeto da música; solta, uma cor fixa tirada do id. */
export function corDaFita(id: string, projeto?: string | null) {
  if (projeto) return projeto
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return CORES[h % CORES.length]
}

export function Cassete({ titulo, quando, duracao, origem, cor, estado }: { titulo: string; quando: string; duracao: number | null; origem: keyof typeof ORIGEM; cor: string; estado?: string }) {
  const t = titulo.length > 30 ? titulo.slice(0, 29) + '…' : titulo
  const roda = (cx: number) => (
    <g className="fi-roda"><circle cx={cx} cy={75} r={12} fill="#fff" /><circle cx={cx} cy={75} r={5} fill="#111" />
      {[0, 60, 120, 180, 240, 300].map(a => <rect key={a} x={cx - 1} y={64} width={2} height={5} fill="#111" transform={`rotate(${a} ${cx} 75)`} />)}</g>
  )
  return (
    <svg className="cassete" viewBox="0 0 240 154" role="img" aria-label={`Fita ${titulo}`}>
      <rect x="2" y="2" width="236" height="150" rx="10" fill="#232327" />
      {[[12, 12], [228, 12], [12, 142], [228, 142]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill="#0006" />)}
      <rect x="16" y="14" width="208" height="86" rx="5" fill={cor} />
      <rect x="16" y="14" width="208" height="16" fill="#0002" />
      <text x="24" y="26" fontFamily="Archivo,system-ui" fontSize="10" fontWeight="900" fontStyle="italic" fill="#000a">{ORIGEM[origem]} · {quando}</text>
      <text x="24" y="50" fontFamily="'Segoe Print','Bradley Hand','Comic Sans MS',cursive" fontSize={t.length > 22 ? 12 : 15} fontWeight="700" fill="#111">{t}</text>
      <rect x="58" y="58" width="124" height="34" rx="17" fill="#111" />
      <rect x="92" y="64" width="56" height="22" rx="3" fill="#3a2a22" opacity=".85" />
      {roda(75)}{roda(165)}
      <path d="M50 152 l10 -36 h120 l10 36" fill="#111" />
      <text x="22" y="134" fontFamily="Archivo,system-ui" fontSize="13" fontWeight="900" fill="#fff">{duracaoTexto(duracao)}</text>
      {estado && <><rect x="128" y="118" width="98" height="22" rx="5" fill="none" stroke={cor} strokeWidth="2" strokeDasharray="4 3" />
        <text x="177" y="134" textAnchor="middle" fontFamily="Archivo" fontSize="11" fontWeight="900" fill={cor}>{estado}</text></>}
    </svg>
  )
}

/** A onda em barras. `pos` de 0 a 1 pinta o que já tocou; tocar na onda chama `pular`. */
export function Onda({ picos, pos = 0, pular, altura = 72 }: { picos: number[]; pos?: number; pular?: (f: number) => void; altura?: number }) {
  const n = Math.max(1, picos.length)
  return (
    <svg className={`onda${pular ? ' pula' : ''}`} viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" style={{ height: altura }}
      onClick={pular ? e => { const r = e.currentTarget.getBoundingClientRect(); pular(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))) } : undefined}
      role={pular ? 'slider' : 'img'} aria-label="Onda da fita" aria-valuenow={pular ? Math.round(pos * 100) : undefined}
      tabIndex={pular ? 0 : undefined}
      onKeyDown={pular ? e => { if (e.key === 'ArrowRight') pular(Math.min(1, pos + .05)); else if (e.key === 'ArrowLeft') pular(Math.max(0, pos - .05)) } : undefined}>
      {picos.length ? picos.map((p, i) => {
        const h = Math.max(2, p)
        return <rect key={i} x={i + .15} width={.7} y={50 - h / 2} height={h} className={i / n < pos ? 'tocou' : ''} />
      }) : <line x1="0" x2={n} y1="50" y2="50" className="reta" />}
    </svg>
  )
}

/** O áudio de uma fita: do Drive (por trechos) ou, enquanto não subiu, do próprio aparelho. */
export function Player({ id, noDrive, picos, duracao }: { id: string; noDrive: boolean; picos: number[]; duracao: number | null }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [src, setSrc] = useState<string | null>(noDrive ? `/api/estudio/audio/${id}` : null)
  const [semAudio, setSemAudio] = useState(false)
  const [tocando, setTocando] = useState(false)
  const [t, setT] = useState(0)
  const [dur, setDur] = useState(duracao ?? 0)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    setTocando(false); setT(0); setErro(null); setSemAudio(false)
    if (noDrive) { setSrc(`/api/estudio/audio/${id}`); return }
    let url: string | null = null, vivo = true
    audioLocal(id).then(b => { if (!vivo) return; if (b) { url = URL.createObjectURL(b); setSrc(url) } else { setSrc(null); setSemAudio(true) } })
    return () => { vivo = false; if (url) URL.revokeObjectURL(url) }
  }, [id, noDrive])

  const alternar = () => {
    const a = audio.current
    if (!a) return
    if (a.paused) a.play().catch(() => setErro('Não deu para tocar este áudio aqui.'))
    else a.pause()
  }
  const pular = (f: number) => { const a = audio.current; if (a && dur) { a.currentTime = f * dur; setT(a.currentTime) } }

  if (semAudio) return <p className="fi-aviso">O áudio ainda está no aparelho onde foi gravado. Ele aparece aqui quando subir para o Drive.</p>
  return (
    <div className={`fi-player${tocando ? ' tocando' : ''}`}>
      {src && <audio ref={audio} src={src} preload="metadata"
        onPlay={() => setTocando(true)} onPause={() => setTocando(false)} onEnded={() => setTocando(false)}
        onTimeUpdate={e => setT(e.currentTarget.currentTime)}
        onLoadedMetadata={e => { const d = e.currentTarget.duration; if (isFinite(d) && d > 0) setDur(d) }}
        onError={() => setErro(noDrive ? 'O Drive não entregou o áudio. Confira a conexão do Google em Ajustes.' : 'Este aparelho não consegue tocar esse formato.')} />}
      <button className="fi-play" onClick={alternar} disabled={!src} aria-label={tocando ? 'Pausar' : 'Tocar'}>{tocando ? <Pause size={22} /> : <Play size={22} />}</button>
      <div className="fi-onda-tempo">
        <Onda picos={picos} pos={dur ? t / dur : 0} pular={src ? pular : undefined} altura={56} />
        <div className="fi-tempo"><span>{duracaoTexto(t)}</span><span>{duracaoTexto(dur)}</span></div>
      </div>
      {erro && <p className="fi-aviso">{erro}</p>}
    </div>
  )
}
