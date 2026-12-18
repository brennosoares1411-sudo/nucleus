'use client'
// Estúdio · S8: os áudios da música (beat, voz guia, bounce, mix, master) no Drive, pela mesma fila das fitas.
// A/B no mesmo ponto (a troca não para), marcas dos blocos na onda (pelo BPM, a partir do compasso 1)
// e gravar voz por cima do beat no iPhone (com fones; arquivo separado, sem alinhar).
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Mic, Pause, Play, Square, Upload } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { duracaoTexto, escolherFormato, MAX_BYTES, mimeDoArquivo, picos as calcularPicos, tituloDoArquivo, tituloPadrao } from '@/lib/estudio-audio'
import { iniciosDosBlocos, nomePapel, PAPEIS, posicaoNaTroca } from '@/lib/estudio-ab'
import type { ItemFila } from '@/lib/fila-audio'
import type { AudioMusica, Bloco } from '../../dados'
import { ajustarAudio } from '../../acoes-fitas'
import { audioLocal, estadoFila, guardarFita, ouvirFila, rodarFila } from '../../fila'
import { decodificar } from '../../analise'
import { noBanco } from '../../fita-acoes'
import { Onda } from '../../fita-visual'

type Vista = AudioMusica & { local?: boolean }

export function Audios({ musicaId, bpm, blocos, audios }: { musicaId: string; bpm: number | null; blocos: Bloco[]; audios: AudioMusica[] | null }) {
  const { rodar, avisar } = useRodar()
  const router = useRouter()
  const [fila, setFila] = useState<ItemFila[]>(() => estadoFila().itens)
  useEffect(() => ouvirFila(e => setFila(e.itens)), [])
  const lista = useMemo<Vista[]>(() => {
    const m = new Map((audios ?? []).map(a => [a.id, a as Vista]))
    for (const i of fila) if (i.musica_id === musicaId && i.papel && !m.has(i.id))
      m.set(i.id, { id: i.id, titulo: i.titulo, papel: i.papel, grade: 0, duracao: i.duracao, picos: i.picos, drive_id: null, criada_em: i.criada_em, local: true })
    return [...m.values()]
  }, [audios, fila, musicaId])
  const [a, setA] = useState<string | null>(null)
  const [b, setB] = useState<string | null>(null)
  const [papel, setPapel] = useState<string>('beat')
  const [indo, setIndo] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const A = lista.find(x => x.id === a) ?? lista[lista.length - 1] ?? null
  const B = lista.find(x => x.id === b && x.id !== A?.id) ?? null

  if (audios === null) return <div className="est-vazio"><b>Falta um passo</b>Rode a migração <code>0043_estudio_audios.sql</code> no Supabase para os áudios da música.</div>

  const importar = async (arqs: FileList | null) => {
    const l = [...(arqs ?? [])]
    if (input.current) input.current.value = ''
    if (!l.length) return
    setIndo(true)
    for (const f of l) {
      if (f.size > MAX_BYTES) { avisar(`Maior que 200 MB: ${f.name}`); continue }
      const buf = f.size <= 60e6 ? await decodificar(f) : null
      await guardarFita({ id: crypto.randomUUID(), titulo: tituloDoArquivo(f.name), audio: f, mime: mimeDoArquivo(f.name, f.type), duracao: buf?.duration ?? 0,
        picos: buf ? calcularPicos(buf.getChannelData(0)) : [], origem: 'importada', musica_id: musicaId, papel }).catch(() => avisar('Não deu para guardar no aparelho.'))
    }
    setIndo(false)
    avisar('Subindo para o Drive.')
    rodarFila().then(() => router.refresh())
  }
  const mudar = async (id: string, d: { papel?: string | null; grade?: number }) => {
    if (!(await noBanco(id))) return avisar('O áudio ainda não chegou ao Nucleus. Tente quando ele subir.')
    rodar(() => ajustarAudio(id, d), d.papel === null ? 'Voltou para as fitas.' : undefined, () => router.refresh())
  }

  return (
    <section className="painel au-p">
      <div className="au-cab">
        <h2 className="est-rot">Áudios</h2>
        <div className="est-bts">
          <select className="fi-sel" value={papel} onChange={e => setPapel(e.target.value)} aria-label="Papel do áudio a enviar">{PAPEIS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
          <input ref={input} type="file" multiple hidden accept="audio/*,.opus,.m4a,.mp3,.wav,.aac,.flac" onChange={e => importar(e.target.files)} />
          <button className="botao secundario" disabled={indo} onClick={() => input.current?.click()}><Upload size={15} /> {indo ? 'Guardando…' : 'Enviar áudio'}</button>
        </div>
      </div>
      {!lista.length
        ? <p className="est-dica">Mande o beat, a voz guia, o bounce, o mix ou o master (do PC ou do iPhone). Eles vão para o seu Drive.</p>
        : <ul className="au-lista">{lista.map(x => (
          <li key={x.id} className={x.id === A?.id ? 'a' : x.id === B?.id ? 'b' : ''}>
            <button className="au-ab" aria-pressed={x.id === A?.id} onClick={() => setA(x.id)}>A</button>
            <button className="au-ab" aria-pressed={x.id === B?.id} disabled={x.id === A?.id} onClick={() => setB(x.id)}>B</button>
            <span className="au-nome"><b>{nomePapel(x.papel)}</b> {x.titulo}{x.duracao ? ` · ${duracaoTexto(x.duracao)}` : ''}{x.local && <small> · subindo</small>}</span>
            <select className="fi-sel" value={x.papel} aria-label={`Papel de ${x.titulo}`} onChange={e => mudar(x.id, { papel: e.target.value || null })}>
              {PAPEIS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}<option value="">voltar às fitas</option>
            </select>
          </li>))}</ul>}
      {A && <AB key={`${A.id}-${B?.id ?? ''}`} A={A} B={B} bpm={bpm} blocos={blocos} marcarGrade={(id, t) => mudar(id, { grade: t })} />}
      {lista.some(x => x.papel === 'beat') && <VozPorCima beat={lista.find(x => x.id === A?.id && x.papel === 'beat') ?? lista.find(x => x.papel === 'beat')!} musicaId={musicaId} />}
    </section>
  )
}

/** Fonte tocável de um áudio: do Drive pela nossa rota, ou do aparelho enquanto não subiu. */
function useFonte(x: Vista | null) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (!x) { setSrc(null); return }
    if (x.drive_id) { setSrc(`/api/estudio/audio/${x.id}`); return }
    let url: string | null = null, vivo = true
    audioLocal(x.id).then(bl => { if (vivo && bl) { url = URL.createObjectURL(bl); setSrc(url) } })
    return () => { vivo = false; if (url) URL.revokeObjectURL(url) }
  }, [x?.id, x?.drive_id]) // eslint-disable-line react-hooks/exhaustive-deps
  return src
}

function AB({ A, B, bpm, blocos, marcarGrade }: { A: Vista; B: Vista | null; bpm: number | null; blocos: Bloco[]; marcarGrade: (id: string, t: number) => void }) {
  const ra = useRef<HTMLAudioElement>(null), rb = useRef<HTMLAudioElement>(null)
  const srcA = useFonte(A), srcB = useFonte(B)
  const [lado, setLado] = useState<'a' | 'b'>('a')
  const [tocando, setTocando] = useState(false)
  const [t, setT] = useState(0)
  const atual = lado === 'b' && B ? B : A
  const el = () => (lado === 'b' && B ? rb : ra).current
  const dur = atual.duracao || el()?.duration || 0
  const marcas = iniciosDosBlocos(blocos, bpm, atual.grade)

  const alternar = () => { const e = el(); if (!e) return; if (e.paused) e.play().then(() => setTocando(true)).catch(() => null); else { e.pause(); setTocando(false) } }
  const ir = (s: number) => { const e = el(); if (e) { e.currentTime = s; setT(s) } }
  const trocar = () => {
    if (!B) return
    const de = el(), para = (lado === 'a' ? rb : ra).current
    if (!de || !para) return
    para.currentTime = posicaoNaTroca(de.currentTime, para.duration)
    if (!de.paused) { para.play().catch(() => null); de.pause() }
    setLado(lado === 'a' ? 'b' : 'a')
  }
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'x' && !(e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) trocar() }
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f)
  })

  const ouvir = (e: React.SyntheticEvent<HTMLAudioElement>, meu: 'a' | 'b') => { if (meu === lado || (meu === 'a' && !B)) setT(e.currentTarget.currentTime) }
  return (
    <div className="au-ab-player">
      {srcA && <audio ref={ra} src={srcA} preload="auto" onTimeUpdate={e => ouvir(e, 'a')} onEnded={() => setTocando(false)} />}
      {srcB && <audio ref={rb} src={srcB} preload="auto" onTimeUpdate={e => ouvir(e, 'b')} onEnded={() => setTocando(false)} />}
      <div className="fi-player">
        <button className="fi-play" onClick={alternar} disabled={!srcA} aria-label={tocando ? 'Pausar' : 'Tocar'}>{tocando ? <Pause size={22} /> : <Play size={22} />}</button>
        <div className="fi-onda-tempo">
          <Onda picos={atual.picos} pos={dur ? t / dur : 0} pular={dur ? f => ir(f * dur) : undefined} altura={56} marcas={dur ? marcas.map(m => m.ini / dur) : []} />
          <div className="fi-tempo"><span>{duracaoTexto(t)}</span><span>{nomePapel(atual.papel)} · {duracaoTexto(dur)}</span></div>
        </div>
        {B && <button className="au-troca" onClick={trocar} title="Trocar A/B (tecla X)" aria-label={`Ouvindo ${lado.toUpperCase()}. Trocar`}><b className={lado === 'a' ? 'on' : ''}>A</b><b className={lado === 'b' ? 'on' : ''}>B</b></button>}
      </div>
      <div className="fi-edicao">
        {marcas.map(m => <button key={m.id} className="fi-chip" onClick={() => ir(m.ini)}>{m.nome}</button>)}
        {!bpm && <span className="est-dica">Com o BPM da música, os blocos viram marcas na onda.</span>}
        {bpm && <button className="fi-chip" onClick={() => marcarGrade(atual.id, Math.round(t * 100) / 100)} title="Onde o primeiro compasso começa neste áudio">Compasso 1 aqui</button>}
      </div>
    </div>
  )
}

/** Toca o beat e grava a voz ao mesmo tempo. Com fones, para o beat não vazar no microfone. */
function VozPorCima({ beat, musicaId }: { beat: Vista; musicaId: string }) {
  const { avisar } = useRodar()
  const src = useFonte(beat)
  const tocador = useRef<HTMLAudioElement>(null)
  const r = useRef<{ rec?: MediaRecorder; partes: Blob[]; stream?: MediaStream; t0: number }>({ partes: [], t0: 0 })
  const [gravando, setGravando] = useState(false)

  const comecar = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
      const tipo = escolherFormato(t => MediaRecorder.isTypeSupported(t))
      const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined)
      r.current = { rec, stream, partes: [], t0: Date.now() }
      rec.ondataavailable = e => { if (e.data.size) r.current.partes.push(e.data) }
      rec.onstop = () => terminar(rec.mimeType)
      rec.start(1000)
      if (tocador.current) { tocador.current.currentTime = beat.grade || 0; tocador.current.play().catch(() => null) }
      setGravando(true)
    } catch { avisar('Sem acesso ao microfone.') }
  }
  const parar = () => { tocador.current?.pause(); r.current.rec?.state === 'recording' && r.current.rec.stop(); setGravando(false) }
  const terminar = async (mime: string) => {
    r.current.stream?.getTracks().forEach(t => t.stop())
    const audio = new Blob(r.current.partes, { type: mime.split(';')[0] || 'audio/mp4' })
    if (!audio.size) return avisar('A gravação veio vazia.')
    const buf = await decodificar(audio)
    await guardarFita({ id: crypto.randomUUID(), titulo: `Voz sobre ${beat.titulo}`.slice(0, 120) || tituloPadrao(new Date()), audio, duracao: buf?.duration ?? (Date.now() - r.current.t0) / 1000,
      picos: buf ? calcularPicos(buf.getChannelData(0)) : [], musica_id: musicaId, papel: 'voz' }).catch(() => avisar('Não deu para guardar no aparelho.'))
    avisar('Voz guardada. Sobe para o Drive agora.')
    rodarFila()
  }
  return (
    <div className="au-voz">
      {src && <audio ref={tocador} src={src} preload="auto" onEnded={parar} />}
      <button className={`botao${gravando ? '' : ' secundario'}`} disabled={!src} onClick={gravando ? parar : comecar}>
        {gravando ? <><Square size={15} /> Parar e guardar</> : <><Mic size={15} /> Gravar voz por cima do beat</>}</button>
      <span className="est-dica">Use fones. Toca &quot;{beat.titulo}&quot; e grava a voz num arquivo separado.</span>
    </div>
  )
}
