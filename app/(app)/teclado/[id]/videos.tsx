'use client'
// Sala de teclado · YouTube: o Gemini procura tutoriais (só ficam vídeos que existem), você escolhe um (ou cola o link
// da música original) e ele tira um rascunho da melodia ouvindo o vídeo. A melodia entra pendente, para ouvir e salvar.
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { ExternalLink, Search, Sparkles, X } from 'lucide-react'
import type { Nota } from '@/lib/teclado'
import type { MusicaTeclado } from '../dados'
import { melodiaDoVideo, procurarTutoriais, salvarTutorial, type Video } from '../acoes'

export function Videos({ m, aoMelodia }: { m: MusicaTeclado; aoMelodia: (n: Nota[]) => void }) {
  const router = useRouter()
  const [lista, setLista] = useState<Video[] | null>(null)
  const [link, setLink] = useState('')
  const [msg, setMsg] = useState('')
  const [ocupado, iniciar] = useTransition()
  const busca = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${m.titulo} ${m.artista ?? ''} piano tutorial`)}`
  const procurar = () => { setMsg('Procurando tutoriais…'); iniciar(async () => { const r = await procurarTutoriais(m.id); if (r.erro) setMsg(r.erro); else { setLista(r.videos ?? []); setMsg(r.videos?.length ? '' : 'A IA não achou vídeos que existam. Procure direto no YouTube e cole o link.') } }) }
  const usar = (l: string) => iniciar(async () => { const r = await salvarTutorial(m.id, l); setMsg(r.erro ?? ''); if (!r.erro) { setLista(null); setLink(''); router.refresh() } })
  const tirar = (l: string) => { setMsg('A IA está ouvindo o vídeo… pode levar até 1 minuto.'); iniciar(async () => {
    const r = await melodiaDoVideo(m.id, l)
    if (r.erro || !r.melodia) { setMsg(r.erro ?? 'Não deu certo.'); return }
    setMsg(''); aoMelodia(r.melodia)
  }) }
  const atual = m.tutorial ? `https://www.youtube.com/watch?v=${m.tutorial}` : ''
  return (
    <section className="tk-videos"><h3>YouTube</h3>
      {m.tutorial && <>
        <div className="tk-yt"><iframe src={`https://www.youtube-nocookie.com/embed/${m.tutorial}`} title="Vídeo da música" allow="encrypted-media; picture-in-picture" allowFullScreen /></div>
        <div className="tk-lin">
          <button className="botao" onClick={() => tirar(atual)} disabled={ocupado}><Sparkles size={15} />Tirar a melodia deste vídeo</button>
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
        <button className="tk-chip" onClick={() => tirar(link)} disabled={ocupado || !link.trim()}><Sparkles size={13} /> Tirar a melodia</button>
      </div>
      {msg && <p className="tk-dica">{msg}</p>}
      <p className="tk-dica">A IA ouve o vídeo e escreve a melodia nota por nota: é um rascunho e pode errar notas e tempos. Entra pendente, você ouve e decide se salva. Tutorial de piano com a mão direita clara funciona melhor que a gravação original. Vai à IA só o link, o título, o artista e os acordes.</p>
    </section>
  )
}
