'use client'
// Hoje: o treino do dia (A, B ou C, girando nos dias escolhidos), com a carga sugerida e a troca só de hoje.
// Embaixo, a academia em 3D com os aparelhos do treino acesos; tocar num aparelho mostra o que se faz nele.
import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Check, HelpCircle, Repeat, Sparkles, TrendingUp, Undo2 } from 'lucide-react'
import { DIVISAO_ABC } from '@/lib/treino-ia'
import {
  APARELHOS, DIAS_CURTOS, LETRAS, aparelhoDe, comTrocas, diaSemana, equipDe, inventarioDe, planoEfetivo, progressao, proximosTreinos,
  type ExRot, type Feito, type Letra, type ModeloEx, type PrefTreinoPlano, type Rotina,
} from '@/lib/treino-plano'
import type { DadosTreino, ExInfo } from '@/lib/treino-dados'
import { dm, useRodar } from '../mundo-comum'
import { trocarHoje } from './acoes'
import { DialogoTrocar } from './trocar'
import { AguaDia, Anilhas, ExplicarExecucao, PlanoCorridaIA } from './extras'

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

type Props = { hoje: string; rotinas: Rotina[]; pref: PrefTreinoPlano; dados: DadosTreino | null; catalogo: ModeloEx[]; abrirExercicio: (nome: string) => void; irRotinas: () => void; irNovo: () => void }

export function Hoje({ hoje, rotinas, pref, dados, catalogo, abrirExercicio, irRotinas, irNovo }: Props) {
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
  const [aparelho, setAparelho] = useState<string | null>(null)
  const [explicando, setExplicando] = useState<string | null>(null)
  const modelo = (id: string, nome: string): ModeloEx => catalogo.find(m => m.template_id === id) ?? { template_id: id, nome, musculo: null }

  // Aparelhos acesos: quantos exercícios do treino mostrado usam cada um.
  const acesos = useMemo(() => { const a: Record<string, number> = {}; for (const e of exs) { const k = aparelhoDe(e.nome) ?? 'maquinas'; a[k] = (a[k] ?? 0) + 1 } return a }, [exs])
  const marcados = pref.aparelhos ?? APARELHOS.map(a => a.key)
  const doAparelho = (key: string) => (dados?.exercicios ?? []).filter(e => (aparelhoDe(e.nome) ?? 'maquinas') === key)

  if (!rotinas.length || !LETRAS.some(l => plano.letras[l])) return <><CriarAbc irNovo={irNovo} irRotinas={irRotinas} temRotinas={rotinas.length > 0} /><AguaDia /></>
  const feitoHoje = deHoje?.feito
  return (
    <div className="tr-hoje">
      <div className="tr-dia">
        {letra && <span className="tr-letra" aria-hidden>{letra}</span>}
        <div className="tr-dia-txt">
          <small>{feitoHoje ? 'Feito hoje' : deHoje ? 'Treino de hoje' : 'Hoje é descanso'}{!deHoje && proximos[0] ? ` · próximo: ${proximos[0].letra} ${DIAS_CURTOS[diaSemana(proximos[0].data)].toLowerCase()} ${dm(proximos[0].data)}` : ''}</small>
          <b>{rotina?.titulo ?? (letra ? `Treino ${letra}` : 'Escolha as rotinas')}</b>
        </div>
        <div className="segmentos tr-letras">{(['A', 'B', 'C'] as Letra[]).filter(l => plano.letras[l]).map(l => <button key={l} aria-pressed={letra === l} onClick={() => setLetra(l)}>{l}</button>)}</div>
      </div>
      {plano.adivinhado && <p className="tr-aviso">Liguei A, B e C pelos títulos das rotinas. <button onClick={irRotinas}>Conferir em Rotinas</button></p>}

      <div className="tr-proximos">{proximos.slice(0, 7).map(p => <div key={p.data} className={`${p.data === hoje ? 'hoje' : ''}${p.feito ? ' feito' : ''}`}><small>{DIAS_CURTOS[diaSemana(p.data)]} {Number(p.data.slice(8))}</small><b>{p.feito ? <Check size={18} /> : p.letra}</b></div>)}</div>

      <div className="mu-duas tr-hoje-grade">
        <div className="mu-bloco">
          <div className="mu-rot">Exercícios<small>{exs.length} · carga sugerida pela última vez</small></div>
          {exs.map((e, i) => {
            const ex: ExInfo | undefined = info.get(e.nome), alvo = e.series.find(s => s.tipo !== 'warmup') ?? e.series[0]
            const sug = progressao(ex?.sessao?.series ?? null, { reps: alvo?.reps ?? null, reps_max: alvo?.reps_max ?? null }, equipDe(modelo(e.template_id, e.nome)))
            const original = rotina!.exercicios[i]?.template_id ?? e.template_id
            return (
              <div key={`${e.template_id}${i}`} className="tr-ex">
                <span className="tr-ex-n">{i + 1}</span>
                <div className="tr-ex-corpo">
                  <button className="tr-ex-nome" onClick={() => abrirExercicio(e.nome)}>{e.nome}</button>
                  {e.trocadoDe && <small className="tr-trocado">no lugar de {e.trocadoDe} · só hoje (troque também no Hevy ao começar)</small>}
                  <small>{resumoSeries(e)}{ex?.sessao ? ` · última ${dm(ex.sessao.data)}: ${ex.sessao.series.map(s => `${s.peso_kg ?? 0}×${s.reps}`).join(', ')}` : ''}</small>
                  <span className={`tr-sug${sug.sobe ? ' sobe' : ''}`}><TrendingUp size={14} />{sug.texto}</span>
                </div>
                <button className="tr-ex-bt" onClick={() => setExplicando(e.nome)} aria-label={`Como fazer ${e.nome}`}><HelpCircle size={16} /></button>
                {e.trocadoDe
                  ? <button className="tr-ex-bt" disabled={ocupado} onClick={() => rodar(() => trocarHoje(original, null), 'Voltou ao original')} aria-label="Desfazer troca"><Undo2 size={16} /></button>
                  : <button className="tr-ex-bt" onClick={() => setTrocando({ ...e, original })} aria-label={`Trocar ${e.nome}`}><Repeat size={16} /></button>}
              </div>
            )
          })}
          {!exs.length && <p className="mu-suave">Essa rotina não tem exercícios no Hevy.</p>}
        </div>

        <div className="mu-pilha">
          <AguaDia />
          <Anilhas inicial={60} />
          <div className="mu-bloco tr-acad">
            <div className="mu-rot">Academia<small>os de hoje acendem · toque num aparelho</small></div>
            <Academia3D aparelhos={marcados} acesos={acesos} sel={aparelho} tocar={setAparelho} altura={420} />
          </div>
          {aparelho && <div className="mu-bloco">
            <div className="mu-rot">{APARELHOS.find(a => a.key === aparelho)?.nome}<small>{doAparelho(aparelho).length} exercícios já feitos aqui</small></div>
            {exs.filter(e => (aparelhoDe(e.nome) ?? 'maquinas') === aparelho).map(e => <div key={e.nome} className="mu-linha"><span className="meio"><b>{e.nome}</b><small>no treino de hoje · {resumoSeries(e)}</small></span></div>)}
            {doAparelho(aparelho).map(e => <button key={e.nome} className="mu-linha" onClick={() => abrirExercicio(e.nome)}>
              <span className="meio"><b>{e.nome}</b><small>{e.vezes}x · recorde {fmt(e.recorde.peso_kg)} kg × {e.recorde.reps}{e.evolucao.length > 1 ? ` · ${e.evolucao.at(-1)!.peso_kg >= e.evolucao[0].peso_kg ? '↑' : '↓'} de ${fmt(e.evolucao[0].peso_kg)} para ${fmt(e.evolucao.at(-1)!.peso_kg)} kg` : ''}</small></span></button>)}
            {!doAparelho(aparelho).length && <p className="mu-suave">Nenhum exercício feito neste aparelho ainda.</p>}
          </div>}
        </div>
      </div>

      <PlanoCorridaIA />
      {explicando && <ExplicarExecucao exercicio={explicando} fechar={() => setExplicando(null)} />}
      {trocando && <DialogoTrocar alvo={modelo(trocando.template_id, trocando.nome)} catalogo={catalogo} feitos={feitos} inventario={inventario}
        titulo="Trocar só hoje" fechar={() => setTrocando(null)} escolher={m => rodar(() => trocarHoje(trocando.original, { template_id: m.template_id, nome: m.nome }), `Hoje: ${m.nome}`)} />}
    </div>
  )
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
