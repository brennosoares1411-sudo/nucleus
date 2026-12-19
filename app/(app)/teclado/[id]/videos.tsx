'use client'
// Sala de teclado · YouTube: o Gemini procura tutoriais (só ficam vídeos que existem) ou você cola o link. O aparelho
// ouve o tutorial tocando pelo microfone e tira a sequência da mão direita (Basic Pitch, no aparelho); o ritmo vem
// depois, batendo junto com a música (na tela da música).
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import { ExternalLink, Mic, Search, Sparkles, Square, X } from 'lucide-react'
import { sequenciaDoTutorial } from '@/lib/midi'
import type { MusicaTeclado } from '../dados'
import { procurarTutoriais, salvarTutorial, type Video } from '../acoes'
import { gravarMic, transcrever } from './transcrever'

export function Videos({ m, aoSequencia }: { m: MusicaTeclado; aoSequencia: (seq: number[]) => void }) {
  const router = useRouter()
  const [lista, setLista] = useState<Video[] | null>(null)
  const [link, setLink] = useState('')
  const [msg, setMsg] = useState('')
  const [ocupado, iniciar] = useTransition()
  const busca = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${m.titulo} ${m.artista ?? ''} piano tutorial`)}`
  const procurar = () => { setMsg('Procurando tutoriais…'); iniciar(async () => { const r = await procurarTutoriais(m.id); if (r.erro) setMsg(r.erro); else { setLista(r.videos ?? []); setMsg(r.videos?.length ? '' : 'A IA não achou vídeos que existam. Procure direto no YouTube e cole o link.') } }) }
  const usar = (l: string) => iniciar(async () => { const r = await salvarTutorial(m.id, l); setMsg(r.erro ?? ''); if (!r.erro) { setLista(null); setLink(''); router.refresh() } })
  const [escuta, setEscuta] = useState('')
  const parar = useRef(false)
  const ouvir = async () => {
    parar.current = false; setMsg('')
    try {
      const audio = await gravarMic(240, r => setEscuta(`Ouvindo o tutorial… faltam ${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}. Aperte Parar quando acabar.`), parar)
      setEscuta('Tirando as notas… 0%')
      const { meio } = await transcrever(audio, x => setEscuta(`Tirando as notas… ${Math.round(x * 100)}%`), 240, [0.5, 0.3])
      const seq = sequenciaDoTutorial(meio)
      setEscuta('')
      if (seq.length < 4) { setMsg(`Ouvi pouco piano (${meio.length} notas). Aumente o volume e chegue o aparelho perto.`); return }
      setMsg(''); aoSequencia(seq)
    } catch (e) { setEscuta(''); setMsg(`Não deu para ouvir: ${e instanceof Error ? e.message : String(e)}`) }
  }
  const atual = m.tutorial ? `https://www.youtube.com/watch?v=${m.tutorial}` : ''
  return (
    <section className="tk-videos"><h3>YouTube</h3>
      {m.tutorial && <>
        <div className="tk-yt"><iframe src={`https://www.youtube-nocookie.com/embed/${m.tutorial}`} title="Vídeo da música" allow="encrypted-media; picture-in-picture" allowFullScreen /></div>
        <div className="tk-lin">
          <a className="tk-chip" href={atual} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Abrir no YouTube</a>
          <button className="tk-chip" onClick={() => usar('')} disabled={ocupado}><X size={13} /> Tirar o vídeo</button>
        </div>
      </>}
      <div className="tk-lin">
        <button className="botao secundario" onClick={procurar} disabled={ocupado}><Sparkles size={15} />Procurar tutoriais (IA)</button>
        <a className="tk-chip" href={busca} target="_blank" rel="noreferrer"><Search size={13} /> No YouTube</a>
      </div>
      {lista && lista.length > 0 && <div className="tk-yt-lista">{lista.map(v => (
        <div key={v.id} className="tk-yt-item">
          <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" loading="lazy" />
          <span><b>{v.titulo}</b><small>{v.canal}</small></span>
          <a className="tk-ic" href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noreferrer" aria-label="Abrir no YouTube"><ExternalLink size={14} /></a>
          <button className="tk-chip" onClick={() => usar(v.id ? `https://youtu.be/${v.id}` : '')} disabled={ocupado}>Usar</button>
        </div>))}</div>}
      <div className="tk-lin tk-yt-colar">
        <input value={link} onChange={e => setLink(e.target.value)} placeholder="Link de um vídeo (tutorial ou a música original)" inputMode="url" aria-label="Link do YouTube" />
        <button className="tk-chip" onClick={() => usar(link)} disabled={ocupado || !link.trim()}>Usar</button>
      </div>
      <div className="tk-lin">
        {escuta && !escuta.startsWith('Tirando')
          ? <button className="botao" onClick={() => { parar.current = true }}><Square size={14} />Parar</button>
          : <button className="botao" onClick={() => void ouvir()} disabled={!!escuta}><Mic size={15} />Ouvir o tutorial tocando</button>}
      </div>
      {escuta && <p className="tk-dica tk-ouvindo">{escuta}</p>}
      {msg && <p className="tk-erro" role="alert">{msg}</p>}
      <p className="tk-dica">1. Toque o tutorial (de preferência em outro aparelho, como o PC ou a TV, perto deste) e aperte Ouvir. O aparelho tira as notas da mão direita, na ordem, sem o ritmo. 2. Depois, em “Sequência do tutorial”, toque a música e bata qualquer tecla no ritmo do canto: cada toque põe a próxima nota. O áudio não sai do aparelho; à IA vão só o título e o artista, para procurar vídeos.</p>
    </section>
  )
}
