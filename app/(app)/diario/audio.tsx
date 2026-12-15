'use client'
// Áudio no Diário: grava no aparelho (sem internet também) e toca na própria página do registro.
import { useRef, useState } from 'react'
import { Mic, Square, X } from 'lucide-react'
import { guardarAudio, useFoto } from '@/lib/loja'

export function GravarAudio({ aoGravar, avisar }: { aoGravar: (caminho: string) => void; avisar: (t: string) => void }) {
  const [gravando, setGravando] = useState(false)
  const rec = useRef<MediaRecorder | null>(null)
  const pedacos = useRef<Blob[]>([])
  const iniciar = async () => {
    try {
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(fluxo)
      pedacos.current = []
      r.ondataavailable = e => e.data.size && pedacos.current.push(e.data)
      r.onstop = async () => {
        fluxo.getTracks().forEach(t => t.stop())
        const blob = new Blob(pedacos.current, { type: r.mimeType || 'audio/webm' })
        if (blob.size > 11_000_000) return avisar('Áudio longo demais (máximo uns 10 minutos).')
        try { aoGravar(await guardarAudio(blob)) } catch { avisar('Não consegui guardar o áudio.') }
      }
      r.start(); rec.current = r; setGravando(true)
    } catch { avisar('O microfone não foi liberado.') }
  }
  const parar = () => { rec.current?.stop(); setGravando(false) }
  return (
    <button type="button" className={`pill${gravando ? ' gravando' : ''}`} onClick={gravando ? parar : iniciar} aria-pressed={gravando}>
      {gravando ? <><Square size={14} />Parar</> : <><Mic size={15} />Áudio</>}
    </button>
  )
}

function Tocador({ caminho, tirar }: { caminho: string; tirar?: () => void }) {
  const url = useFoto(caminho)
  return (
    <div className="audio-reg">
      {url ? <audio controls preload="none" src={url} /> : <span className="foto-vazia">áudio no outro aparelho</span>}
      {tirar && <button type="button" onClick={tirar} aria-label="Tirar áudio"><X size={14} /></button>}
    </div>
  )
}
export function Audios({ caminhos, tirar }: { caminhos: string[]; tirar?: (c: string) => void }) {
  if (!caminhos.length) return null
  return <div className="audios">{caminhos.map(c => <Tocador key={c} caminho={c} tirar={tirar && (() => tirar(c))} />)}</div>
}
