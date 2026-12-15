'use client'
// Diário (direção Caderno): dia, calendário por humor e retrospectiva. O endereço (?d=, ?aba=) é o estado,
// trocado no navegador sem ir ao servidor, para funcionar sem internet.
import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { BookOpen, Check, ChevronLeft, ChevronRight, Eye, EyeOff, Search, Trash2 } from 'lucide-react'
import { Topo } from '../topo'
import { agoraDoDiario, HUMORES, ordemDaHora, retrospectiva, semMarcas, somarDia, trecho, umAnoAntes, type Dia, type Registro } from '@/lib/diario'
import { apagar, guardarFoto, linha, linhas, salvar, useLoja } from '@/lib/loja'
import { useItens } from '../itens'
import { BotaoFoto, Caderno, Foto, Humor, Selo } from './comum'
import { useNovoRegistro } from './dialogos'
import { Aconteceu } from './aconteceu'
import { Livro } from './livro'
import { Audios, GravarAudio } from './audio'
import { Rolo } from './rolo'
import { NesteDia, RetroExtras } from './retro-extras'
import '../caderno.css'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const diaDaSemana = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay()
const curto = (d: string) => `${Number(d.slice(8))} ${MESES[Number(d.slice(5, 7)) - 1].slice(0, 3)}`
const irPara = (q: string) => { window.history.pushState(null, '', `/diario${q}`); scrollTo(0, 0) }
const doDia = (d: string) => linhas<Registro>('registros').filter(r => r.data === d).sort((a, b) => ordemDaHora(a.hora).localeCompare(ordemDaHora(b.hora)))

export function TelaDiario() {
  const { pronto } = useLoja()
  const q = useSearchParams()
  const [busca, setBusca] = useState<string | null>(null)
  const hoje = agoraDoDiario().data
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(q.get('d') ?? '') ? q.get('d')! : hoje
  const aba = q.get('aba') === 'calendario' || q.get('aba') === 'retro' || q.get('aba') === 'livro' || q.get('aba') === 'rolo' ? q.get('aba')! : 'dia'

  return (
    <main className="diario" data-aba={busca == null ? aba : 'busca'} style={{ '--cor': 'var(--eu)' } as React.CSSProperties}>
      <Topo icone={BookOpen} titulo="Diário" resumo={<Selo />}
        acoes={<button className="btn-ic" aria-label="Buscar no diário" aria-pressed={busca != null} onClick={() => setBusca(busca == null ? '' : null)}><Search size={18} /></button>}
        aba={busca == null ? aba : undefined} mudar={id => { setBusca(null); irPara(id === 'dia' ? '' : `?aba=${id}`) }}
        abas={[{ id: 'dia', nome: 'Dia' }, { id: 'livro', nome: 'Livro' }, { id: 'rolo', nome: 'Rolo' }, { id: 'calendario', nome: 'Calendário' }, { id: 'retro', nome: 'Retrospectiva' }]} />
      {!pronto ? <p className="oculta">Abrindo o caderno…</p>
        : busca != null ? <Busca q={busca} mudar={setBusca} abrir={d => { setBusca(null); irPara(`?d=${d}`) }} />
        : aba === 'livro' ? <Livro hoje={hoje} />
        : aba === 'rolo' ? <Rolo abrirDia={d => irPara(`?d=${d}`)} />
        : aba === 'calendario' ? <Calendario hoje={hoje} />
        : aba === 'retro' ? <Retro hoje={hoje} />
        : <PaginaDoDia key={dia} dia={dia} hoje={hoje} />}
    </main>
  )
}

function PaginaDoDia({ dia, hoje }: { dia: string; hoje: string }) {
  const { avisar } = useItens()
  const novo = useNovoRegistro(avisar, `rascunho-diario-${dia}`)
  const [oculta, setOculta] = useState(false)
  useEffect(() => setOculta(localStorage.getItem('diario-ocultar-dia') === '1'), [])
  const regs = doDia(dia)
  const humor = linha<Dia>('dias', dia)?.humor ?? null
  const ocultar = () => { localStorage.setItem('diario-ocultar-dia', oculta ? '0' : '1'); setOculta(!oculta) }

  return (
    <Caderno duas>
      <section className="folha">
        <div className="dia-cab">
          <span className="titulo dia-num">{Number(dia.slice(8))}</span>
          <div><small>{MESES[Number(dia.slice(5, 7)) - 1]} {dia.slice(0, 4)}</small><b>{SEMANA[diaDaSemana(dia)]}{dia === hoje && ' · hoje'}</b></div>
          <div className="nav-dia">
            <button onClick={() => irPara(`?d=${somarDia(dia, -1)}`)} aria-label="Dia anterior"><ChevronLeft size={18} /></button>
            <button onClick={() => irPara(`?d=${somarDia(dia, 1)}`)} aria-label="Próximo dia" disabled={dia >= hoje}><ChevronRight size={18} /></button>
          </div>
        </div>
        <Humor valor={humor} mudar={v => salvar('dias', dia, { humor: v })} />
        <div className="pautado">
          {regs.map(r => <ItemRegistro key={r.id} r={r} />)}
          <div className="escrever">
            <div>
              <textarea className="auto" value={novo.texto} onChange={e => novo.setTexto(e.target.value)} placeholder={dia === hoje ? 'Escreva, ou use o microfone do teclado para ditar…' : 'Escreva sobre este dia…'} aria-label="Novo registro" />
              <Audios caminhos={novo.audios} tirar={c => novo.setAudios(x => x.filter(y => y !== c))} />
              {novo.fotos.length > 0 && <div className="fotos">{novo.fotos.map(f => <Foto key={f} caminho={f} tirar={() => novo.setFotos(x => x.filter(y => y !== f))} />)}</div>}
              <div className="esc-acoes">
                <button className="pill cheio" onClick={() => novo.guardar(dia)} disabled={novo.ocupado}><Check size={15} />{novo.ocupado ? 'Preparando foto…' : 'Guardar'}</button>
                <BotaoFoto aoEscolher={novo.anexar} /><GravarAudio aoGravar={c => novo.setAudios(x => [...x, c])} avisar={avisar} />
                <small>A hora entra sozinha e pode ser mudada.</small>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="folha">
        <div className="folha-rot"><h2 className="titulo">O que aconteceu</h2><button className="pill" onClick={ocultar}>{oculta ? <Eye size={15} /> : <EyeOff size={15} />}{oculta ? 'Mostrar' : 'Ocultar'}</button></div>
        {oculta ? <p className="oculta">Escondido. A escolha fica guardada neste aparelho.</p> : <Aconteceu dia={dia} />}
        <NesteDia dia={dia} />
      </section>
    </Caderno>
  )
}

function ItemRegistro({ r }: { r: Registro }) {
  const { avisar } = useItens()
  const mudar = (dados: Partial<Registro>) => salvar('registros', r.id, dados)
  const anexar = async (arquivos: File[]) => {
    for (const a of arquivos) {
      try { const c = await guardarFoto(a); mudar({ fotos: [...(linha<Registro>('registros', r.id)?.fotos ?? []), c] }) } catch { avisar('Uma foto não abriu.') }
    }
  }
  return (
    <article className="registro">
      <input type="time" value={r.hora} onChange={e => e.target.value && mudar({ hora: e.target.value })} aria-label="Hora do registro" />
      <div>
        <textarea className="auto" value={r.texto} onChange={e => mudar({ texto: e.target.value })} aria-label={`Registro das ${r.hora}`} />
        {r.fotos.length > 0 && <div className="fotos">{r.fotos.map((f, i) => <Foto key={f} caminho={f} giro={i % 2 ? 2 : -2.5} tirar={() => confirm('Tirar esta foto?') && mudar({ fotos: r.fotos.filter(x => x !== f) })} />)}</div>}
        <Audios caminhos={r.audios ?? []} tirar={c => confirm('Tirar este áudio?') && mudar({ audios: (r.audios ?? []).filter(x => x !== c) })} />
        <div className="reg-acoes">
          <BotaoFoto aoEscolher={anexar} /><GravarAudio avisar={avisar} aoGravar={c => mudar({ audios: [...(linha<Registro>('registros', r.id)?.audios ?? []), c] })} />
          <label className="pill">Dia<input type="date" value={r.data} onChange={e => e.target.value && mudar({ data: e.target.value })} aria-label="Mudar o dia do registro" /></label>
          <button className="pill" onClick={() => confirm('Apagar este registro?') && apagar('registros', r.id)}><Trash2 size={15} />Apagar</button>
        </div>
      </div>
    </article>
  )
}

function Calendario({ hoje }: { hoje: string }) {
  const [mes, setMes] = useState(hoje.slice(0, 7))
  const mover = (n: number) => { const d = new Date(`${mes}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); setMes(d.toISOString().slice(0, 7)) }
  const humor = new Map(linhas<Dia>('dias').map(d => [d.id, d.humor]))
  const regs = linhas<Registro>('registros').filter(r => r.data.startsWith(mes))
  const total = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)).getUTCDate()
  return (
    <Caderno>
      <section className="folha">
        <div className="cal-cab">
          <button className="pill" onClick={() => mover(-1)} aria-label="Mês anterior"><ChevronLeft size={15} /></button>
          <h2 className="titulo">{MESES[Number(mes.slice(5)) - 1]} {mes.slice(0, 4) !== hoje.slice(0, 4) && mes.slice(0, 4)}</h2>
          <button className="pill" onClick={() => mover(1)} aria-label="Próximo mês" disabled={mes >= hoje.slice(0, 7)}><ChevronRight size={15} /></button>
          <Legenda />
        </div>
        <div className="grade-humor">
          {SEMANA.map(s => <b key={s}>{s.slice(0, 3)}</b>)}
          {Array.from({ length: diaDaSemana(`${mes}-01`) }, (_, i) => <span key={i} />)}
          {Array.from({ length: total }, (_, i) => {
            const d = `${mes}-${String(i + 1).padStart(2, '0')}`, h = humor.get(d), n = regs.filter(r => r.data === d)
            const fotos = n.reduce((s, r) => s + r.fotos.length, 0)
            return <button key={d} className={`d${h ? ' h' : ''}${d === hoje ? ' hoje' : ''}`} style={h ? { '--c': HUMORES[h - 1][1] } as React.CSSProperties : undefined}
              disabled={d > hoje} onClick={() => irPara(`?d=${d}`)} aria-label={`${i + 1}${h ? `, ${HUMORES[h - 1][0]}` : ''}`}>
              {i + 1}<small>{fotos ? `${fotos} ${fotos > 1 ? 'fotos' : 'foto'}` : n.length ? `${n.length} ${n.length > 1 ? 'registros' : 'registro'}` : ''}</small></button>
          })}
        </div>
      </section>
    </Caderno>
  )
}

const Legenda = () => <div className="leg-humor">{HUMORES.map(([n, c]) => <span key={n} style={{ '--c': c } as React.CSSProperties}><i />{n}</span>)}</div>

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
