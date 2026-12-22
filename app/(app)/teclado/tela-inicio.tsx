'use client'
// Teclado · o início: continuar a música de agora, aprender outra e os exercícios.
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Pencil, Play, Plus } from 'lucide-react'
import { cor } from '../base-musica'
import { acordeFinal, linhaDoTempo, toques } from '@/lib/teclado'
import type { ItemLista } from './dados'
import { faixaDeTeclas, Teclas, type Acesa } from './[id]/teclas'
import { Nova } from './nova'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const estado = (m: ItemLista) => m.semCifra ? 'Falta a cifra' : m.sei || m.feitas === m.partes ? 'Sei tocar' : m.feitas ? `${m.feitas} de ${m.partes} partes` : m.conferido ? 'Começar' : 'Acordes a conferir'
const minutosTexto = (m: number) => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`

export function TelaInicio({ pronto, musicas, minutos, nova }: { pronto: boolean; musicas: ItemLista[]; minutos: number; nova: boolean }) {
  const [busca, setBusca] = useState(''), [abrir, setAbrir] = useState(false)
  useEffect(() => { if (nova) { setAbrir(pronto); window.history.replaceState(null, '', '/teclado') } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const b = norm(busca.trim()), vistas = musicas.filter(m => !b || norm(`${m.titulo} ${m.artista ?? ''}`).includes(b))
  const u = musicas[0]
  const teclas = useMemo(() => {
    const ns = u?.primeiro ? toques(linhaDoTempo([acordeFinal(u.primeiro, 0, false)], [4]), [], { modo: 'acordes', nivel: 1, arpejo: false, comAcordes: true, transp: 0, facil: false, porCompasso: 4 }) : []
    return { ns, faixa: faixaDeTeclas(ns.map(t => t.n), 17), acesas: new Map<number, Acesa>(ns.map(t => [t.n, { mao: 'd', dedo: t.dedo }])) }
  }, [u?.primeiro])
  const painel = abrir && <Nova fechar={() => setAbrir(false)} />
  if (!u) return (
    <main className="nm" data-faixa="teclado"><div className="nm-pg"><div className="nm-vazio"><h1 className="titulo">Teclado</h1>
      {pronto ? <><p>Escolha uma música. Eu divido em partes, mostro as teclas e espero você.</p>
        <div className="nm-acts"><button className="nm-bt cheio" onClick={() => setAbrir(true)}>Escolher a primeira música</button><Link className="nm-bt" href="/teclado/exercicios">Exercícios</Link></div></>
        : <p>Falta rodar a migração 0047_teclado.sql no Supabase.</p>}</div></div>{painel}</main>)
  return (
    <main className="nm" data-faixa="teclado">
      <div className="nm-pg"><div className="nm-ini">
        <section className="nm-hero"><div className="nm-agora nm-cor tq-agora" style={cor(u.cor)}>
          <div><p className="nm-sv" style={{ fontWeight: 650 }}>{u.semCifra ? 'Falta a cifra' : u.agora ? `Agora: ${u.agora}` : 'Tocar de novo'}</p><h2 className="titulo">{u.titulo}</h2></div>
          <div className="nm-acts"><Link className="nm-bt cheio" href={`/teclado/${u.id}`}><Play size={19} fill="currentColor" />Continuar</Link>
            <span className="nm-pq">{!u.semCifra && u.partes > 1 && <>{u.feitas} de {u.partes} partes prontas<br /></>}{minutos > 0 && <span className="nm-sv">{minutosTexto(minutos)} nos últimos 7 dias</span>}</span></div>
          <Teclas lo={teclas.faixa[0]} hi={teclas.faixa[1]} acesas={teclas.acesas} />
        </div></section>
        <section className="nm-todas">
          <div className="top"><h1 className="titulo">Aprender</h1><button className="nm-bt cheio" onClick={() => setAbrir(true)}><Plus size={18} />Música</button></div>
          {musicas.length > 5 && <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Música ou artista" aria-label="Buscar música" />}
          <div className="nm-chs"><Link className="nm-bt" href="/teclado/exercicios">Exercícios</Link></div>
          <ul className="nm-lista nm-rola">{vistas.map(m => <li key={m.id}><Link className="nm-lin" href={`/teclado/${m.id}`} style={cor(m.cor)}>
            <span className={'nm-bola' + (m.semCifra ? '' : ' p')}>{m.semCifra ? <Pencil size={18} /> : <Play size={18} />}</span><span className="x"><b>{m.titulo}</b><span>{m.artista ?? 'Sem artista'}</span></span><em>{estado(m)}</em></Link></li>)}
            {!vistas.length && <li className="nm-sv" style={{ padding: '20px 0' }}>Nenhuma música com isso.</li>}</ul>
        </section>
      </div></div>{painel}
    </main>
  )
}
