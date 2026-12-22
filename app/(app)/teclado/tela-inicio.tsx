'use client'
// Teclado · o início: peça uma música (link do YouTube ou nome), continue a de agora ou escolha outra aula.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, LoaderCircle, Play } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { cor } from '../base-musica'
import { Capa } from '../estudio/comuns'
import { lerLinkRef } from '@/lib/estudio-refs'
import type { Video } from '@/lib/youtube-video'
import { apagarMusica, criarExemplo, procurarTutoriais } from './acoes'
import { criarAula } from './acoes-aula'
import { lerParteDuasVezes } from './ler-parte'
import type { ItemLista } from './dados'
import { Nova } from './nova'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const minutosTexto = (m: number) => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`
const pct = (m: ItemLista) => Math.round(m.partes.reduce((s: number, x) => s + x, 0) / (m.partes.length * 2) * 100)
const Barras = ({ m }: { m: ItemLista }) => <span className="tq-prog" role="img" aria-label={`${pct(m)}% pronta`}>{m.partes.map((x, i) => <i key={i} className={['', 'm', 'f'][x]} />)}</span>

type Montagem = { escolher?: Video[]; id?: string; titulo?: string; partes?: string[]; feitas: string[]; falhas: string[]; erro?: string; link?: string; procurando?: boolean }

export function TelaInicio({ pronto, musicas, minutos, nova, link }: { pronto: boolean; musicas: ItemLista[]; minutos: number; nova: boolean; link: string | null }) {
  const router = useRouter(), { rodar, ocupado } = useRodar()
  const [q, setQ] = useState(''), [busca, setBusca] = useState(''), [abrir, setAbrir] = useState(nova && pronto), [monta, setMonta] = useState<Montagem | null>(null)
  const vez = useRef(0), criada = useRef<string | null>(null), campo = useRef<HTMLInputElement>(null)

  const montar = async (l: string) => {
    const minha = ++vez.current, vale = () => minha === vez.current
    criada.current = null; setMonta({ feitas: [], falhas: [], link: l })
    const r = await criarAula(l)
    if (!vale()) { if (r.id) void apagarMusica(r.id); return }
    if (r.erro || !r.id || !r.partes) return setMonta({ feitas: [], falhas: [], link: l, erro: r.erro ?? 'Não deu certo. Tente de novo.' })
    const { id, titulo, partes } = r, feitas: string[] = [], falhas: string[] = []
    criada.current = id
    setMonta({ id, titulo, partes, feitas, falhas })
    let erro = ''
    for (const p of partes) {
      const x = await lerParteDuasVezes(id, p)
      if (!vale()) return
      if (x.erro) { falhas.push(p); erro = x.erro; if (/limite|0056/.test(x.erro)) break } else feitas.push(p)
      setMonta({ id, titulo, partes, feitas: [...feitas], falhas: [...falhas] })
    }
    if (feitas.length) router.push(`/teclado/${id}`)
    else setMonta({ id, titulo, partes, feitas, falhas, erro: erro || 'Não consegui ler as notas deste vídeo.', link: l })
  }
  const cancelar = () => {
    vez.current++; const id = criada.current; criada.current = null; setMonta(null)
    if (id) void apagarMusica(id)
  }
  const comecar = (id: string) => { vez.current++; router.push(`/teclado/${id}`) }
  const pedir = async (t: string) => {
    if (lerLinkRef(t)?.fonte === 'youtube') return montar(t)
    if (/^https?:/i.test(t)) return setMonta({ feitas: [], falhas: [], erro: 'Este link não é de um vídeo do YouTube.' })
    const minha = ++vez.current
    setMonta({ feitas: [], falhas: [], procurando: true })
    const r = await procurarTutoriais(t, null)
    if (minha !== vez.current) return
    setMonta(r.erro ? { feitas: [], falhas: [], erro: r.erro } : { feitas: [], falhas: [], escolher: r.videos ?? [] })
  }
  const comLink = useRef(link)
  useEffect(() => {
    if (nova || link) window.history.replaceState(null, '', '/teclado')
    const l = comLink.current; comLink.current = null
    if (l && pronto) void pedir(/^[\w-]{11}$/.test(l) ? `https://youtu.be/${l}` : l)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (monta) return <main className="nm" data-faixa="teclado"><div className="nm-pg"><div className="tq-monta">
    {monta.erro ? <><h1 className="titulo">Não deu certo</h1><p role="alert">{monta.erro}</p>
      <div className="nm-ops">{monta.link && <button className="nm-bt cheio" onClick={() => { const l = monta.link!; cancelar(); void montar(l) }}>Tentar de novo</button>}{monta.id && <Link className="nm-bt" href={`/teclado/${monta.id}`}>Abrir assim mesmo</Link>}<button className="nm-bt" onClick={cancelar}>Voltar</button></div></>
      : monta.escolher ? <><h1 className="titulo">Qual vídeo?</h1>
        {monta.escolher.map(v => <button key={v.id} className="tq-video-op" onClick={() => void montar(`https://youtu.be/${v.id}`)}><img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" loading="lazy" /><span><b>{v.titulo}</b><span className="nm-sv nm-pq">{v.canal}</span></span></button>)}
        {!monta.escolher.length && <p>Não achei vídeos com esse nome. Procure no YouTube e cole o link aqui.</p>}
        <div className="nm-ops"><button className="nm-bt" onClick={cancelar}>Voltar</button><a className="nm-bt" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${q} piano tutorial`)}`} target="_blank" rel="noreferrer">Procurar no YouTube</a></div></>
      : <><h1 className="titulo">{monta.procurando ? 'Procurando vídeos' : monta.titulo ?? 'Montando sua aula'}</h1>
        {!monta.procurando && <ul role="status">{!monta.partes ? <li><LoaderCircle size={20} className="gira" />Assistindo ao vídeo e achando as partes</li>
          : <><li className="ok"><Check size={20} />{monta.partes.length} {monta.partes.length === 1 ? 'parte achada' : 'partes achadas'}</li>{monta.partes.map((p, i) => { const ja = monta.feitas.includes(p), ruim = monta.falhas.includes(p), agora = i === monta.feitas.length + monta.falhas.length
            return <li key={p} className={ja ? 'ok' : undefined}>{ja ? <Check size={20} /> : agora ? <LoaderCircle size={20} className="gira" /> : <i />}{ruim ? `${p}: não consegui, dá para tentar depois` : `${p}: acordes, melodia e explicação`}</li> })}</>}</ul>}
        <p className="nm-sv nm-pq">{monta.procurando ? 'À IA vai só o nome que você escreveu.' : 'Pode levar alguns minutos. À IA vai só o link público do vídeo.'}</p>
        <div className="nm-ops">{monta.id && monta.feitas.length > 0 && <button className="nm-bt cheio" onClick={() => comecar(monta.id!)}>Começar já</button>}<button className="nm-bt" onClick={cancelar}>Cancelar</button></div></>}
  </div></div></main>

  const b = norm(busca.trim()), vistas = musicas.filter(m => !b || norm(`${m.titulo} ${m.artista ?? ''}`).includes(b)), u = musicas[0]
  return (
    <main className="nm" data-faixa="teclado">
      <div className="nm-pg nm-rola">
        <div className="tq-pede"><h1 className="titulo">Que música você quer aprender?</h1>
          <form onSubmit={e => { e.preventDefault(); const t = q.trim(); if (t) void pedir(t); else campo.current?.focus() }}><input ref={campo} value={q} onChange={e => setQ(e.target.value)} placeholder="Link do YouTube ou nome da música" aria-label="Link do YouTube ou nome da música" autoComplete="off" maxLength={300} /><button className="nm-bt" disabled={!pronto}>Montar aula</button></form>
          <p>{pronto ? <><button onClick={() => setAbrir(true)}>Aprender pela cifra</button><Link href="/teclado/exercicios">Exercícios</Link>{!u && <button disabled={ocupado} onClick={() => rodar(async () => { const r = await criarExemplo(); if (r.id) router.push(`/teclado/${r.id}`); return r })}>Ver um exemplo</button>}</> : 'Falta rodar a migração 0047_teclado.sql no Supabase.'}</p></div>
        {u ? <div className="tq-dois">
          <section className="tq-cont nm-cor" style={cor(u.cor)}><div><p style={{ fontWeight: 650 }}>Continuar</p><h2 className="titulo">{u.titulo}</h2><p>{u.semCifra ? 'Faltam as notas' : u.agora ?? (u.sei ? 'Você já sabe tocar' : 'A música inteira')}</p></div><Barras m={u} />
            <div className="nm-ops"><Link className="nm-bt cheio" href={`/teclado/${u.id}`}><Play size={19} fill="currentColor" />Tocar agora</Link>{minutos > 0 && <span className="nm-pq nm-sv">{minutosTexto(minutos)} nos últimos 7 dias</span>}</div></section>
          <section><h2>Suas aulas</h2>{musicas.length > 6 && <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Música ou artista" aria-label="Buscar aula" />}
            <ul>{vistas.map(m => <li key={m.id}><Link className="tq-lin" href={`/teclado/${m.id}`} style={cor(m.cor)}><span className="tq-capinha"><Capa id={m.id} /></span><span className="x"><b>{m.titulo}</b><span className="nm-sv nm-pq">{m.semCifra ? 'Faltam as notas' : m.artista ?? 'Sem artista'}</span><Barras m={m} /></span><b className="nm-num nm-pq">{pct(m)}%</b></Link></li>)}{!vistas.length && <li className="nm-sv">Nenhuma aula com isso.</li>}</ul></section>
        </div> : <div className="nm-vazio" style={{ justifyContent: 'flex-start' }}><p>Cole um link acima. A aula aparece aqui, dividida em partes, com acordes, melodia e explicação.</p></div>}
      </div>
      {abrir && <Nova fechar={() => setAbrir(false)} />}
    </main>
  )
}
