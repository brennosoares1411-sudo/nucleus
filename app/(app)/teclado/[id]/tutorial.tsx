'use client'
// Teclado · o tutorial da música no YouTube: o que você guardou, o que a IA acha (só vídeos que existem) ou um link.
import { useState } from 'react'
import Link from 'next/link'
import { useRodar } from '../../mundo-comum'
import type { MusicaTeclado } from '../dados'
import type { Video } from '@/lib/youtube-video'
import { procurarTutoriais, salvarTutorial } from '../acoes'

export function Tutorial({ m }: { m: MusicaTeclado }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [atual, setAtual] = useState(m.tutorial), [lista, setLista] = useState<Video[] | null>(null), [link, setLink] = useState('')
  const usar = (l: string, id: string | null) => rodar(() => salvarTutorial(m.id, l), undefined, () => { setAtual(id); setLista(null); setLink('') })
  return <>
    {atual && m.aula?.video !== atual && <Link className="nm-bt cheio" href={`/teclado?link=${atual}`}>Montar uma aula deste vídeo</Link>}
    {atual ? <><div className="tq-video"><iframe src={`https://www.youtube-nocookie.com/embed/${atual}`} title="Tutorial da música" allow="encrypted-media; picture-in-picture" allowFullScreen /></div>
      <a className="nm-op" href={`https://www.youtube.com/watch?v=${atual}`} target="_blank" rel="noreferrer">Abrir no YouTube</a><button className="nm-op" disabled={ocupado} onClick={() => usar('', null)}>Tirar este vídeo</button></>
      : <p>Guarde um vídeo que ensina a música, para ver aqui.</p>}
    <button className="nm-bt cheio" disabled={ocupado} onClick={() => rodar(async () => { const r = await procurarTutoriais(m.titulo, m.artista); if (r.videos) { setLista(r.videos); if (!r.videos.length) avisar('A IA não achou vídeos. Procure no YouTube e cole o link.') } return r })}>{ocupado ? 'Procurando' : atual ? 'Procurar outro' : 'Procurar com a IA'}</button>
    {lista?.map(v => <div key={v.id} className="nm-cartao"><div className="l"><img className="tq-mini" src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" loading="lazy" /><span className="x"><b>{v.titulo}</b><br /><span className="nm-sv nm-pq">{v.canal}</span></span></div>
      <div className="nm-ops"><button className="nm-bt" disabled={ocupado} onClick={() => usar(`https://youtu.be/${v.id}`, v.id)}>Guardar este</button><a className="nm-bt" href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noreferrer">Ver no YouTube</a></div></div>)}
    <a className="nm-op" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${m.titulo} ${m.artista ?? ''} piano tutorial`)}`} target="_blank" rel="noreferrer">Procurar direto no YouTube</a>
    <form className="tq-form" onSubmit={e => { e.preventDefault(); usar(link, link.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/)?.[1] ?? null) }}><input value={link} onChange={e => setLink(e.target.value)} placeholder="Ou cole o link de um vídeo" inputMode="url" aria-label="Link do YouTube" />{link.trim() && <button className="nm-bt" disabled={ocupado}>Guardar</button>}</form>
    <p className="nm-sv nm-pq">À IA vão só o título e o artista.</p>
  </>
}
