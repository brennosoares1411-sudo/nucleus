'use client'
// Estúdio · desenhos das fitas: o cassete, a onda (com o ponto tocando e o toque para pular) e o player.
import { useEffect, useRef, useState } from 'react'
import { Diamond, Pause, Play, X } from 'lucide-react'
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

/** A onda em barras. `pos` de 0 a 1 pinta o que já tocou; fora de `de`..`ate` (o aparado) fica apagado; `marcas` são os marcadores. */
export function Onda({ picos, pos = 0, pular, altura = 72, de = 0, ate = 1, marcas = [] }: { picos: number[]; pos?: number; pular?: (f: number) => void; altura?: number; de?: number; ate?: number; marcas?: number[] }) {
  const n = Math.max(1, picos.length)
  return (
    <svg className={`onda${pular ? ' pula' : ''}`} viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" style={{ height: altura }}
      onClick={pular ? e => { const r = e.currentTarget.getBoundingClientRect(); pular(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))) } : undefined}
      role={pular ? 'slider' : 'img'} aria-label="Onda da fita" aria-valuenow={pular ? Math.round(pos * 100) : undefined}
      tabIndex={pular ? 0 : undefined}
      onKeyDown={pular ? e => { if (e.key === 'ArrowRight') pular(Math.min(1, pos + .05)); else if (e.key === 'ArrowLeft') pular(Math.max(0, pos - .05)) } : undefined}>
      {picos.length ? picos.map((p, i) => {
        const h = Math.max(2, p), f = i / n
        return <rect key={i} x={i + .15} width={.7} y={50 - h / 2} height={h} className={f < de || f >= ate ? 'fora' : f < pos ? 'tocou' : ''} />
      }) : <line x1="0" x2={n} y1="50" y2="50" className="reta" />}
      {marcas.map((m, k) => <line key={k} x1={m * n} x2={m * n} y1="0" y2="100" className="marca" />)}
    </svg>
  )
}

export type Edicao = { ini: number | null; fim: number | null; marcadores: { t: number; nome?: string }[]
  mudar: (d: { aparar_ini?: number | null; aparar_fim?: number | null; marcadores?: { t: number; nome?: string }[] }) => void }

/** O áudio de uma fita: do Drive (por trechos) ou, enquanto não subiu, do próprio aparelho.
 *  Com `edicao`: tocar respeita o aparado, e dá para marcar início, fim e marcadores no ponto que está tocando. */
export function Player({ id, noDrive, picos, duracao, edicao }: { id: string; noDrive: boolean; picos: number[]; duracao: number | null; edicao?: Edicao }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [src, setSrc] = useState<string | null>(noDrive ? `/api/estudio/audio/${id}` : null)
  const [semAudio, setSemAudio] = useState(false)
  const [tocando, setTocando] = useState(false)
  const [t, setT] = useState(0)
  const [dur, setDur] = useState(duracao ?? 0)
  const [erro, setErro] = useState<string | null>(null)
  const ini = edicao?.ini ?? 0, fim = edicao?.fim ?? (dur || Infinity)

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
    if (a.paused) {
      if (a.currentTime < ini - .05 || a.currentTime >= fim - .05) a.currentTime = ini // começa do aparado
      a.play().catch(() => setErro('Não deu para tocar este áudio aqui.'))
    } else a.pause()
  }
  const pular = (f: number) => { const a = audio.current; if (a && dur) { a.currentTime = f * dur; setT(a.currentTime) } }
  const ir = (s: number) => { const a = audio.current; if (a) { a.currentTime = s; setT(s) } }

  if (semAudio) return <p className="fi-aviso">O áudio ainda está no aparelho onde foi gravado. Ele aparece aqui quando subir para o Drive.</p>
  const fr = (s: number) => dur ? s / dur : 0
  return (
    <div className={`fi-player${tocando ? ' tocando' : ''}`}>
      {src && <audio ref={audio} src={src} preload="metadata"
        onPlay={() => setTocando(true)} onPause={() => setTocando(false)} onEnded={() => setTocando(false)}
        onTimeUpdate={e => { const a = e.currentTarget; setT(a.currentTime); if (edicao?.fim && a.currentTime >= edicao.fim) { a.pause(); a.currentTime = ini } }}
        onLoadedMetadata={e => { const d = e.currentTarget.duration; if (isFinite(d) && d > 0) setDur(d) }}
        onError={() => setErro(noDrive ? 'O Drive não entregou o áudio. Confira a conexão do Google em Ajustes.' : 'Este aparelho não consegue tocar esse formato.')} />}
      <button className="fi-play" onClick={alternar} disabled={!src} aria-label={tocando ? 'Pausar' : 'Tocar'}>{tocando ? <Pause size={22} /> : <Play size={22} />}</button>
      <div className="fi-onda-tempo">
        <Onda picos={picos} pos={fr(t)} pular={src ? pular : undefined} altura={56}
          de={edicao?.ini ? fr(edicao.ini) : 0} ate={edicao?.fim ? fr(edicao.fim) : 1} marcas={(edicao?.marcadores ?? []).map(m => fr(m.t))} />
        <div className="fi-tempo"><span>{duracaoTexto(t)}</span><span>{edicao?.ini || edicao?.fim ? `${duracaoTexto(ini)}–${duracaoTexto(Math.min(fim, dur))} de ` : ''}{duracaoTexto(dur)}</span></div>
      </div>
      {edicao && src && (
        <div className="fi-edicao">
          <span className="est-rot">Aparar</span>
          <button className="fi-chip" onClick={() => edicao.mudar({ aparar_ini: t < fim ? t : null })}>Início aqui</button>
          <button className="fi-chip" onClick={() => edicao.mudar({ aparar_fim: t > ini ? t : null })}>Fim aqui</button>
          {(edicao.ini || edicao.fim) && <button className="fi-chip" onClick={() => edicao.mudar({ aparar_ini: null, aparar_fim: null })}>Sem corte</button>}
          <button className="fi-chip" onClick={() => edicao.mudar({ marcadores: [...edicao.marcadores, { t }] })}><Diamond size={12} /> Marcador aqui</button>
          {edicao.marcadores.map((m, k) => (
            <span key={k} className="fi-marca"><button onClick={() => ir(m.t)} aria-label={`Ir ao marcador em ${duracaoTexto(m.t)}`}><Diamond size={11} /> {duracaoTexto(m.t)}</button>
              <button onClick={() => edicao.mudar({ marcadores: edicao.marcadores.filter((_, j) => j !== k) })} aria-label="Tirar o marcador"><X size={12} /></button></span>
          ))}
        </div>
      )}
      {erro && <p className="fi-aviso">{erro}</p>}
    </div>
  )
}
