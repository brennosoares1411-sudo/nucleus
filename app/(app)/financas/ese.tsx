'use client'
// "E se eu comprar…" (fase 12): responde as duas perguntas, "posso comprar agora?" e "quando vou poder?", com a conta inteira à mostra.
import { useState } from 'react'
import { dias, previsaoSaldo, somarMeses } from '@/lib/financas'
import { somarDias } from '@/lib/linguagem'
import { brl, brl0, dm, nomeMes } from './comum'
import type { BaseEse } from './tela'

const PARC = [1, 3, 6, 10, 12]

export function Ese({ e, hoje, mesHoje, reserva, sobraMes, compra }: { e: BaseEse; hoje: string; mesHoje: string; reserva: number; sobraMes: number; compra?: { nome: string; valor: number } }) {
  const [texto, setTexto] = useState(compra?.valor ? String(Math.round(compra.valor)) : '')
  const [parc, setParc] = useState(1)
  const v = Number(texto.replace(/\./g, '').replace(',', '.')) || 0
  const diasAte = Math.max(0, dias(hoje, e.salario) - 1)
  const ate = e.fixas + e.ritmo * diasAte
  const livre = e.contas + e.caixinhas - e.faturas - ate - reserva
  const agora = parc === 1 ? v : v / parc
  const cabe = v > 0 && agora <= livre && (parc === 1 || agora <= sobraMes)
  // Saldo no fim de cada um dos próximos 4 meses: o que sobra hoje + o que costuma sobrar por mês − a compra.
  const meses = Array.from({ length: 4 }, (_, i) => ({ mes: somarMeses(mesHoje, i), saldo: livre + reserva - (parc === 1 ? v : agora * Math.min(parc, i + 1)) + Math.max(0, sobraMes) * i }))
  let quando: number | null = null
  if (v > 0 && !cabe && sobraMes > 0) { let i = 1; while (livre - v + sobraMes * i < 0 && i < 60) i++; quando = i < 60 ? i : null }
  const em12 = v / 12

  return (
    <section className="ese">
      <div>
        <h2 className="ese-h">E se eu comprar…</h2>
        <label className="ese-rot" htmlFor="ese-v">Quanto</label>
        <div className="ese-valor"><span>R$</span><input id="ese-v" inputMode="decimal" placeholder="0" value={texto} onChange={x => setTexto(x.target.value.replace(/[^\d.,]/g, ''))} /></div>
        {e.desejos.length > 0 && <><span className="ese-rot">Ou da Wishlist</span>
          <div className="ese-wl">{e.desejos.map(d => <button key={d.nome} onClick={() => setTexto(String(Math.round(d.valor)))}>{d.nome} · {brl0(d.valor)}</button>)}</div></>}
        <span className="ese-rot">Como pagar</span>
        <div className="ese-parc">{PARC.map(p => <button key={p} aria-pressed={p === parc} onClick={() => setParc(p)}>{p === 1 ? 'à vista' : `${p}x`}</button>)}</div>
      </div>
      <div className="ese-resp">
        {v > 0 ? <>
          <div className={`ese-sim ${cabe ? 's' : 'n'}`}>{cabe ? 'Pode comprar' : 'Agora não'}</div>
          <p className="ese-por">{cabe ? <>Depois da compra ainda sobram <b>{brl0(livre - (parc === 1 ? v : 0))}</b> livres até o salário, sem tocar na reserva de {brl0(reserva)}.{parc > 1 && <> A parcela de {brl0(agora)} cabe no que costuma sobrar por mês ({brl0(sobraMes)}).</>}</>
            : sobraMes <= 0 ? <>Hoje o mês fecha sem sobra (renda menos fixas, parcelas e o dia a dia médio), então não dá para juntar para essa compra.</>
            : <>{quando ? <>Juntando {brl0(sobraMes)} por mês (o que costuma sobrar), dá para comprar à vista no fim de <b>{nomeMes(somarMeses(mesHoje, quando))}</b>, sem tocar na reserva.</> : <>Nem juntando {brl0(sobraMes)} por mês dá nos próximos 5 anos.</>}
              {parc === 1 && em12 <= sobraMes && em12 <= livre + v && <> Ou em 12x de {brl0(em12)} já cabe hoje.</>}</>}</p>
        </> : <p className="ese-por">Digite um valor ou escolha da Wishlist. A conta abaixo é o que você tem livre até o salário de {dm(e.salario)}.</p>}
        <div className="ese-conta">
          <span>Contas ({e.nContas} {e.nContas === 1 ? 'banco' : 'bancos'})</span><span>{brl(e.contas)}</span>
          {e.caixinhas > 0 && <><span>Caixinhas sem meta</span><span>+ {brl(e.caixinhas)}</span></>}
          <span>Faturas até {dm(e.salario)}</span><span>− {brl(e.faturas)}</span>
          <span>Fixas e dia a dia até {dm(e.salario)} <small>({brl0(e.ritmo)}/dia × {diasAte})</small></span><span>− {brl(ate)}</span>
          <span>Reserva mínima</span><span>− {brl(reserva)}</span>
          <span className="r">Livre até o salário</span><span className={`r${livre < 0 ? ' neg' : ''}`}>{brl(livre)}</span>
        </div>
        {v > 0 && <div className="ese-meses">{meses.map(m => <div key={m.mes} className={m.saldo < reserva ? 'baixo' : ''}><small>fim de {nomeMes(m.mes)}</small><b className="num">{brl0(m.saldo)}</b></div>)}</div>}
      </div>
    </section>
  )
}

/** Linha do saldo até o salário: desce com o gasto médio e dá um degrau em cada vencimento. */
export function SaldoAteSalario({ e, hoje }: { e: BaseEse; hoje: string }) {
  const fim = somarDias(e.salario, -1)
  const prev = previsaoSaldo({ saldo: e.contas, hoje, fim, ritmo: e.ritmo, pagamentos: e.pagamentos })
  if (prev.pontos.length < 2) return null
  const W = 760, H = 150, pad = 8
  const ys = prev.pontos.map(p => p.saldo), topo = Math.max(...ys, 1), base = Math.min(...ys, 0)
  const x = (i: number) => pad + i / (prev.pontos.length - 1) * (W - 2 * pad)
  const y = (v: number) => pad + (topo - v) / (topo - base || 1) * (H - 2 * pad)
  const linha = prev.pontos.map((p, i) => `${x(i).toFixed(1)},${y(p.saldo).toFixed(1)}`).join(' ')
  const negativo = prev.final < 0
  return (
    <section className="ese-prev">
      <div className="h-cab"><h2 className="ese-h">Saldo até o salário</h2><span>{negativo ? 'não chega' : 'chega com'} <b className="num">{brl0(prev.final)}</b></span></div>
      <div className="h-prev">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Previsão do saldo até ${dm(fim)}`}>
          <line x1={pad} x2={W - pad} y1={y(0)} y2={y(0)} className="zero" />
          <polyline points={linha} className={negativo ? 'neg' : ''} />
          {prev.pontos.map((p, i) => e.pagamentos.some(v => v.data === p.data) && <circle key={p.data} cx={x(i)} cy={y(p.saldo)} r="3.5" />)}
        </svg>
        <div className="h-eixo"><span>hoje {brl0(prev.pontos[0].saldo)}</span><span>{dm(fim)}</span></div>
        <p className="dica">{negativo && prev.zera ? <>No ritmo de {brl0(e.ritmo)} por dia, o saldo das contas acaba em <b>{dm(prev.zera)}</b>, {dias(prev.zera, fim)} {dias(prev.zera, fim) === 1 ? 'dia' : 'dias'} antes do salário.</>
          : <>Contas correntes, descontando o que vence ({e.pagamentos.length} {e.pagamentos.length === 1 ? 'conta' : 'contas'}) e um gasto médio de {brl0(e.ritmo)} por dia. Os pontos são os vencimentos.</>}</p>
      </div>
    </section>
  )
}
