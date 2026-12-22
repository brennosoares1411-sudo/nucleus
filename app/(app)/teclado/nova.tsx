'use client'
// Teclado · música nova: busca pelo nome (catálogo do Spotify, ou o banco de letras LRCLIB sem ele), letra oficial com os
// acordes que a IA sugere; ou a cifra colada de um site.
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Music } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { Painel } from '../base-musica'
import { temLetraEm } from '@/lib/letra-busca'
import { useSom } from '../musica/som'
import { useAoDigitar, useVez } from '../ao-digitar'
import { criarExemplo, criarMusica, criarPelaIA, letrasParaBusca, previaMusica } from './acoes'

type Achado = { titulo: string; artista: string; ano: string | null; capa: string | null; spotify: string | null; letra: boolean }
type Previa = { linhas: number; tom: string; bpm: string; compasso: number }
type FaixaSp = { id: string; name: string; artists: { name: string }[]; album: { release_date?: string; images: { url: string; width: number }[] } }

export function Nova({ fechar }: { fechar: () => void }) {
  const router = useRouter(), sp = useSom(), vez = useVez(), { rodar, ocupado } = useRodar()
  const [q, setQ] = useState(''), [lista, setLista] = useState<Achado[] | null>(null)
  const [sel, setSel] = useState<Achado | null>(null), [previa, setPrevia] = useState<Previa | null>(null), [msg, setMsg] = useState('')
  const [colar, setColar] = useState<null | { titulo: string; artista: string; cifra: string }>(null)

  useAoDigitar(q, async t => {
    const vale = vez()
    const [spot, letras] = await Promise.all([
      sp?.conectado ? sp.api<{ tracks: { items: FaixaSp[] } }>(`/search?type=track&limit=20&q=${encodeURIComponent(t)}`).catch(() => null) : null,
      letrasParaBusca(t),
    ])
    if (!vale()) return
    const ls = letras.achados ?? []
    setLista(spot?.tracks?.items?.length ? spot.tracks.items.map(f => { const artista = f.artists.map(a => a.name).join(', ')
      return { titulo: f.name, artista, ano: f.album.release_date?.slice(0, 4) ?? null, capa: [...f.album.images].sort((a, b) => a.width - b.width).find(i => i.width >= 60)?.url ?? null, spotify: f.id, letra: temLetraEm(ls, f.name, artista) } })
      : ls.map(a => ({ titulo: a.titulo, artista: a.artista, ano: null, capa: null, spotify: null, letra: true })))
  })
  const escolher = (a: Achado) => {
    setSel(a); setPrevia(null); setMsg('Olhando a letra, o tom e o BPM')
    rodar(async () => { const r = await previaMusica({ titulo: a.titulo, artista: a.artista.split(',')[0] }); setMsg(''); if (r.erro) setSel(null); else setPrevia({ linhas: r.linhas ?? 0, tom: r.tom ?? '', bpm: r.bpm ? String(r.bpm) : '', compasso: r.compasso ?? 4 }); return r })
  }
  const criar = () => {
    if (!sel || !previa) return
    setMsg('Encaixando os acordes. Leva uns 20 segundos')
    rodar(async () => { const r = await criarPelaIA({ titulo: sel.titulo, artista: sel.artista.split(',')[0], spotify: sel.spotify, tom: previa.tom || null, bpm: Number(previa.bpm.replace(',', '.')) || null, compasso: previa.compasso }); setMsg(''); if (r.id) router.push(`/teclado/${r.id}${r.comLetra ? '' : '?semletra=1'}`); return r })
  }
  const Voltar = ({ de }: { de: () => void }) => <button className="nm-bt" style={{ alignSelf: 'flex-start' }} onClick={de} disabled={ocupado}><ChevronLeft size={18} />Voltar à busca</button>

  return <Painel titulo="Música nova" fechar={fechar}>
    {colar ? <><Voltar de={() => setColar(null)} />
      <form className="tq-form" onSubmit={e => { e.preventDefault(); rodar(async () => { const r = await criarMusica({ ...colar, tom: '', bpm: '', compasso: '' }); if (r.id) router.push(`/teclado/${r.id}`); return r }) }}>
        <label>Título<input value={colar.titulo} onChange={e => setColar({ ...colar, titulo: e.target.value })} maxLength={120} required autoFocus /></label>
        <label>Artista<input value={colar.artista} onChange={e => setColar({ ...colar, artista: e.target.value })} maxLength={120} /></label>
        <label>Cifra<textarea rows={9} value={colar.cifra} onChange={e => setColar({ ...colar, cifra: e.target.value })} placeholder="Cole aqui, com os acordes em cima da letra" /></label>
        <button className="nm-bt cheio" disabled={ocupado || !colar.titulo.trim()}>Criar</button></form></>
      : sel ? <><Voltar de={() => { setSel(null); setPrevia(null); setMsg('') }} />
        <div className="tq-achado"><Capa a={sel} /><span><b>{sel.titulo}</b><span className="nm-sv nm-pq">{sel.artista}</span></span></div>
        {previa && <><p>{previa.linhas ? 'Achei a letra oficial. A IA encaixa os acordes em cima e você confere depois.' : 'Não achei a letra. Entram só os acordes de cada parte, sugeridos pela IA.'}</p>
          <div className="nm-dois"><label>Tom<input value={previa.tom} onChange={e => setPrevia({ ...previa, tom: e.target.value })} maxLength={4} placeholder="?" /></label><label>BPM<input value={previa.bpm} onChange={e => setPrevia({ ...previa, bpm: e.target.value })} inputMode="decimal" placeholder="90" /></label>
            <label>Tempos<select value={previa.compasso} onChange={e => setPrevia({ ...previa, compasso: Number(e.target.value) })}>{[2, 3, 4, 6].map(c => <option key={c}>{c}</option>)}</select></label></div>
          <button className="nm-bt cheio" onClick={criar} disabled={ocupado}>Criar a música</button></>}
        {msg && <p role="status" className="nm-sv">{msg}</p>}</>
        : <><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Nome da música ou artista" aria-label="Buscar" autoFocus />
          {q.trim().length < 2 ? <p className="nm-sv nm-pq">Busco a letra oficial. Os acordes a IA sugere depois, e você confere.</p> : !lista ? <p className="nm-sv">Buscando</p> : lista.length ? lista.map(a => (
            <button key={(a.spotify ?? '') + a.titulo + a.artista} className="nm-op" onClick={() => escolher(a)}><Capa a={a} /><span className="tq-nome"><b>{a.titulo}</b><span className="nm-sv nm-pq">{a.artista}{a.ano ? `, ${a.ano}` : ''}</span></span>{a.letra && <small>com letra</small>}</button>)) : <p className="nm-sv">Nada encontrado. Tente com o nome do artista.</p>}
          <button className="nm-op" onClick={() => setColar({ titulo: q.trim(), artista: '', cifra: '' })}>Colar uma cifra<small>de um site</small></button>
          <button className="nm-op" disabled={ocupado} onClick={() => rodar(async () => { const r = await criarExemplo(); if (r.id) router.push(`/teclado/${r.id}`); return r })}>Começar com um exemplo<small>Brilha, brilha</small></button></>}
  </Painel>
}
const Capa = ({ a }: { a: Achado }) => a.capa ? <img className="tq-capa" src={a.capa} alt="" loading="lazy" /> : <span className="tq-capa"><Music size={18} /></span>
