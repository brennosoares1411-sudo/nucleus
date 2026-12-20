'use client'
// Diário: Dias (uma página por dia, rolando para trás) e Linha do tempo (um capítulo por mês); rolo, retrospectiva e livro no menu. O endereço (?d=, ?aba=) é o estado,
// trocado no navegador sem ir ao servidor, para funcionar sem internet.
import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Eye, EyeOff, Images, MoreHorizontal, Search, Sparkles } from 'lucide-react'
import { Topo } from '../topo'
import { agoraDoDiario, HUMORES, retrospectiva, semMarcas, trecho, type Dia, type Registro } from '@/lib/diario'
import { linhas, useLoja } from '@/lib/loja'
import { Caderno, Foto, Selo } from './comum'
import { Livro } from './livro'
import { Rolo } from './rolo'
import { RetroExtras } from './retro-extras'
import { Dias, MESES } from './dias'
import { LinhaDoTempo } from './tempo'
import '../caderno.css'
import './diario.css'

const curto = (d: string) => `${Number(d.slice(8))} ${MESES[Number(d.slice(5, 7)) - 1].slice(0, 3)}`
const irPara = (q: string) => { window.history.pushState(null, '', `/diario${q}`); scrollTo(0, 0) }

export function TelaDiario() {
  const { pronto } = useLoja()
  const q = useSearchParams()
  const [busca, setBusca] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)
  const [oculto, setOculto] = useState(false)
  useEffect(() => setOculto(localStorage.getItem('diario-ocultar-dia') === '1'), [])
  const ocultar = () => { localStorage.setItem('diario-ocultar-dia', oculto ? '0' : '1'); setOculto(!oculto); setMenu(false) }
  const hoje = agoraDoDiario().data
  const pedido = /^\d{4}-\d{2}-\d{2}$/.test(q.get('d') ?? '') ? q.get('d')! : hoje
  const dia = pedido > hoje ? hoje : pedido
  const bruto = q.get('aba') === 'calendario' ? 'tempo' : q.get('aba') ?? 'dias'
  const aba = (['tempo', 'retro', 'livro', 'rolo'] as const).find(a => a === bruto) ?? 'dias'
  const abaTopo = aba === 'tempo' || aba === 'dias' ? aba : undefined
  const ir = (x: string) => { setBusca(null); setMenu(false); irPara(x) }

  return (
    <main className="diario dr" data-aba={busca == null ? aba : 'busca'} style={{ '--cor': 'var(--eu)' } as React.CSSProperties}>
      <Topo icone={BookOpen} titulo="Diário"
        acoes={<>
          <Selo />
          <label className="btn-ic dr-data" title="Ir para um dia"><CalendarDays size={18} />
            <input type="date" max={hoje} value={dia} onChange={e => e.target.value && ir(`?d=${e.target.value}`)} aria-label="Ir para um dia" /></label>
          <button className="btn-ic" aria-label="Buscar no diário" aria-pressed={busca != null} onClick={() => setBusca(busca == null ? '' : null)}><Search size={18} /></button>
          <div className="dr-mais">
            <button className="btn-ic" aria-label="Mais" aria-expanded={menu} onClick={() => setMenu(!menu)}><MoreHorizontal size={18} /></button>
            {menu && <div className="dr-menu" role="menu">
              <button role="menuitem" onClick={() => ir('?aba=rolo')}><Images size={16} />Rolo de fotos</button>
              <button role="menuitem" onClick={() => ir('?aba=retro')}><Sparkles size={16} />Retrospectiva do ano</button>
              <button role="menuitem" onClick={() => ir('?aba=livro')}><BookOpen size={16} />Livro do diário</button>
              <button role="menuitem" onClick={ocultar}>{oculto ? <Eye size={16} /> : <EyeOff size={16} />}{oculto ? 'Mostrar o resumo do dia' : 'Esconder o resumo do dia'}</button>
            </div>}
          </div>
        </>}
        aba={busca == null ? abaTopo : undefined} mudar={id => ir(id === 'dias' ? '' : `?aba=${id}`)}
        abas={[{ id: 'dias', nome: 'Dias' }, { id: 'tempo', nome: 'Linha do tempo' }]} />
      {aba !== 'dias' && aba !== 'tempo' && busca == null && <button className="dr-volta" onClick={() => ir('?aba=tempo')}><ChevronLeft size={15} />Linha do tempo</button>}
      {!pronto ? <p className="oculta">Abrindo o diário…</p>
        : busca != null ? <Busca q={busca} mudar={setBusca} abrir={d => ir(`?d=${d}`)} />
        : aba === 'livro' ? <Livro hoje={hoje} />
        : aba === 'rolo' ? <Rolo abrirDia={d => ir(`?d=${d}`)} />
        : aba === 'retro' ? <Retro hoje={hoje} />
        : aba === 'tempo' ? <LinhaDoTempo hoje={hoje} irPara={ir} />
        : <Dias key={dia} inicio={dia} hoje={hoje} oculto={oculto} irPara={ir} />}
    </main>
  )
}

function Retro({ hoje }: { hoje: string }) {
  const [ano, setAno] = useState(hoje.slice(0, 4))
  const r = retrospectiva(ano, linhas<Registro>('registros'), linhas<Dia>('dias'))
  const maior = Math.max(1, ...r.contagem)
  return (
    <Caderno>
      <section className="folha">
        <div className="cal-cab">
          <button className="pill" onClick={() => setAno(String(+ano - 1))} aria-label="Ano anterior"><ChevronLeft size={15} /></button>
          <h2 className="titulo retro-ano">{ano}</h2>
          <button className="pill" onClick={() => setAno(String(+ano + 1))} disabled={ano >= hoje.slice(0, 4)} aria-label="Próximo ano"><ChevronRight size={15} /></button>
        </div>
        <div className="nums">{[[r.dias, 'dias com página'], [r.registros, 'registros'], [r.fotos, 'fotos'], [r.sequencia, 'maior sequência de dias']].map(([n, l]) => <div key={l}><b>{n}</b><span>{l}</span></div>)}</div>
        <div className="pixels">{MESES.map((m, i) => (
          <div key={m} className="linha-mes"><span>{m.slice(0, 3)}</span>
            {Array.from({ length: 31 }, (_, d) => { const h = r.humor.get(`${ano}-${String(i + 1).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`)
              return <i key={d} style={h ? { background: HUMORES[h - 1][1] } : undefined} /> })}
          </div>))}</div>
        <div className="retro-meio">
          <div><h3 className="titulo">Seu ano em humor</h3>{[4, 3, 2, 1, 0].map(i =>
            <div key={i} className="barra-humor" style={{ '--c': HUMORES[i][1], '--w': `${r.contagem[i] / maior * 100}%` } as React.CSSProperties}><span>{HUMORES[i][0]}</span><span><i /></span><span>{r.contagem[i]}</span></div>)}</div>
          <div><h3 className="titulo">Dias para reler</h3>
            {r.marcantes.map(d => <button key={d.data} className="marcante" onClick={() => irPara(`?d=${d.data}`)}><time>{curto(d.data)}</time><span>{d.texto || 'Só fotos'}</span></button>)}
            {!r.marcantes.length && <p className="oculta">Os dias com humor Ótimo aparecem aqui.</p>}</div>
        </div>
        <RetroExtras ano={ano} humor={r.contagem} />
        {r.amostra.length > 0 && <div className="fotos retro-fotos">{r.amostra.map((f, i) => <Foto key={f.caminho} caminho={f.caminho} giro={[-3, 2, -1, 3][i % 4]} legenda={curto(f.data)} />)}</div>}
      </section>
    </Caderno>
  )
}

function Busca({ q, mudar, abrir }: { q: string; mudar: (v: string) => void; abrir: (d: string) => void }) {
  const achados = q.trim().length < 2 ? [] : linhas<Registro>('registros').map(r => ({ r, t: trecho(semMarcas(r.texto), q.trim()) })).filter(a => a.t)
    .sort((a, b) => b.r.data.localeCompare(a.r.data)).slice(0, 80)
  return (
    <Caderno>
      <section className="folha">
        <input className="busca-caderno" autoFocus value={q} onChange={e => mudar(e.target.value)} placeholder="Buscar no diário" aria-label="Buscar no diário" />
        {achados.map(a => <button key={a.r.id} className="marcante" onClick={() => abrir(a.r.data)}><time>{curto(a.r.data)} {a.r.data.slice(2, 4)}</time><span>{a.t}</span></button>)}
        {q.trim().length >= 2 && !achados.length && <p className="oculta">Nada com &quot;{q}&quot;.</p>}
      </section>
    </Caderno>
  )
}
