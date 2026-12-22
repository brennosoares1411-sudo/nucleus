'use client'
// Estúdio · Biblioteca: todas as músicas em capas ou lista, com busca, status, projeto e ordem.
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FileUp, LayoutGrid, List, Pause, Play } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { cor } from '../base-musica'
import { corDe } from '@/lib/cor-musica'
import { quando, STATUS, type StatusMusica } from '@/lib/estudio'
import type { ItemFila } from '@/lib/fila-audio'
import { virarMusica } from './acoes-fitas'
import { Capa, Estrelas, ficha, Selo, useOuvir } from './comuns'
import type { Linha, Projeto } from './dados'
import { ouvirFila } from './fila'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const ORDENS = { recentes: 'Mais recentes', az: 'A a Z', nota: 'Melhor nota' }
type Pref = { status: StatusMusica | ''; projeto: string; ordem: keyof typeof ORDENS; lista: boolean }
const PADRAO: Pref = { status: '', projeto: '', ordem: 'recentes', lista: false }

export function Biblioteca({ linhas: doBanco, projetos, hoje, fita }: { linhas: Linha[]; projetos: Projeto[]; hoje: string; fita: string | null }) {
  const router = useRouter(), { rodar, ocupado, avisar } = useRodar()
  const [fila, setFila] = useState<ItemFila[]>([])
  useEffect(() => ouvirFila(e => setFila(e.itens)), [])
  const [busca, setBusca] = useState(''), [f, setF] = useState(PADRAO)
  useEffect(() => { try { setF({ ...PADRAO, ...JSON.parse(localStorage.getItem('estudio-biblioteca') ?? '{}'), status: '', projeto: '' }) } catch { /* padrão */ } }, [])
  const muda = (m: Partial<Pref>) => { const n = { ...f, ...m }; setF(n); try { localStorage.setItem('estudio-biblioteca', JSON.stringify({ ordem: n.ordem, lista: n.lista })) } catch { /* sem armazenamento */ } }
  // o que foi gravado e ainda não chegou ao banco já aparece
  const linhas = useMemo(() => {
    const tem = new Set(doBanco.flatMap(l => [l.id, l.audio?.id]))
    const locais = fila.filter(i => (i.nova || !i.musica_id) && !i.papel && !tem.has(i.id) && !tem.has(i.musica_id ?? undefined)).map((i): Linha => ({ id: i.musica_id ?? i.id, solta: !i.nova, titulo: i.titulo,
      cor: corDe({ id: i.musica_id ?? i.id }), projeto_id: null, ordem: 0, letra: '', em: i.criada_em, status: 'ideia', estrelas: 0, tom: null, bpm: null, audio: { id: i.id, titulo: i.titulo, duracao: i.duracao, drive_id: null } }))
    return [...locais, ...doBanco].sort((a, b) => b.em.localeCompare(a.em))
  }, [doBanco, fila])
  const b = norm(busca.trim())
  const vistas = linhas.filter(l => (f.status ? l.status === f.status : l.status !== 'arquivada' || Boolean(b)) && (!f.projeto || l.projeto_id === f.projeto) && (!b || norm(l.titulo).includes(b) || norm(l.letra).includes(b)))
  if (f.ordem === 'az') vistas.sort((x, y) => x.titulo.localeCompare(y.titulo, 'pt')); else if (f.ordem === 'nota') vistas.sort((x, y) => y.estrelas - x.estrelas)
  const som = useOuvir(avisar), local = (l: Linha) => fila.some(i => i.etapa === 'registrar' && (i.musica_id ?? i.id) === l.id)
  const abrir = (l: Linha) => {
    if (local(l)) return avisar('Esta gravação abre quando chegar ao Nucleus. Ela está guardada no aparelho.')
    if (!l.solta) return router.push(`/estudio/musica/${l.id}`)
    rodar(async () => { const r = await virarMusica(l.id); if (r.musica) router.push(`/estudio/musica/${r.musica}`); return r })
  }
  const feito = useRef(false)
  useEffect(() => { if (!fita || feito.current) return; feito.current = true; window.history.replaceState(null, '', '/estudio'); const l = doBanco.find(x => x.solta && x.id === fita); if (l) abrir(l) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!linhas.length) return <div className="nm-vazio"><h2 className="titulo">Nenhuma música ainda</h2><p>Grave uma ideia no celular ou comece por um verso. Qualquer uma das duas já vira uma música.</p><Link href="/estudio/importar" className="nm-bt">Importar conversa do WhatsApp</Link></div>
  const nomeProj = new Map(projetos.map(p => [p.id, p.nome]))
  const sub = (l: Linha) => [ficha(l), l.projeto_id && nomeProj.get(l.projeto_id)].filter(Boolean).join(', ') || (local(l) ? 'No aparelho' : quando(l.em, hoje))
  const botao = (l: Linha) => l.audio && <button className="el-ouve" onClick={() => som.ouvir(l.audio)} aria-label={`${som.tocando(l.audio) ? 'Pausar' : 'Ouvir'} ${l.titulo}`}>{som.tocando(l.audio) ? <Pause size={18} /> : <Play size={18} />}</button>
  return <>
    <div className="el-filt">
      <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Título ou letra" aria-label="Buscar música" />
      <button className="nm-bt" aria-pressed={!f.status} onClick={() => muda({ status: '' })}>Todas</button>
      {(Object.keys(STATUS) as StatusMusica[]).map(k => <button key={k} className="nm-bt" aria-pressed={f.status === k} onClick={() => muda({ status: f.status === k ? '' : k })}>{STATUS[k][0]}</button>)}
      {projetos.length > 0 && <select value={f.projeto} onChange={e => muda({ projeto: e.target.value })} aria-label="Projeto"><option value="">Todos os projetos</option>{projetos.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>}
      <select value={f.ordem} onChange={e => muda({ ordem: e.target.value as Pref['ordem'] })} aria-label="Ordem">{Object.entries(ORDENS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
      <Link href="/estudio/importar" className="nm-ic" aria-label="Importar conversa do WhatsApp" title="Importar conversa do WhatsApp"><FileUp size={20} /></Link>
      <button className="nm-ic" onClick={() => muda({ lista: !f.lista })} aria-label={f.lista ? 'Ver em capas' : 'Ver em lista'}>{f.lista ? <LayoutGrid size={20} /> : <List size={20} />}</button>
    </div>
    <div className="nm-rola el-cresce">
      {!vistas.length ? <p className="nm-sv" style={{ padding: 24 }}>{b ? 'Nenhuma música com isso.' : 'Nenhuma música com esse filtro.'}</p>
        : f.lista ? <ul className="el-lista">{vistas.map(l => <li key={l.id} className="el-lin" style={cor(l.cor)}><span className="el-mini-capa"><Capa id={l.id} />{botao(l)}</span><button className="x" onClick={() => abrir(l)} disabled={ocupado}><b>{l.titulo}</b><span>{sub(l)}</span></button>{l.estrelas > 0 && <span className="el-pc"><Estrelas n={l.estrelas} /></span>}<Selo s={l.status} /></li>)}</ul>
          : <ul className="el-grade">{vistas.map(l => <li key={l.id} style={cor(l.cor)}><button className="el-mc" onClick={() => abrir(l)} disabled={ocupado}><Capa id={l.id}><Selo s={l.status} /></Capa><b>{l.titulo}</b><span>{sub(l)}</span>{l.estrelas > 0 && <Estrelas n={l.estrelas} />}</button>{botao(l)}</li>)}</ul>}
    </div>
    {som.no}
  </>
}
