'use client'
// Treino (espelho do Hevy). Hoje: treino do dia + academia 3D; Semana: números, mapa do corpo, metas e peso; Rotinas: plano ABC e edição (grava no Hevy);
// Histórico: calendário, volume e lista; Exercício: carga e recorde.
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Box, CalendarDays, ChevronLeft, ChevronRight, Dumbbell, History, List, RefreshCw, Scale, Sparkles, Trophy } from 'lucide-react'
import { MenuMais, Topo } from '../topo'
import { NOME_ZONA, ZONAS, type Zona } from '@/lib/treino'
import type { DadosTreino, ExInfo, TreinoResumo } from '@/lib/treino-dados'
import { Dialogo, dm, useRodar } from '../mundo-comum'
import type { PrefTreino } from '@/lib/treino-ia'
import { MontarTreino } from './montar'
import type { ModeloEx, PrefTreinoPlano, Rotina } from '@/lib/treino-plano'
import { Ferramentas, Hoje } from './hoje'
import { Rotinas } from './rotinas'
import { Metas, Peso } from './corpo'
import { detalheDoTreino, sincronizar, type SerieDoTreino } from './acoes'
import '../cultura.css'
import './treino.css'

const sx = (n: number) => n.toLocaleString('pt-BR')
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const somar = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const forma = (z: Zona, k: string, n: number, d: string) => <path key={k} className="m" data-z={z} style={{ '--n': n } as React.CSSProperties} d={d}><title>{NOME_ZONA[z]}</title></path>
const ret = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`
const ovl = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`

function Corpo({ zonas }: { zonas: Record<Zona, number> }) {
  const teto = Math.max(8, ...Object.values(zonas)), f = (z: Zona) => Math.min(1, zonas[z] / teto)
  const z = (zona: Zona, k: string, d: string) => forma(zona, k, f(zona) * 100 | 0 ? f(zona) : 0, d)
  const cabeca = <circle className="base" cx="100" cy="46" r="20" />
  return (
    <div className="tr-figuras">
      <svg className="tr-figura" viewBox="0 0 200 420" role="img" aria-label="Frente do corpo"><text x="100" y="14">FRENTE</text>{cabeca}
        {z('ombros', 'o1', ovl(58, 94, 19, 16))}{z('ombros', 'o2', ovl(142, 94, 19, 16))}{z('peito', 'p', ret(68, 80, 64, 40, 14))}
        {z('biceps', 'b1', ret(30, 112, 20, 50, 10))}{z('biceps', 'b2', ret(150, 112, 20, 50, 10))}{z('abdomen', 'a', ret(76, 124, 48, 62, 14))}
        {z('quadriceps', 'q1', ret(64, 196, 32, 110, 16))}{z('quadriceps', 'q2', ret(104, 196, 32, 110, 16))}{z('panturrilha', 'c1', ret(68, 316, 24, 80, 12))}{z('panturrilha', 'c2', ret(108, 316, 24, 80, 12))}</svg>
      <svg className="tr-figura" viewBox="0 0 200 420" role="img" aria-label="Costas do corpo"><text x="100" y="14">COSTAS</text>{cabeca}
        {z('ombros', 'o1', ovl(58, 94, 19, 16))}{z('ombros', 'o2', ovl(142, 94, 19, 16))}{z('costas', 'c', ret(66, 80, 68, 76, 16))}
        {z('triceps', 't1', ret(30, 112, 20, 50, 10))}{z('triceps', 't2', ret(150, 112, 20, 50, 10))}{z('gluteos', 'g', ret(66, 160, 68, 44, 18))}
        {z('posteriores', 'h1', ret(64, 210, 32, 96, 16))}{z('posteriores', 'h2', ret(104, 210, 32, 96, 16))}{z('panturrilha', 'c1', ret(68, 316, 24, 80, 12))}{z('panturrilha', 'c2', ret(108, 316, 24, 80, 12))}</svg>
    </div>
  )
}

function Grafico({ pontos }: { pontos: { semana: string; peso_kg: number }[] }) {
  if (pontos.length < 2) return <p className="livre">Poucos treinos para um gráfico: precisa de pelo menos duas semanas.</p>
  const W = 560, H = 200, max = Math.max(...pontos.map(p => p.peso_kg)), min = Math.min(...pontos.map(p => p.peso_kg)) - 5
  const xy = pontos.map((p, i) => [30 + i * (W - 60) / (pontos.length - 1), H - 26 - (p.peso_kg - min) / Math.max(1, max - min) * (H - 56)])
  return (
    <svg className="tr-graf" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Evolução da carga">
      <path d={xy.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('')} fill="none" stroke="var(--cor)" strokeWidth="4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {xy.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === xy.length - 1 ? 7 : 4} fill={i === xy.length - 1 ? 'var(--cor)' : 'var(--superficie)'} stroke="var(--cor)" strokeWidth="3" />)}
      <text x={xy.at(-1)![0] - 6} y={xy.at(-1)![1] - 14} textAnchor="end" fontWeight="800" fontSize="15" fill="var(--tinta)">{pontos.at(-1)!.peso_kg} kg</text>
      <text x="30" y={H - 4} fontSize="12" fill="var(--suave)">{dm(pontos[0].semana)}</text><text x={W - 30} y={H - 4} textAnchor="end" fontSize="12" fill="var(--suave)">{dm(pontos.at(-1)!.semana)}</text>
    </svg>
  )
}

type Aba = 'hoje' | 'semana' | 'rotinas' | 'hist' | 'ex' | 'novo' | 'academia'
const TITULO_ABA: Record<Aba, string> = { hoje: 'Hoje', semana: 'Semana e músculos', rotinas: 'Rotinas', hist: 'Histórico', ex: 'Recordes e cargas', novo: 'Montar treino com IA', academia: 'Academia e ferramentas' }
export function TelaTreino({ hoje, dados, hevy, abrir, exercicio, pref, rotinas, peso, catalogo, abaInicial }: {
  hoje: string; dados: DadosTreino | null; hevy: boolean; abrir: string | null; exercicio: string | null; pref: Partial<PrefTreino> & PrefTreinoPlano
  rotinas: Rotina[]; peso: { id: string; data: string; kg: number }[]; catalogo: ModeloEx[]; abaInicial: string | null
}) {
  const router = useRouter()
  const { rodar, ocupado } = useRodar()
  const [aba, setAba] = useState<Aba>(exercicio ? 'ex' : (['hoje', 'semana', 'rotinas', 'hist', 'ex', 'novo', 'academia'].includes(abaInicial ?? '') ? abaInicial as Aba : 'hoje'))
  const [i, setI] = useState((dados?.semanas.length ?? 1) - 1)
  const [mes, setMes] = useState(hoje.slice(0, 7))
  const [ex, setEx] = useState(exercicio ?? dados?.exercicios[0]?.nome ?? '')
  const [aberto, setAberto] = useState(abrir)
  const sincronizou = useRef(false)
  const sync = (aviso = true) => rodar(sincronizar, aviso ? 'Treinos atualizados.' : undefined, () => router.refresh())
  // Ao abrir, se faz mais de 3 horas que sincronizou, busca os novos sozinho (a chave tem que estar no servidor).
  useEffect(() => {
    if (!hevy || sincronizou.current) return
    sincronizou.current = true
    if (!dados?.ultimaSync || Date.now() - Date.parse(dados.ultimaSync) > 3 * 3600_000) sync(false)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const s = dados?.semanas[i]
  const treinos = dados?.treinos ?? []
  const info = dados?.exercicios.find(e => e.nome === ex)
  const detalhe = treinos.find(t => t.id === aberto)
  const ultima = dados?.ultimaSync ? new Date(dados.ultimaSync).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }) : null
  const esta = dados?.semanas.at(-1)
  const resumo = [esta ? `${esta.treinos} ${esta.treinos === 1 ? 'treino' : 'treinos'} esta semana` : '', ultima ? `atualizado ${ultima.slice(0, 5)}, ${ultima.split(' ').at(-1)}` : ''].filter(Boolean).join(' · ')

  return (
    <main style={{ '--cor': 'var(--eu)' } as React.CSSProperties}>
      <Topo icone={Dumbbell} titulo="Treino" resumo={resumo}
        acoes={<>
          <button className="btn-ic" onClick={() => setAba(aba === 'academia' ? 'hoje' : 'academia')} aria-label="Academia 3D" title="Academia 3D"><Box size={18} /></button>
          <MenuMais itens={[
            { nome: 'Semana e músculos', icone: CalendarDays, onClick: () => setAba('semana') },
            { nome: 'Rotinas (ABC)', icone: List, n: rotinas.length || null, onClick: () => setAba('rotinas') },
            { nome: 'Histórico', icone: History, n: treinos.length || null, onClick: () => setAba('hist') },
            ...(dados?.tem ? [{ nome: 'Recordes e cargas', icone: Trophy, onClick: () => setAba('ex') }] : []),
            { nome: 'Academia, água e anilhas', icone: Scale, onClick: () => setAba('academia') },
            { nome: 'Novo treino com IA', icone: Sparkles, onClick: () => setAba('novo') },
            ...(hevy ? [{ nome: ocupado ? 'Sincronizando…' : 'Sincronizar Hevy', icone: RefreshCw, onClick: () => sync() }] : []),
          ]} />
        </>} />
      {aba !== 'hoje' && <div className="topo-barra"><button className="mu-chip" onClick={() => setAba('hoje')}>← Treino de hoje</button><b>{TITULO_ABA[aba]}</b></div>}

      {!hevy && <div className="mu-bloco" style={{ marginBottom: 16 }}><div className="mu-rot">O Hevy ainda não está conectado</div><p className="mu-suave">Quando estiver, seus treinos do Hevy aparecem aqui sozinhos. O app só lê; a única coisa que ele grava lá são as rotinas que você criar em "Novo treino com IA".</p></div>}
      {hevy && !dados?.tem && <p className="livre">Nenhum treino ainda. Toque em ↻ lá em cima para buscar o histórico do Hevy.</p>}

      {aba === 'hoje' && <Hoje hoje={hoje} rotinas={rotinas} pref={pref} dados={dados} catalogo={catalogo} hevy={hevy} abrirExercicio={n => { setEx(n); setAba('ex') }} irRotinas={() => setAba('rotinas')} irNovo={() => setAba('novo')} />}
      {aba === 'academia' && <Ferramentas hoje={hoje} rotinas={rotinas} pref={pref} dados={dados} abrirExercicio={n => { setEx(n); setAba('ex') }} />}
      {aba === 'rotinas' && <Rotinas rotinas={rotinas} pref={pref} dados={dados} catalogo={catalogo} irNovo={() => setAba('novo')} />}
      {aba === 'semana' && !dados?.tem && <div className="mu-pilha"><Peso pesos={peso} hoje={hoje} /></div>}

      {dados?.tem && s && aba === 'semana' && <>
        <div className="tr-sem-nav"><button aria-label="Semana anterior" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft size={18} /></button>
          <b>{i === dados.semanas.length - 1 ? 'Esta semana' : `Semana de ${dm(s.inicio)}`}</b><button aria-label="Próxima semana" disabled={i === dados.semanas.length - 1} onClick={() => setI(i + 1)}><ChevronRight size={18} /></button></div>
        <div className="tr-placar"><div><b>{s.treinos}</b><span>treinos</span></div><div><b>{s.series}</b><span>séries</span></div><div><b>{sx(s.volume)}</b><span>kg de volume</span></div></div>
        <div className="mu-bloco" style={{ marginBottom: 14 }}>
          <div className="mu-rot">Músculos trabalhados<small>séries de trabalho (sem aquecimento)</small></div>
          <div className="tr-corpo"><Corpo zonas={s.zonas} />
            <div className="tr-leg">{[...ZONAS].sort((a, b) => s.zonas[b] - s.zonas[a]).map(z => <div key={z} className={s.zonas[z] ? '' : 'zero'}><span>{NOME_ZONA[z]}<i style={{ width: `${Math.min(100, s.zonas[z] / Math.max(1, ...Object.values(s.zonas)) * 100)}%` }} /></span><b>{s.zonas[z]}</b></div>)}</div></div>
        </div>
        <div className="mu-bloco"><div className="mu-rot">Dias<small>{dm(s.inicio)} a {dm(somar(s.inicio, 6))}</small></div>
          <div className="tr-dias">{DIAS.map((n, k) => { const d = somar(s.inicio, k), t = treinos.filter(x => x.dia === d); return (
            <button key={d} className={`${t.length ? 'tem' : ''}${d === hoje ? ' hoje' : ''}`} onClick={() => t[0] && setAberto(t[0].id)} style={{ textAlign: 'left' }}>{n} {Number(d.slice(8))}<b>{t[0]?.titulo ?? '—'}</b>{t[0] && <small>{t[0].series} séries</small>}</button>) })}</div></div>
        <div className="mu-duas" style={{ marginTop: 14 }}><Metas zonas={s.zonas} metas={pref.metas ?? {}} atual={i === dados.semanas.length - 1} /><Peso pesos={peso} hoje={hoje} /></div>
      </>}

      {dados?.tem && aba === 'hist' && <Historico treinos={treinos} semanas={dados.semanas} mes={mes} setMes={setMes} hoje={hoje} abrir={setAberto} />}

      {dados?.tem && aba === 'ex' && <>
        <div className="mu-filtros">{dados.exercicios.slice(0, 14).map(e => <button key={e.nome} className="mu-filtro" aria-pressed={e.nome === ex} onClick={() => setEx(e.nome)}>{e.nome}</button>)}</div>
        {info && <div className="mu-duas">
          <div className="mu-bloco"><div className="mu-rot">Evolução da carga<small>maior peso de cada semana</small></div><Grafico pontos={info.evolucao} /></div>
          <div className="mu-pilha"><Recorde e={info} />
            <div className="mu-bloco"><div className="mu-rot">Últimas vezes<small>{info.vezes} treinos</small></div>{info.ultimas.map(u => <div key={u.data} className="mu-linha"><span className="meio"><b>{u.peso_kg} kg × {u.reps}</b></span><small>{dm(u.data)}</small></div>)}</div></div>
        </div>}
        <div className="mu-bloco" style={{ marginTop: 14 }}><div className="mu-rot">Recordes<small>maior peso de cada exercício</small></div>
          {dados.exercicios.map(e => <button key={e.nome} className="mu-linha" onClick={() => setEx(e.nome)}><span className="meio"><b>{e.nome}</b><small>{e.musculo ?? ''} · {dm(e.recorde.data)}</small></span><b style={{ font: 'italic 900 26px Archivo', fontVariationSettings: "'wdth' 62" }}>{e.recorde.peso_kg} kg × {e.recorde.reps}</b></button>)}</div>
      </>}

      {aba === 'novo' && (hevy ? <MontarTreino inicial={pref} catalogo={catalogo} dados={dados} /> : <p className="livre">Ligue o Hevy primeiro: a IA usa seu histórico e manda o treino para lá.</p>)}

      {detalhe && <DetalheTreino t={detalhe} fechar={() => setAberto(null)} />}
    </main>
  )
}

const Recorde = ({ e }: { e: ExInfo }) => <div className="tr-recorde"><small>Recorde · {e.nome}</small><b>{e.recorde.peso_kg} kg</b><span>{e.recorde.reps} repetições · {dm(e.recorde.data)} · 1RM estimado {e.recorde.rm} kg</span></div>

function Historico({ treinos, semanas, mes, setMes, hoje, abrir }: { treinos: TreinoResumo[]; semanas: DadosTreino['semanas']; mes: string; setMes: (m: string) => void; hoje: string; abrir: (id: string) => void }) {
  const [a, m] = mes.split('-').map(Number)
  const ini = new Date(Date.UTC(a, m - 1, 1)), nDias = new Date(Date.UTC(a, m, 0)).getUTCDate(), vazios = (ini.getUTCDay() + 6) % 7
  const outroMes = (n: number) => { const x = new Date(Date.UTC(a, m - 1 + n, 1)); setMes(x.toISOString().slice(0, 7)) }
  const doMes = treinos.filter(t => t.dia.startsWith(mes))
  const maxV = Math.max(1, ...semanas.map(s => s.volume))
  return (
    <div className="mu-duas">
      <div className="mu-pilha">
        <div className="mu-bloco">
          <div className="tr-sem-nav"><button aria-label="Mês anterior" onClick={() => outroMes(-1)}><ChevronLeft size={18} /></button><b>{ini.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button aria-label="Próximo mês" onClick={() => outroMes(1)}><ChevronRight size={18} /></button><small className="mu-suave">{doMes.length} treinos</small></div>
          <div className="tr-mes">{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x, k) => <span key={k} className="cab">{x}</span>)}{Array.from({ length: vazios }, (_, k) => <span key={`v${k}`} style={{ background: 'none' }} />)}
            {Array.from({ length: nDias }, (_, k) => { const d = `${mes}-${String(k + 1).padStart(2, '0')}`, t = treinos.find(x => x.dia === d); return t ? <button key={d} className={`tem${d === hoje ? ' hoje' : ''}`} onClick={() => abrir(t.id)}>{k + 1}</button> : <span key={d} className={d === hoje ? 'hoje' : ''}>{k + 1}</span> })}</div>
        </div>
        <div className="mu-bloco"><div className="mu-rot">Volume por semana<small>kg</small></div>
          <div className="tr-barras">{semanas.map((s, k) => <div key={s.inicio} className={k === semanas.length - 1 ? 'ag' : ''}>{s.volume ? sx(Math.round(s.volume / 100) / 10) + 'k' : ''}<i style={{ height: `${s.volume / maxV * 120}px` }} />{dm(s.inicio).split(' ')[0]}</div>)}</div></div>
      </div>
      <div className="mu-bloco"><div className="mu-rot">Treinos<small>{treinos.length} no total</small></div>
        {treinos.slice(0, 40).map(t => <button key={t.id} className="mu-linha" onClick={() => abrir(t.id)}><span style={{ width: 46, textAlign: 'center', font: 'italic 900 28px/.9 Archivo', fontVariationSettings: "'wdth' 62" }}>{Number(t.dia.slice(8))}<small style={{ display: 'block', font: '600 12px Archivo' }}>{dm(t.dia).split(' ')[1]}</small></span>
          <span className="meio"><b>{t.titulo}</b><small>{t.series} séries · {sx(t.volume)} kg{t.min ? ` · ${t.min} min` : ''}</small></span></button>)}</div>
    </div>
  )
}

function DetalheTreino({ t, fechar }: { t: TreinoResumo; fechar: () => void }) {
  const [series, setSeries] = useState<SerieDoTreino[] | null>(null)
  useEffect(() => { detalheDoTreino(t.id).then(r => setSeries(r.series ?? [])) }, [t.id])
  const por = new Map<string, SerieDoTreino[]>()
  for (const s of series ?? []) (por.get(s.exercicio) ?? por.set(s.exercicio, []).get(s.exercicio)!).push(s)
  return (
    <Dialogo titulo={t.titulo} fechar={fechar}>
      <p className="mu-suave">{dm(t.dia)} · {hhmm(t.hora)}{t.min ? ` · ${t.min} min` : ''} · {t.series} séries · {sx(t.volume)} kg</p>
      {!series ? <p className="mu-suave">Carregando…</p> : [...por].map(([nome, ls]) => <div key={nome} className="mu-bloco"><div className="mu-rot">{nome}<small>{ls.filter(s => s.tipo !== 'warmup').length} séries</small></div>
        {ls.map((s, k) => <div key={k} className="mu-linha"><span className="meio"><b>{s.peso_kg != null ? `${s.peso_kg} kg` : '—'}{s.reps != null ? ` × ${s.reps}` : ''}</b></span><small>{s.tipo === 'warmup' ? 'aquecimento' : s.tipo !== 'normal' ? s.tipo : `série ${k + 1}`}</small></div>)}</div>)}
      <p className="cu-credito">Espelho do Hevy, só leitura.</p>
    </Dialogo>
  )
}
