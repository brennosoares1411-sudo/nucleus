'use client'
// Sala de teclado · buscar qualquer música enquanto digita: catálogo do Spotify (capa, artista, ano), marcando as que
// têm letra no LRCLIB; sem Spotify conectado, a busca do próprio LRCLIB. Ao escolher, uma prévia (letra? tom, BPM)
// e "Criar": letra oficial + acordes da IA em cima, já ligada à faixa do Spotify.
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { ArrowLeft, Check, Music, Search, Sparkles, X } from 'lucide-react'
import { temLetraEm } from '@/lib/letra-busca'
import { useSom } from '../musica/som'
import { useAoDigitar, useVez } from '../ao-digitar'
import { criarPelaIA, letrasParaBusca, previaMusica } from './acoes'

type Achado = { titulo: string; artista: string; ano: string | null; capa: string | null; spotify: string | null; letra: boolean }
type Previa = { linhas: number; tom: string; bpm: string; compasso: number }
type FaixaSp = { id: string; name: string; artists: { name: string }[]; album: { release_date?: string; images: { url: string; width: number }[] } }

export function PedirIA({ fechar }: { fechar: () => void }) {
  const router = useRouter()
  const sp = useSom()
  const [q, setQ] = useState('')
  const [lista, setLista] = useState<Achado[] | null>(null)
  const [buscando, setBuscando] = useState(false)
  const [escolhida, setEscolhida] = useState<Achado | null>(null)
  const [previa, setPrevia] = useState<Previa | null>(null)
  const [msg, setMsg] = useState('')
  const [ocupado, iniciar] = useTransition()
  const vez = useVez()

  useAoDigitar(q, async t => {
    const vale = vez()
    setBuscando(true); setMsg('')
    const [spot, letras] = await Promise.all([
      sp?.conectado ? sp.api<{ tracks: { items: FaixaSp[] } }>(`/search?type=track&limit=20&q=${encodeURIComponent(t)}`).catch(() => null) : null,
      letrasParaBusca(t),
    ])
    if (!vale()) return
    const ls = letras.achados ?? []
    const itens: Achado[] = spot?.tracks?.items?.length
      ? spot.tracks.items.map(f => {
        const artista = f.artists.map(a => a.name).join(', ')
        const capa = [...f.album.images].sort((a, b) => a.width - b.width).find(i => i.width >= 60)?.url ?? null
        return { titulo: f.name, artista, ano: f.album.release_date?.slice(0, 4) ?? null, capa, spotify: f.id, letra: temLetraEm(ls, f.name, artista) }
      })
      : ls.map(a => ({ titulo: a.titulo, artista: a.artista, ano: null, capa: null, spotify: null, letra: true }))
    setLista(itens); setBuscando(false)
    if (!itens.length) setMsg('Nada encontrado. Tente o nome do artista junto.')
  })

  const escolher = (a: Achado) => {
    setEscolhida(a); setPrevia(null); setMsg('Olhando a letra, o tom e o BPM…')
    iniciar(async () => {
      const r = await previaMusica({ titulo: a.titulo, artista: a.artista.split(',')[0] })
      if (r.erro) { setMsg(r.erro); return }
      setMsg(''); setPrevia({ linhas: r.linhas ?? 0, tom: r.tom ?? '', bpm: r.bpm ? String(r.bpm) : '', compasso: r.compasso ?? 4 })
    })
  }
  const criar = () => {
    if (!escolhida || !previa) return
    setMsg(previa.linhas ? 'Encaixando os acordes na letra… (uns 20 segundos)' : 'Montando os acordes… (uns 15 segundos)')
    iniciar(async () => {
      const r = await criarPelaIA({ titulo: escolhida.titulo, artista: escolhida.artista.split(',')[0], spotify: escolhida.spotify,
        tom: previa.tom || null, bpm: Number(previa.bpm.replace(',', '.')) || null, compasso: previa.compasso })
      if (r.erro || !r.id) { setMsg(r.erro ?? 'Não deu certo.'); return }
      router.push(`/teclado/${r.id}${r.comLetra ? '' : '?semletra=1'}`)
    })
  }

  if (escolhida) return (
    <div className="tk-nova tk-pedir">
      <button className="tk-chip" onClick={() => { setEscolhida(null); setPrevia(null); setMsg('') }} disabled={ocupado}><ArrowLeft size={13} /> Voltar à busca</button>
      <div className="tk-prev">
        {escolhida.capa ? <img src={escolhida.capa} alt="" /> : <span className="tk-prev-capa"><Music size={28} /></span>}
        <div><h2 className="titulo">{escolhida.titulo}</h2><p>{escolhida.artista}{escolhida.ano ? ` · ${escolhida.ano}` : ''}</p></div>
      </div>
      {previa && <>
        <p className={'tk-prev-letra' + (previa.linhas ? ' ok' : '')}>{previa.linhas ? <><Check size={15} /> Letra encontrada ({previa.linhas} linhas). A IA encaixa os acordes em cima.</> : 'Sem letra no banco: entram só os acordes por seção.'}</p>
        <div className="tk-form-lin">
          <label>Tom<input value={previa.tom} onChange={e => setPrevia({ ...previa, tom: e.target.value })} maxLength={4} placeholder="?" /></label>
          <label>BPM<input value={previa.bpm} onChange={e => setPrevia({ ...previa, bpm: e.target.value })} inputMode="decimal" placeholder="90" /></label>
          <label>Compasso<select value={previa.compasso} onChange={e => setPrevia({ ...previa, compasso: Number(e.target.value) })}>{[2, 3, 4, 6].map(c => <option key={c} value={c}>{c} tempos</option>)}</select></label>
        </div>
        <p className="tk-dica">Tom e BPM são palpite da IA: confira se souber. {escolhida.spotify ? 'A faixa do Spotify já fica ligada para tocar junto.' : ''}</p>
        <button className="botao" onClick={criar} disabled={ocupado}><Sparkles size={15} />Criar a música</button>
      </>}
      {msg && <p className="tk-dica">{msg}</p>}
    </div>
  )

  return (
    <div className="tk-nova tk-pedir">
      <div className="tk-lin tk-pedir-topo">
        <label className="tk-pedir-in"><Search size={16} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Música ou artista" aria-label="Buscar música" autoFocus /></label>
        <button type="button" className="tk-ic" onClick={fechar} aria-label="Fechar"><X size={16} /></button>
      </div>
      {!sp?.conectado && <p className="tk-dica">Conecte o Spotify em Música para ver o catálogo completo com capas. Sem ele, a busca mostra só músicas com letra.</p>}
      {buscando && !lista && <p className="tk-dica">Buscando…</p>}
      {lista && lista.length > 0 && <div className={'tk-cands' + (buscando ? ' tk-esmaece' : '')}>{lista.map(a => (
        <button key={(a.spotify ?? '') + a.titulo + a.artista} className="tk-cand" onClick={() => escolher(a)}>
          {a.capa ? <img src={a.capa} alt="" loading="lazy" /> : <span className="tk-cand-capa"><Music size={16} /></span>}
          <span><b>{a.titulo}</b><small>{a.artista}{a.ano ? ` · ${a.ano}` : ''}</small></span>
          {a.letra && <span className="tk-tag-letra">letra</span>}
        </button>))}</div>}
      {msg && <p className="tk-dica">{msg}</p>}
    </div>
  )
}
