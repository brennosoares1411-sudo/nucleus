'use client'
// Estúdio · o player da música: um áudio por vez, com o corte respeitado, e a comparação de dois no mesmo ponto.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, Mic, Pause, Play } from 'lucide-react'
import { Onda, tempo } from '../../../base-musica'
import { posicaoNaTroca } from '@/lib/estudio-ab'
import type { Fita } from '../../dados'
import { useFonte } from '../../fonte'

export function usePlayer(audios: Fita[], inicial: string | null, avisar: (m: string) => void) {
  const [id, setId] = useState(inicial)
  const [outroId, setOutro] = useState<string | null>(null) // comparar com
  const [noOutro, setNoOutro] = useState(false)
  const a = audios.find(x => x.id === id) ?? audios[0] ?? null
  const b = audios.find(x => x.id === outroId && x.id !== a?.id) ?? null
  const atual = noOutro && b ? b : a
  const srcA = useFonte(a), srcB = useFonte(b)
  const ra = useRef<HTMLAudioElement>(null), rb = useRef<HTMLAudioElement>(null)
  const el = () => (noOutro && b ? rb : ra).current
  const [tocando, setTocando] = useState(false)
  const [t, setT] = useState(0)
  const [lida, setLida] = useState(0)
  const tocarAoCarregar = useRef(false)
  const dur = atual?.duracao || lida || 0, ini = atual?.aparar_ini ?? 0, fim = atual?.aparar_fim ?? Infinity

  const tocar = () => { const e = el(); if (!e) return; if (e.currentTime < ini - .05 || e.currentTime >= fim - .05) e.currentTime = ini; e.play().catch(() => avisar('Não deu para tocar este áudio aqui.')) }
  const parar = useCallback(() => { ra.current?.pause(); rb.current?.pause() }, [])
  const alternar = () => {
    if ((noOutro && b ? srcB : srcA) === null) return avisar('Este áudio ainda está no aparelho onde foi gravado.')
    if (el()?.paused === false) el()!.pause(); else tocar()
  }
  const ir = (s: number) => { const e = el(); setT(s); if (e) e.currentTime = s }
  const escolher = (novo: string, jaTocar: boolean) => {
    if (novo === atual?.id) { if (jaTocar) alternar(); return }
    parar(); setOutro(null); setNoOutro(false); setId(novo); setT(audios.find(x => x.id === novo)?.aparar_ini ?? 0); setLida(0); tocarAoCarregar.current = jaTocar
  }
  const comparar = (com: string | null) => { if (!com && noOutro && b) { parar(); setId(b.id) } setNoOutro(false); setOutro(com) }
  const trocar = () => {
    const de = el(), para = (noOutro ? ra : rb).current
    if (!de || !para) return
    para.currentTime = posicaoNaTroca(de.currentTime, para.duration)
    if (!de.paused) { void para.play().catch(() => null); de.pause() }
    setNoOutro(!noOutro)
  }
  useEffect(() => { if (srcA && tocarAoCarregar.current) { tocarAoCarregar.current = false; tocar() } }, [srcA]) // eslint-disable-line react-hooks/exhaustive-deps

  const som = (meu: boolean, ref: React.RefObject<HTMLAudioElement | null>, x: Fita | null, src: string | null | undefined) => src && x && (
    <audio ref={ref} src={src} preload={b ? 'auto' : 'metadata'} onPlay={() => meu && setTocando(true)} onPause={() => meu && setTocando(false)} onEnded={() => { if (meu) { setTocando(false); setT(ini) } }}
      onLoadedMetadata={e => { const d = e.currentTarget.duration; if (meu && isFinite(d)) setLida(d); if (meu && t) e.currentTarget.currentTime = t }}
      onTimeUpdate={e => { if (!meu) return; setT(e.currentTarget.currentTime); if (e.currentTarget.currentTime >= fim) { e.currentTarget.pause(); ir(ini) } }}
      onError={() => meu && avisar(x.drive_id ? 'O Drive não entregou o áudio. Confira a conexão do Google em Ajustes.' : 'Este aparelho não toca esse formato.')} />)
  const nos = <>{som(!(noOutro && b), ra, a, srcA)}{b && som(noOutro, rb, b, srcB)}</>
  return { atual, a, b, noOutro, tocando, t, dur, ini, fim, alternar, ir, escolher, comparar, trocar, parar, nos }
}
export type PlayerMusica = ReturnType<typeof usePlayer>

export function Tocador({ p, marcas, abrirAudios, enviar, gravar }: { p: PlayerMusica; marcas: number[]; abrirAudios: () => void; enviar: () => void; gravar: () => void }) {
  const x = p.atual
  return (
    <div className="el-toca">
      {x ? <>
        <button className="nm-play" onClick={p.alternar} aria-label={p.tocando ? 'Pausar' : 'Tocar'}>{p.tocando ? <Pause size={22} /> : <Play size={22} />}</button>
        {p.b ? <div className="el-ab" role="group" aria-label="Comparar no mesmo ponto">
          <button className="nm-bt" aria-pressed={!p.noOutro} onClick={() => p.noOutro && p.trocar()}>{p.a?.titulo}</button><button className="nm-bt" aria-pressed={p.noOutro} onClick={() => p.noOutro || p.trocar()}>{p.b.titulo}</button>
        </div> : <button className="q" onClick={abrirAudios} aria-label={`${x.titulo}. Ver os áudios`}><b><span>{x.titulo}</span><ChevronDown size={18} /></b><small className="nm-num">{tempo(p.t)} de {tempo(p.dur)}</small></button>}
        <Onda picos={x.picos} pos={p.dur ? p.t / p.dur : 0} pular={p.dur ? f => p.ir(f * p.dur) : undefined} de={p.dur && x.aparar_ini ? x.aparar_ini / p.dur : 0} ate={p.dur && x.aparar_fim ? x.aparar_fim / p.dur : 1} marcas={marcas} />
        {p.b && <button className="nm-bt" onClick={() => p.comparar(null)}>Pronto</button>}
      </> : <><span className="sem"><b>Sem áudio ainda</b><span className="nm-sv nm-pq">Grave a melodia ou envie o beat</span></span><button className="nm-bt" onClick={enviar}>Enviar</button></>}
      <button className="nm-rec" onClick={gravar} aria-label="Gravar nesta música"><Mic size={25} /></button>
    </div>
  )
}
