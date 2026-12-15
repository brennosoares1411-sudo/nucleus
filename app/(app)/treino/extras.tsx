'use client'
// Saúde e treino, ideias escolhidas: água do dia com garrafa (F34, E40), anilhas (E37), explicar execução (IA19) e plano de corrida (IA23).
import { useEffect, useState, useTransition } from 'react'
import { Droplets, Sparkles } from 'lucide-react'
import { Dialogo } from '../mundo-comum'
import { explicarExecucao, lerAgua, planoDeCorrida, somarAgua, type PlanoCorrida } from './acoes-extra'
const META_AGUA_ML = 2500

/** F34 + E40: um toque soma um copo; a garrafa enche até a meta. */
export function AguaDia() {
  const [ml, setMl] = useState<number | null>(null)
  const [semana, setSemana] = useState<{ dia: string; ml: number }[]>([])
  const [ocupado, iniciar] = useTransition()
  useEffect(() => { lerAgua().then(r => { if (!r.erro) { setMl(r.ml ?? 0); setSemana(r.semana ?? []) } }) }, [])
  const mudar = (d: number) => { setMl(m => Math.max(0, (m ?? 0) + d)); iniciar(async () => { const r = await somarAgua(d); if (r.ml != null) setMl(r.ml) }) }
  const pct = Math.min(100, ((ml ?? 0) / META_AGUA_ML) * 100)
  return (
    <div className="mu-bloco agua-dia">
      <div className="mu-rot">Água de hoje<small>meta {META_AGUA_ML / 1000} L</small></div>
      <div className="agua-corpo">
        <div className="garrafa" role="img" aria-label={`${ml ?? 0} mililitros de ${META_AGUA_ML}`}><i className="agua" style={{ height: `${pct}%` }} /></div>
        <div className="agua-ctl">
          <b className="titulo">{ml == null ? '—' : ml >= 1000 ? `${(ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L` : `${ml} ml`}</b>
          <small>{ml != null && ml >= META_AGUA_ML ? 'Meta batida!' : ml != null ? `faltam ${Math.max(0, META_AGUA_ML - ml)} ml` : ''}</small>
          <div className="mu-acoes" style={{ marginTop: 6 }}>
            <button className="botao" disabled={ocupado || ml == null} onClick={() => mudar(250)}><Droplets size={16} />+250 ml</button>
            <button className="botao secundario" disabled={ocupado || ml == null} onClick={() => mudar(500)}>+500</button>
            <button className="botao secundario" disabled={ocupado || !ml} onClick={() => mudar(-250)} aria-label="Tirar 250 ml">−</button>
          </div>
        </div>
      </div>
      {semana.length > 1 && <div className="agua-semana" aria-label="Últimos 7 dias">{semana.map(s => <span key={s.dia} title={`${s.dia.slice(8)}/${s.dia.slice(5, 7)}: ${s.ml} ml`}><i style={{ height: `${Math.min(100, s.ml / META_AGUA_ML * 100)}%` }} /></span>)}</div>}
    </div>
  )
}

const ANILHAS = [{ kg: 25, cor: '#e5484d', h: 84 }, { kg: 20, cor: '#3b6cf0', h: 78 }, { kg: 15, cor: '#f0c43b', h: 70 }, { kg: 10, cor: '#34a853', h: 60 }, { kg: 5, cor: '#f2f2f2', h: 48 }, { kg: 2.5, cor: '#222', h: 38 }, { kg: 1.25, cor: '#999', h: 30 }]

/** Anilhas por lado para chegar na carga, com a barra desenhada. */
export function calcularAnilhas(alvo: number, barra: number) {
  let resto = (alvo - barra) / 2
  const lado: number[] = []
  if (resto < 0) return { lado, sobra: 0, abaixo: true }
  for (const a of ANILHAS) while (resto + 1e-9 >= a.kg) { lado.push(a.kg); resto -= a.kg }
  return { lado, sobra: Math.round(resto * 2 * 100) / 100, abaixo: false }
}

/** E37: calculadora de anilhas. */
export function Anilhas({ inicial = 60 }: { inicial?: number }) {
  const [alvo, setAlvo] = useState(String(inicial))
  const [barra, setBarra] = useState(20)
  const kg = Number(alvo.replace(',', '.')) || 0
  const r = calcularAnilhas(kg, barra)
  return (
    <div className="mu-bloco anilhas">
      <div className="mu-rot">Anilhas<small>por lado da barra</small></div>
      <div className="mu-em-linha">
        <label className="mu-campo"><span>Carga total (kg)</span><input inputMode="decimal" value={alvo} onChange={e => setAlvo(e.target.value)} /></label>
        <label className="mu-campo"><span>Barra</span><select value={barra} onChange={e => setBarra(Number(e.target.value))}><option value={20}>20 kg (olímpica)</option><option value={15}>15 kg</option><option value={10}>10 kg</option><option value={7}>7 kg (EZ)</option></select></label>
      </div>
      <div className="barra-desenho" aria-hidden="true">
        {[...r.lado].reverse().map((k, i) => { const a = ANILHAS.find(x => x.kg === k)!; return <i key={`e${i}`} style={{ background: a.cor, height: a.h }}>{k}</i> })}
        <span className="haste" />
        {r.lado.map((k, i) => { const a = ANILHAS.find(x => x.kg === k)!; return <i key={`d${i}`} style={{ background: a.cor, height: a.h }}>{k}</i> })}
      </div>
      <p className="dica">{r.abaixo ? `Menos que a barra (${barra} kg).` : r.lado.length ? <>Cada lado: <b>{r.lado.join(' + ')} kg</b>{r.sobra ? ` · faltam ${r.sobra} kg (não há anilha menor)` : ''}</> : 'Só a barra.'}</p>
    </div>
  )
}

/** IA19: botão pequeno por exercício, abre os passos. */
export function ExplicarExecucao({ exercicio, fechar }: { exercicio: string; fechar: () => void }) {
  const [r, setR] = useState<Awaited<ReturnType<typeof explicarExecucao>> | null>(null)
  useEffect(() => { let vivo = true; explicarExecucao(exercicio).then(x => vivo && setR(x)); return () => { vivo = false } }, [exercicio])
  return (
    <Dialogo titulo={exercicio} fechar={fechar}>
      {!r && <p className="mu-suave">Pensando…</p>}
      {r?.erro && <p className="mu-suave">{r.erro}</p>}
      {r?.passos && <div className="mu-bloco"><div className="mu-rot">Como fazer</div><ol className="tr-passos">{r.passos.map((p, i) => <li key={i}>{p}</li>)}</ol></div>}
      {r?.erros && r.erros.length > 0 && <div className="mu-bloco"><div className="mu-rot">Erros comuns</div><ul className="tr-passos">{r.erros.map((p, i) => <li key={i}>{p}</li>)}</ul></div>}
      {r?.dica && <p className="dica"><Sparkles size={14} /> {r.dica}</p>}
      {r && !r.erro && <small className="mu-suave">Gerado pela IA (só o nome do exercício foi enviado). Na dúvida, peça a um profissional.</small>}
    </Dialogo>
  )
}

/** IA23: plano de corrida. */
export function PlanoCorridaIA() {
  const [f, setF] = useState({ meta: '5 km', nivel: 'Nunca corri', semanas: 8, dias: 3 })
  const [plano, setPlano] = useState<PlanoCorrida | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, iniciar] = useTransition()
  return (
    <details className="mu-bloco corrida">
      <summary><b>Plano de corrida</b> <small className="mu-suave">com IA</small></summary>
      <form className="mu-em-linha" onSubmit={e => { e.preventDefault(); setErro(''); iniciar(async () => { const r = await planoDeCorrida(f); if (r.erro) setErro(r.erro); else setPlano(r.plano ?? null) }) }}>
        <label className="mu-campo"><span>Meta</span><select value={f.meta} onChange={e => setF({ ...f, meta: e.target.value })}>{['5 km', '10 km', '21 km'].map(m => <option key={m}>{m}</option>)}</select></label>
        <label className="mu-campo"><span>Nível</span><select value={f.nivel} onChange={e => setF({ ...f, nivel: e.target.value })}>{['Nunca corri', 'Corro um pouco', 'Corro regularmente'].map(m => <option key={m}>{m}</option>)}</select></label>
        <label className="mu-campo"><span>Semanas</span><input type="number" min={4} max={16} value={f.semanas} onChange={e => setF({ ...f, semanas: Number(e.target.value) })} /></label>
        <label className="mu-campo"><span>Dias/semana</span><input type="number" min={2} max={5} value={f.dias} onChange={e => setF({ ...f, dias: Number(e.target.value) })} /></label>
        <button className="botao" disabled={ocupado}><Sparkles size={16} />{ocupado ? 'Montando…' : 'Montar plano'}</button>
      </form>
      {erro && <p className="mu-suave">{erro}</p>}
      {plano && <div className="corrida-plano">{plano.semanas.map(s => <div key={s.semana}><b>Semana {s.semana}</b><ul>{s.treinos.map((t, i) => <li key={i}>{t}</li>)}</ul></div>)}
        {plano.aviso && <p className="dica">{plano.aviso}</p>}</div>}
    </details>
  )
}
