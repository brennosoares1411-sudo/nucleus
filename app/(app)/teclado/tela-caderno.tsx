'use client'
// Sala de teclado · o caderno: página "Hoje" (o que tocar agora) e o índice das músicas. Sem sala 3D (decisão de 18/12).
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Play, Plus } from 'lucide-react'
import { COR_ESTADO, ESTADOS } from '@/lib/teclado'
import { criarExemplo, criarMusica } from './acoes'
import type { ItemLista } from './dados'
import './teclado.css'

const diaLongo = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

export function TelaCaderno({ pronto, erro, musicas, hoje, nova }: { pronto: boolean; erro: string | null; musicas: ItemLista[]; hoje: string; nova: boolean }) {
  const router = useRouter()
  const [criando, setCriando] = useState(nova)
  const [falha, setFalha] = useState('')
  const [ocupado, iniciar] = useTransition()

  if (!pronto) return <div className="tk"><div className="tk-folha"><h1 className="titulo">Teclado</h1><p>Falta rodar a migração <code>0047_teclado.sql</code> no Supabase.</p><p className="tk-dica">{erro}</p></div></div>

  const ultima = musicas[0]
  const parada = musicas.filter(m => m.estado < 3 && m.id !== ultima?.id).at(-1)
  const exemplo = () => iniciar(async () => { const r = await criarExemplo(); if (r.erro) setFalha(r.erro); else if (r.id) router.push('/teclado/' + r.id) })

  return (
    <div className="tk">
      <div className="tk-caderno">
        <section className="tk-pag">
          <span className="tk-data">{diaLongo(hoje)}</span>
          <h1 className="titulo">Hoje</h1>
          {ultima ? <ol className="tk-licao">
            <li><Link href={'/teclado/' + ultima.id}><b>{ultima.titulo}</b><small>continuar de onde parou</small></Link><Link className="tk-play" href={'/teclado/' + ultima.id} aria-label={'Tocar ' + ultima.titulo}><Play size={18} fill="currentColor" /></Link></li>
            {parada && <li><span className="tk-cx" /><Link href={'/teclado/' + parada.id}><b>{parada.titulo}</b><small>faz tempo que não toca · {ESTADOS[parada.estado].toLowerCase()}</small></Link></li>}
          </ol> : <div className="tk-licao-vazia">
            <p>Nenhuma música ainda. Comece pelo exemplo (tem acordes e melodia) ou cole a cifra de uma música sua.</p>
            <button className="botao" onClick={exemplo} disabled={ocupado}><Play size={16} />Brilha, brilha, estrelinha</button>
          </div>}
          {falha && <p className="tk-erro">{falha}</p>}
        </section>
        <section className="tk-pag">
          {criando ? <NovaMusica fechar={() => setCriando(false)} /> : <>
            <h2 className="titulo">Músicas</h2>
            <div className="tk-indice">
              {musicas.map(m => (
                <Link key={m.id} className="tk-item" href={'/teclado/' + m.id}>
                  <b>{m.titulo}{m.artista && <small> · {m.artista}</small>}</b><span className="tk-pontos" />
                  {m.acordes ? <span className="tk-carimbo" style={{ '--ec': COR_ESTADO[m.estado] } as React.CSSProperties}>{ESTADOS[m.estado]}</span> : <span className="tk-falta">falta a cifra</span>}
                </Link>
              ))}
              <button className="tk-item tk-mais" onClick={() => setCriando(true)}><b><Plus size={16} /> música para aprender</b><span className="tk-pontos" /></button>
            </div>
          </>}
        </section>
      </div>
    </div>
  )
}

function NovaMusica({ fechar }: { fechar: () => void }) {
  const router = useRouter()
  const [d, setD] = useState({ titulo: '', artista: '', tom: '', bpm: '90', compasso: '4', cifra: '' })
  const [falha, setFalha] = useState('')
  const [ocupado, iniciar] = useTransition()
  const mudar = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value })
  const enviar = (e: React.FormEvent) => {
    e.preventDefault()
    iniciar(async () => { const r = await criarMusica(d); if (r.erro) setFalha(r.erro); else if (r.id) router.push('/teclado/' + r.id) })
  }
  return (
    <form className="tk-form" onSubmit={enviar}>
      <h2 className="titulo">Nova música</h2>
      <label>Título<input value={d.titulo} onChange={mudar('titulo')} maxLength={120} required autoFocus /></label>
      <label>Artista<input value={d.artista} onChange={mudar('artista')} maxLength={120} /></label>
      <div className="tk-form-lin">
        <label>Tom<input value={d.tom} onChange={mudar('tom')} placeholder="C, Am…" maxLength={4} /></label>
        <label>BPM<input value={d.bpm} onChange={mudar('bpm')} inputMode="decimal" /></label>
        <label>Compasso<select value={d.compasso} onChange={mudar('compasso')}>{[2, 3, 4, 6].map(c => <option key={c} value={c}>{c} tempos</option>)}</select></label>
      </div>
      <label>Cifra<textarea value={d.cifra} onChange={mudar('cifra')} rows={10} placeholder={'Cole do site (acordes na linha de cima da letra) ou em ChordPro:\n[Refrão]\nC          G\nBrilha, brilha…'} /></label>
      <p className="tk-dica">Cada acorde começa durando um compasso. Você acerta o tempo depois, em “Ajustes”.</p>
      {falha && <p className="tk-erro">{falha}</p>}
      <div className="tk-form-lin"><button className="botao" disabled={ocupado}>Criar</button><button type="button" className="botao secundario" onClick={fechar}>Cancelar</button></div>
    </form>
  )
}
