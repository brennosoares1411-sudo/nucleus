'use client'
// Estúdio · S9: referências da música (Spotify ou YouTube) com o ponto, etiqueta, nota e o bloco.
// Tocar do ponto: no PC pelo player do Nucleus (Spotify) ou o vídeo embutido (YouTube); no iPhone abre o app.
import { useState } from 'react'
import { ExternalLink, Play, Plus, Trash2, X } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { ETIQUETAS, formatarTempo, lerTempo, linkNoPonto } from '@/lib/estudio-refs'
import type { Bloco, Referencia } from '../../dados'
import { apagarReferencia, novaReferencia } from '../../acoes-refs'
import { useSom } from '../../../musica/som'

export function Referencias({ musicaId, blocos, refs }: { musicaId: string; blocos: Bloco[]; refs: Referencia[] | null }) {
  const { rodar, ocupado, avisar } = useRodar()
  const som = useSom()
  const [d, setD] = useState({ link: '', tempo: '', etiqueta: '', bloco_id: '', nota: '' })
  const [video, setVideo] = useState<Referencia | null>(null)
  if (refs === null) return <div className="est-vazio"><b>Falta um passo</b>Rode a migração <code>0044_estudio_refs.sql</code> no Supabase para as referências.</div>

  const tocar = (r: Referencia) => {
    const pc = matchMedia('(pointer: fine) and (min-width: 900px)').matches
    if (r.fonte === 'youtube' && pc) return setVideo(r)
    if (r.fonte === 'spotify' && som.conectado && som.pc) {
      void som.tocar(`spotify:track:${r.externo}`).then(() => { if (r.tempo) setTimeout(() => void som.ir(r.tempo * 1000), 900) })
      return
    }
    if (r.fonte === 'spotify' && r.tempo) avisar(`Abrindo no Spotify: pule para ${formatarTempo(r.tempo)}.`)
    window.open(linkNoPonto(r), '_blank', 'noopener')
  }
  const enviar = (e: React.FormEvent) => {
    e.preventDefault()
    const t = d.tempo.trim() ? lerTempo(d.tempo) : null
    if (d.tempo.trim() && t == null) return avisar('Tempo como 1:23.')
    rodar(() => novaReferencia(musicaId, { link: d.link, tempo: t, etiqueta: d.etiqueta || null, bloco_id: d.bloco_id || null, nota: d.nota || null }), 'Referência guardada.',
      () => setD({ link: '', tempo: '', etiqueta: '', bloco_id: '', nota: '' }))
  }
  const nomeBloco = (id: string | null) => blocos.find(b => b.id === id)?.nome

  return (
    <section className="painel rf-p">
      <h2 className="est-rot">Referências</h2>
      {refs.length > 0 && <ul className="rf-lista">{refs.map(r => (
        <li key={r.id}>
          {r.capa ? <img src={r.capa} alt="" /> : <span className="rf-capa" />}
          <div className="rf-txt">
            <b>{r.titulo ?? (r.fonte === 'spotify' ? 'Faixa do Spotify' : 'Vídeo do YouTube')}</b>
            <small>{[r.artista, r.etiqueta, nomeBloco(r.bloco_id) && `no ${nomeBloco(r.bloco_id)}`].filter(Boolean).join(' · ')}</small>
            {r.nota && <p>{r.nota}</p>}
          </div>
          <button className="fi-chip" onClick={() => tocar(r)}><Play size={12} /> {formatarTempo(r.tempo)}</button>
          <a className="btn-mes" href={linkNoPonto(r)} target="_blank" rel="noreferrer" aria-label="Abrir no app"><ExternalLink size={14} /></a>
          <button className="btn-mes" aria-label="Apagar a referência" disabled={ocupado} onClick={() => confirm('Apagar esta referência?') && rodar(() => apagarReferencia(r.id), 'Apagada.')}><Trash2 size={14} /></button>
        </li>))}</ul>}
      {video && (
        <div className="rf-video">
          <iframe src={`https://www.youtube-nocookie.com/embed/${video.externo}?autoplay=1&start=${Math.floor(video.tempo)}`} title={video.titulo ?? 'Referência'} allow="autoplay; encrypted-media" allowFullScreen />
          <button className="btn-mes" onClick={() => setVideo(null)} aria-label="Fechar o vídeo"><X size={16} /></button>
        </div>
      )}
      <form className="rf-form" onSubmit={enviar}>
        <input className="mu-in" value={d.link} onChange={e => setD({ ...d, link: e.target.value })} placeholder="Link do Spotify ou do YouTube" inputMode="url" aria-label="Link da referência" required />
        <input className="mu-in est-curto" value={d.tempo} onChange={e => setD({ ...d, tempo: e.target.value })} placeholder="1:23" inputMode="numeric" aria-label="De onde ouvir" />
        <select className="fi-sel" value={d.etiqueta} onChange={e => setD({ ...d, etiqueta: e.target.value })} aria-label="Etiqueta"><option value="">etiqueta</option>{ETIQUETAS.map(x => <option key={x}>{x}</option>)}</select>
        {blocos.length > 0 && <select className="fi-sel" value={d.bloco_id} onChange={e => setD({ ...d, bloco_id: e.target.value })} aria-label="Bloco"><option value="">bloco</option>{blocos.map(b => <option key={b.id} value={b.id}>{b.nome}</option>)}</select>}
        <input className="mu-in" value={d.nota} onChange={e => setD({ ...d, nota: e.target.value })} placeholder="O que ouvir aqui (opcional)" maxLength={1000} aria-label="Nota" />
        <button className="botao secundario" disabled={ocupado || !d.link.trim()}><Plus size={15} /> Referência</button>
      </form>
    </section>
  )
}
