'use client'
// Hoje: o treino do dia (A, B ou C, girando nos dias escolhidos), lista aberta: séries marcadas com um toque, carga sugerida,
// descanso com cronômetro e, no fim, o treino vai para o Hevy. A academia 3D e as ferramentas ficam em Ferramentas.
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import { Check, Flag, HelpCircle, Plus, Repeat, Sparkles, TrendingUp, Undo2 } from 'lucide-react'
import { NOME_ZONA, zonaDe, type Zona } from '@/lib/treino'
import { DIVISAO_ABC } from '@/lib/treino-ia'
import {
  APARELHOS, DIAS_CURTOS, LETRAS, aparelhoDe, comTrocas, diaSemana, equipDe, inventarioDe, letraDoTreino, planoEfetivo, progressao, proximosTreinos, somarDia,
  type ExRot, type SerieRot, type Feito, type Letra, type ModeloEx, type PrefTreinoPlano, type Rotina,
} from '@/lib/treino-plano'
import type { DadosTreino, ExInfo } from '@/lib/treino-dados'
import { dm, useRodar } from '../mundo-comum'
import { terminarTreino, trocarHoje } from './acoes'
import { DialogoTrocar } from './trocar'
import { AguaDia, Anilhas, ExplicarExecucao, PlanoCorridaIA } from './extras'
import './hoje.css'

const Academia3D = dynamic(() => import('./academia3d'), { ssr: false, loading: () => <div className="ac3d carregando">Montando a academia…</div> })

export const feitosDe = (dados: DadosTreino | null) => new Map<string, Feito>((dados?.exercicios ?? []).map(e => [e.nome, { vezes: e.vezes, ultima: e.ultimas[0] ? { peso_kg: e.ultimas[0].peso_kg, reps: e.ultimas[0].reps } : null }]))
const fmt = (n: number) => n.toLocaleString('pt-BR')
/** "3 × 8–10 · 60 kg" a partir das séries de trabalho da rotina. */
export function resumoSeries(e: ExRot) {
  const tr = e.series.filter(s => s.tipo !== 'warmup'), s0 = tr[0] ?? e.series[0]
  if (!s0) return ''
  const reps = s0.reps_min != null && s0.reps_max != null && s0.reps_min !== s0.reps_max ? `${s0.reps_min}–${s0.reps_max}` : s0.reps ?? (s0.seg ? `${Math.round(s0.seg / 60)} min` : '—')
  const pesos = [...new Set(tr.map(s => s.peso_kg).filter((p): p is number => p != null && p > 0))]
  return `${tr.length || e.series.length} × ${reps}${pesos.length ? ` · ${pesos.map(fmt).join('/')} kg` : ''}`
}

type Props = { hoje: string; rotinas: Rotina[]; pref: PrefTreinoPlano; dados: DadosTreino | null; catalogo: ModeloEx[]; hevy: boolean; abrirExercicio: (nome: string) => void; irRotinas: () => void; irNovo: () => void }
type SerieH = { kg: string; reps: string; feita: boolean }
type Estado = { inicio: string | null; ex: Record<string, SerieH[]>; enviado?: boolean }
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const num = (t: string) => { const n = Number(t.replace(',', '.')); return t.trim() && Number.isFinite(n) ? n : null }
const bipe = () => { try { const a = new AudioContext(), o = a.createOscillator(); o.frequency.value = 880; o.connect(a.destination); o.start(); o.stop(a.currentTime + .5) } catch {} navigator.vibrate?.([200, 100, 200]) }

/** Treino de hoje, lista aberta: cada série marca com um toque (fica no aparelho, funciona sem internet); no fim, vai para o Hevy. */
export function Hoje({ hoje, rotinas, pref, dados, catalogo, hevy, abrirExercicio, irRotinas, irNovo }: Props) {
  const router = useRouter()
  const { rodar, ocupado } = useRodar()
  const plano = useMemo(() => planoEfetivo(pref, rotinas), [pref, rotinas])
  const proximos = useMemo(() => proximosTreinos(hoje, plano, rotinas, (dados?.treinos ?? []).map(t => ({ dia: t.dia, titulo: t.titulo }))), [hoje, plano, rotinas, dados])
  const deHoje = proximos.find(p => p.data === hoje)
  const [letra, setLetra] = useState<Letra | null>(deHoje?.letra ?? proximos[0]?.letra ?? null)
  const rotina = rotinas.find(r => r.id === (letra ? plano.letras[letra] : null))
  const exs = useMemo(() => rotina ? comTrocas(rotina.exercicios, pref.trocas ?? [], hoje) : [], [rotina, pref.trocas, hoje])
  const info = useMemo(() => new Map((dados?.exercicios ?? []).map(e => [e.nome, e])), [dados])
  const feitos = useMemo(() => feitosDe(dados), [dados])
  const inventario = useMemo(() => inventarioDe(pref), [pref])
  const [trocando, setTrocando] = useState<(ExRot & { trocadoDe?: string; original: string }) | null>(null)
  const [explicando, setExplicando] = useState<string | null>(null)
  const modelo = (id: string, nome: string): ModeloEx => catalogo.find(m => m.template_id === id) ?? { template_id: id, nome, musculo: null }

  // Séries de cada exercício: carga sugerida pela última vez; o que você marca fica no aparelho.
  const chave = `nucleus-treino-${hoje}-${letra}`
  const base = useMemo(() => Object.fromEntries(exs.map((e, i) => {
    const ex = info.get(e.nome), trab = e.series.filter(s => s.tipo !== 'warmup'), lista = trab.length ? trab : e.series
    const sug = progressao(ex?.sessao?.series ?? null, { reps: lista[0]?.reps ?? null, reps_max: lista[0]?.reps_max ?? null }, equipDe(modelo(e.template_id, e.nome)))
    return [`${i}:${e.template_id}`, (lista.length ? lista : [{ peso_kg: null, reps: null } as SerieRot]).map(s => {
      const kg = sug.kg ?? s.peso_kg, reps = s.reps ?? s.reps_max ?? sug.reps
      return { kg: kg != null ? String(kg).replace('.', ',') : '', reps: reps != null ? String(reps) : '', feita: false }
    })]
  })), [exs, info]) // eslint-disable-line react-hooks/exhaustive-deps
  const [est, setEst] = useState<Estado>({ inicio: null, ex: {} })
  useEffect(() => { try { setEst(JSON.parse(localStorage.getItem(chave) ?? '') as Estado) } catch { setEst({ inicio: null, ex: {} }) } }, [chave])
  const guardar = (n: Estado) => { setEst(n); localStorage.setItem(chave, JSON.stringify(n)) }
  const series = (k: string) => est.ex[k] ?? base[k] ?? []
  const mudarSerie = (k: string, j: number, m: Partial<SerieH>) => guardar({ ...est, ex: { ...est.ex, [k]: series(k).map((s, x) => x === j ? { ...s, ...m } : s) } })
  const maisSerie = (k: string) => { const l = series(k); guardar({ ...est, ex: { ...est.ex, [k]: [...l, { ...(l.at(-1) ?? { kg: '', reps: '' }), feita: false }] } }) }
  const [descanso, setDescanso] = useState<{ fim: number; total: number; prox: string } | null>(null)
  const marcar = (i: number, k: string, j: number) => {
    const s = series(k)[j], feita = !s.feita
    const n: Estado = { ...est, inicio: est.inicio ?? new Date().toISOString(), ex: { ...est.ex, [k]: series(k).map((x, y) => y === j ? { ...x, feita } : x) } }
    guardar(n)
    if (!feita) return
    const resta = n.ex[k].findIndex(x => !x.feita)
    const prox = resta >= 0 ? `série ${resta + 1}` : exs[i + 1] ? exs[i + 1].nome : 'fim do treino'
    const t = exs[i].descanso_s || 90
    if (resta >= 0 || exs[i + 1]) setDescanso({ fim: Date.now() + t * 1000, total: t, prox })
    if (resta < 0 && exs[i + 1]) setTimeout(() => document.getElementById(`th-ex-${i + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 500)
  }

  const chaves = exs.map((e, i) => `${i}:${e.template_id}`)
  const todas = chaves.flatMap(k => series(k)), feitas = todas.filter(s => s.feita)
  const volume = feitas.reduce((v, s) => v + (num(s.kg) ?? 0) * (num(s.reps) ?? 0), 0)
  const pct = todas.length ? Math.round(feitas.length / todas.length * 100) : 0
  const atual = chaves.findIndex(k => series(k).some(s => !s.feita))
  const musculos = [...new Set(exs.map(e => zonaDe(modelo(e.template_id, e.nome).musculo)).filter((z): z is Zona => Boolean(z)).map(z => NOME_ZONA[z].toLowerCase()))].slice(0, 4)
  const terminar = () => rodar(() => terminarTreino({
    titulo: rotina?.titulo ?? `Treino ${letra}`, inicio: est.inicio ?? new Date().toISOString(), fim: new Date().toISOString(),
    exercicios: exs.map((e, i) => ({ template_id: e.template_id, series: series(chaves[i]).filter(s => s.feita).map(s => ({ peso_kg: num(s.kg), reps: num(s.reps) })) })),
  }), `Treino no Hevy: ${feitas.length} séries`, () => { guardar({ ...est, enviado: true }); router.refresh() })

  // Semana de domingo a sábado: feito, planejado ou descanso.
  const domingo = somarDia(hoje, -diaSemana(hoje))
  const semana = Array.from({ length: 7 }, (_, k) => { const d = somarDia(domingo, k), p = proximos.find(x => x.data === d), t = (dados?.treinos ?? []).find(x => x.dia === d)
    return { d, letra: p?.letra ?? (t ? letraDoTreino(t.titulo, plano, rotinas) : null), feito: Boolean(t) || Boolean(p?.feito) } })

  if (!rotinas.length || !LETRAS.some(l => plano.letras[l])) return <CriarAbc irNovo={irNovo} irRotinas={irRotinas} temRotinas={rotinas.length > 0} />
  return (
    <div className="th">
      <div className="th-semana">{semana.map((x, k) => (
        <div key={x.d} className={`${x.d === hoje ? 'th-hj' : ''}${x.feito ? ' th-fz' : ''}`}>
          <b>{SEMANA[k]} {Number(x.d.slice(8))}</b><span className="th-lg">{x.feito ? <><Check size={12} strokeWidth={3} /> {x.letra ?? 'feito'}</> : x.letra ? `Treino ${x.letra}` : 'descanso'}</span>
          <span className="th-ct">{x.feito ? '✓' : x.letra ?? '·'}</span></div>))}</div>

      <div className="th-faixa">
        <div className="th-faixa-txt">
          <small>{deHoje?.feito ? 'Feito hoje' : deHoje ? `Hoje · ${DIAS_CURTOS[diaSemana(hoje)].toLowerCase()}` : `Hoje é descanso${proximos[0] ? ` · próximo: ${proximos[0].letra} ${DIAS_CURTOS[diaSemana(proximos[0].data)].toLowerCase()}` : ''}`}</small>
          <h2>{rotina?.titulo ?? `Treino ${letra}`}</h2>
          {musculos.length > 0 && <p>{musculos.join(' · ')}</p>}
          <div className="th-nums"><div><b>{feitas.length}/{todas.length}</b>séries</div><div><b>~{Math.round(todas.length * 2.5 + 5)}</b>min</div><div><b>{volume >= 1000 ? `${(volume / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} t` : `${Math.round(volume)} kg`}</b>volume</div></div>
        </div>
        <div className="th-faixa-lado">
          <div className="th-anel" style={{ '--p': pct } as React.CSSProperties}><span>{pct}%</span></div>
          <div className="th-letras">{LETRAS.filter(l => plano.letras[l]).map(l => <button key={l} aria-pressed={letra === l} onClick={() => setLetra(l)}>{l}</button>)}</div>
        </div>
      </div>
      {plano.adivinhado && <p className="tr-aviso">Liguei A, B e C pelos títulos das rotinas. <button onClick={irRotinas}>Conferir em Rotinas</button></p>}

      {exs.map((e, i) => {
        const k = chaves[i], ex: ExInfo | undefined = info.get(e.nome), ls = series(k), ok = ls.length > 0 && ls.every(s => s.feita)
        const alvo = e.series.find(s => s.tipo !== 'warmup') ?? e.series[0]
        const sug = progressao(ex?.sessao?.series ?? null, { reps: alvo?.reps ?? null, reps_max: alvo?.reps_max ?? null }, equipDe(modelo(e.template_id, e.nome)))
        const original = rotina!.exercicios[i]?.template_id ?? e.template_id
        const mu = zonaDe(modelo(e.template_id, e.nome).musculo), prox = ls.findIndex(s => !s.feita)
        return (
          <section key={k} id={`th-ex-${i}`} className={`th-ex${ok ? ' th-pronto' : i === atual ? ' th-agora' : ''}`}>
            <div className="th-ex-cab">
              <span className="th-bol">{ok ? <Check size={16} strokeWidth={3} /> : i + 1}</span>
              <div className="th-ex-nome"><button onClick={() => abrirExercicio(e.nome)}>{e.nome}</button>
                <small>{[mu ? NOME_ZONA[mu] : null, `${ls.filter(s => s.feita).length}/${ls.length} séries`, e.descanso_s ? `descanso ${e.descanso_s >= 60 ? `${Math.floor(e.descanso_s / 60)}:${String(e.descanso_s % 60).padStart(2, '0')}` : `${e.descanso_s}s`}` : null].filter(Boolean).join(' · ')}</small>
                {e.trocadoDe && <small className="tr-trocado">no lugar de {e.trocadoDe} · só hoje</small>}</div>
              <button className="th-bt" onClick={() => setExplicando(e.nome)} aria-label={`Como fazer ${e.nome}`}><HelpCircle size={16} /></button>
              {e.trocadoDe
                ? <button className="th-bt" disabled={ocupado} onClick={() => rodar(() => trocarHoje(original, null), 'Voltou ao original')} aria-label="Desfazer troca"><Undo2 size={16} /></button>
                : <button className="th-bt th-trocar" onClick={() => setTrocando({ ...e, original })}><Repeat size={15} /><span>Trocar</span></button>}
            </div>
            <div className={`th-dica${sug.sobe ? ' sobe' : ''}`}><TrendingUp size={15} />{sug.texto}</div>
            <div className="th-cabs"><span>#</span><span>kg</span><span>reps</span><span className="th-antes">antes</span><span /></div>
            {ls.map((s, j) => { const a = ex?.sessao?.series[j]; return (
              <div key={j} className={`th-serie${s.feita ? ' th-ok-on' : i === atual && j === prox ? ' th-vez' : ''}`}>
                <span className="th-k">{j + 1}</span>
                <input inputMode="decimal" value={s.kg} onChange={x => mudarSerie(k, j, { kg: x.target.value })} aria-label={`Carga da série ${j + 1}`} placeholder="—" />
                <input inputMode="numeric" value={s.reps} onChange={x => mudarSerie(k, j, { reps: x.target.value })} aria-label={`Repetições da série ${j + 1}`} placeholder="—" />
                <span className="th-antes">{a ? `${fmt(a.peso_kg ?? 0)}×${a.reps ?? '—'}` : '—'}</span>
                <button className="th-ok" onClick={() => marcar(i, k, j)} aria-pressed={s.feita} aria-label={s.feita ? 'Desmarcar série' : 'Série feita'}><Check size={20} strokeWidth={3} /></button>
              </div>) })}
            <button className="th-mais" onClick={() => maisSerie(k)}><Plus size={14} />série</button>
          </section>)
      })}
      {!exs.length && <p className="mu-suave">Essa rotina não tem exercícios no Hevy.</p>}

      {feitas.length > 0 && <div className="th-fim">
        {est.enviado ? <p><Check size={16} /> Este treino já foi para o Hevy.</p>
          : <button className="th-terminar" disabled={ocupado || !hevy} onClick={terminar}><Flag size={18} />{ocupado ? 'Mandando…' : 'Terminar e mandar ao Hevy'}<small>{feitas.length} séries</small></button>}
        {!hevy && <small>Ligue o Hevy para gravar lá.</small>}
      </div>}

      {descanso && <Descanso {...descanso} fechar={() => setDescanso(null)} mais={() => setDescanso(d => d && { ...d, fim: d.fim + 15000, total: d.total + 15 })} />}
      {explicando && <ExplicarExecucao exercicio={explicando} fechar={() => setExplicando(null)} />}
      {trocando && <DialogoTrocar alvo={modelo(trocando.template_id, trocando.nome)} catalogo={catalogo} feitos={feitos} inventario={inventario}
        titulo="Trocar só hoje" fechar={() => setTrocando(null)} escolher={m => rodar(() => trocarHoje(trocando.original, { template_id: m.template_id, nome: m.nome }), `Hoje: ${m.nome}`)} />}
    </div>
  )
}

function Descanso({ fim, total, prox, fechar, mais }: { fim: number; total: number; prox: string; fechar: () => void; mais: () => void }) {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 250); return () => clearInterval(t) }, [])
  const resta = Math.max(0, Math.ceil((fim - agora) / 1000))
  useEffect(() => { if (resta === 0) { bipe(); const t = setTimeout(fechar, 1500); return () => clearTimeout(t) } }, [resta === 0]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="th-descanso" role="timer" aria-live="off">
      <b>{Math.floor(resta / 60)}:{String(resta % 60).padStart(2, '0')}</b>
      <div><small>Descanso · próxima: {prox}</small><span className="th-barra"><i style={{ width: `${resta / total * 100}%` }} /></span></div>
      <button onClick={mais}>+15s</button><button onClick={fechar}>Pular</button>
    </div>
  )
}

/** O que saiu da tela do treino de hoje: academia 3D com os aparelhos acesos, água, anilhas e plano de corrida. */
export function Ferramentas({ hoje, rotinas, pref, dados, abrirExercicio }: { hoje: string; rotinas: Rotina[]; pref: PrefTreinoPlano; dados: DadosTreino | null; abrirExercicio: (nome: string) => void }) {
  const plano = useMemo(() => planoEfetivo(pref, rotinas), [pref, rotinas])
  const proximos = useMemo(() => proximosTreinos(hoje, plano, rotinas, (dados?.treinos ?? []).map(t => ({ dia: t.dia, titulo: t.titulo }))), [hoje, plano, rotinas, dados])
  const l = proximos[0]?.letra, rotina = rotinas.find(r => r.id === (l ? plano.letras[l] : null))
  const exs = rotina ? comTrocas(rotina.exercicios, pref.trocas ?? [], hoje) : []
  const [aparelho, setAparelho] = useState<string | null>(null)
  const acesos: Record<string, number> = {}; for (const e of exs) { const k = aparelhoDe(e.nome) ?? 'maquinas'; acesos[k] = (acesos[k] ?? 0) + 1 }
  const doAparelho = (key: string) => (dados?.exercicios ?? []).filter(e => (aparelhoDe(e.nome) ?? 'maquinas') === key)
  return (
    <div className="mu-duas">
      <div className="mu-pilha">
        <div className="mu-bloco tr-acad">
          <div className="mu-rot">Academia<small>{rotina ? `os do ${rotina.titulo} acendem` : 'toque num aparelho'}</small></div>
          <Academia3D aparelhos={pref.aparelhos ?? APARELHOS.map(a => a.key)} acesos={acesos} sel={aparelho} tocar={setAparelho} altura={460}
            lado={aparelho && <EvolucaoAparelho nome={APARELHOS.find(a => a.key === aparelho)?.nome ?? ''} exs={doAparelho(aparelho)} abrir={abrirExercicio} fechar={() => setAparelho(null)} />} />
        </div>
        {aparelho && <div className="mu-bloco">
          <div className="mu-rot">{APARELHOS.find(a => a.key === aparelho)?.nome}<small>{doAparelho(aparelho).length} exercícios já feitos aqui</small></div>
          {exs.filter(e => (aparelhoDe(e.nome) ?? 'maquinas') === aparelho).map(e => <div key={e.nome} className="mu-linha"><span className="meio"><b>{e.nome}</b><small>no próximo treino · {resumoSeries(e)}</small></span></div>)}
          {doAparelho(aparelho).map(e => <button key={e.nome} className="mu-linha" onClick={() => abrirExercicio(e.nome)}>
            <span className="meio"><b>{e.nome}</b><small>{e.vezes}x · recorde {fmt(e.recorde.peso_kg)} kg × {e.recorde.reps}</small></span></button>)}
          {!doAparelho(aparelho).length && <p className="mu-suave">Nenhum exercício feito neste aparelho ainda.</p>}
        </div>}
      </div>
      <div className="mu-pilha"><AguaDia /><Anilhas inicial={60} /><PlanoCorridaIA /></div>
    </div>
  )
}

/** Painel ao lado do aparelho na academia 3D: barras da carga por semana, recorde e atalho para o exercício. */
function EvolucaoAparelho({ nome, exs, abrir, fechar }: { nome: string; exs: DadosTreino['exercicios']; abrir: (nome: string) => void; fechar: () => void }) {
  const [qual, setQual] = useState(exs[0]?.nome ?? null)
  const e = exs.find(x => x.nome === qual) ?? exs[0]
  const pts = e?.evolucao.slice(-10) ?? [], max = Math.max(1, ...pts.map(p => p.peso_kg)), min = Math.min(max, ...pts.map(p => p.peso_kg))
  const subiu = pts.length > 1 ? pts[pts.length - 1].peso_kg - pts[0].peso_kg : 0
  return <>
    <div className="ac-lado-cab"><b>{nome}</b><button onClick={fechar} aria-label="Fechar">×</button></div>
    {!e ? <p className="mu-suave">Nenhum exercício feito aqui ainda.</p> : <>
      {exs.length > 1 && <div className="ac-lado-chips">{exs.slice(0, 4).map(x => <button key={x.nome} aria-pressed={x.nome === e.nome} onClick={() => setQual(x.nome)}>{x.nome}</button>)}</div>}
      <div className="ac-barras" key={e.nome}>{pts.map((p, k) => <i key={p.semana} title={`${dm(p.semana)} · ${fmt(p.peso_kg)} kg`}
        style={{ height: `${20 + ((p.peso_kg - min) / Math.max(1, max - min)) * 80}%`, animationDelay: `${k * 40}ms` }} />)}</div>
      <p className="ac-lado-num"><b>{fmt(e.recorde.peso_kg)} kg</b> × {e.recorde.reps} recorde{subiu ? <> · <span className={subiu > 0 ? 'sobe' : 'desce'}>{subiu > 0 ? '+' : ''}{fmt(subiu)} kg</span> em {pts.length} semanas</> : null}</p>
      <button className="ac-lado-ir" onClick={() => abrir(e.nome)}>Ver evolução completa</button>
    </>}
  </>
}

/** Ainda não há A, B e C: leva ao "Novo treino" (IA monta o ABC e manda pro Hevy) ou a Rotinas (ligar rotinas que já existem). */
export function CriarAbc({ irNovo, irRotinas, temRotinas }: { irNovo: () => void; irRotinas: () => void; temRotinas: boolean }) {
  return (
    <div className="tr-criar">
      <small>Primeiro passo</small>
      <b>Monte seu ABC</b>
      <p>A IA monta as 3 rotinas com os aparelhos da sua academia e o seu histórico, você revisa e elas vão direto para o Hevy, já ligadas ao plano de 4 dias.</p>
      <div className="tr-criar-abc">{DIVISAO_ABC.split(' · ').map(l => <span key={l}><b>{l.slice(0, 1)}</b>{l.slice(3)}</span>)}</div>
      <div className="mu-acoes">
        <button className="botao" onClick={irNovo}><Sparkles size={16} /> Montar o ABC com IA</button>
        {temRotinas && <button className="botao secundario" onClick={irRotinas}>Já tenho no Hevy: ligar A, B e C</button>}
      </div>
    </div>
  )
}
