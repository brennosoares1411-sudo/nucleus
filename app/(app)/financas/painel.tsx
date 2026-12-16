'use client'
// Início (protótipo aprovado em 16/12, 4ª rodada): tenho agora com os bancos, a fatura de hoje como cupom saindo do cartão preto,
// gastei hoje, limites, próximas contas e para onde foi o mês. "Para revisar" só avisa e leva ao Extrato.
import { useState } from 'react'
import { ArrowRight, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { somarDias } from '@/lib/linguagem'
import { nomeDe, seloOrcamento } from '@/lib/financas'
import type { Transacao } from '@/lib/financas-banco'
import { BANCOS, IconeCat, brl, brl0, corCat, dm, nomeMes, raiz } from './comum'
import type { Dados, Ir } from './tela'

/** Saída que é gasto de verdade: não é movimento (transferência, fatura, caixinha) nem vale-refeição. */
export function ehGasto(t: Transacao, p: Pick<Dados, 'contas' | 'categorias'>) {
  if (t.valor >= 0) return false
  const ct = p.contas.find(c => c.id === t.conta_id)
  if (!ct || ct.tipo === 'vr' || ct.tipo === 'poupanca') return false
  const c = raiz(p.categorias.find(x => x.id === t.categoria_id), p.categorias)
  return c?.grupo !== 'movimento'
}

export function Painel(p: Dados & { ir: Ir }) {
  const { hoje, contas, categorias, resumo: r } = p
  const saldos = p.saldos ?? {}
  const dinheiro = contas.filter(c => c.tipo === 'corrente' || c.tipo === 'poupanca')
  const total = dinheiro.reduce((s, c) => s + (saldos[c.id]?.valor ?? 0), 0)
  const temSaldo = dinheiro.some(c => saldos[c.id])
  const ultimos = p.ultimos ?? []

  // Evolução de 30 dias: anda para trás a partir do total de hoje, desfazendo cada dia.
  const ids = new Set(dinheiro.map(c => c.id))
  const dias30 = Array.from({ length: 31 }, (_, i) => somarDias(hoje, i - 30))
  const porDia = new Map<string, number>()
  for (const t of ultimos) if (ids.has(t.conta_id)) porDia.set(t.data, (porDia.get(t.data) ?? 0) + Number(t.valor))
  const evolucao: number[] = []
  let acc = total
  for (let i = dias30.length - 1; i >= 0; i--) { evolucao.unshift(acc); acc -= porDia.get(dias30[i]) ?? 0 }
  const delta = total - evolucao[0]

  const gastos = ultimos.filter(t => ehGasto(t, p) && (t.parcela ?? 1) <= 1)
  const gastoDe = (d: string) => -gastos.filter(t => t.data === d).reduce((s, t) => s + Number(t.valor), 0)
  const dias14 = dias30.slice(-14)
  const barras = dias14.map(gastoDe)
  const hojeLista = gastos.filter(t => t.data === hoje).sort((a, b) => a.valor - b.valor)
  const gastoHoje = barras.at(-1) ?? 0
  const media = barras.slice(0, -1).reduce((s, v) => s + v, 0) / Math.max(1, barras.length - 1)

  const faturas = p.faturasAbertas ?? []
  const [cartao, setCartao] = useState(faturas[0]?.conta.id ?? '')
  const fat = faturas.find(f => f.conta.id === cartao) ?? faturas[0]

  const limites = categorias.filter(c => !c.pai_id && c.orcamento && c.grupo === 'despesa')
    .map(c => ({ c, gasto: r.porCat[c.id] ?? 0, limite: Number(c.orcamento) })).sort((a, b) => b.gasto / b.limite - a.gasto / a.limite).slice(0, 5)
  const proximas = (p.vencimentos ?? []).filter(v => v.data >= hoje).slice(0, 5)
  const mesCats = Object.entries(r.porCat).map(([id, v]) => ({ c: categorias.find(x => x.id === id)!, v })).filter(x => x.c && x.v > 0).sort((a, b) => b.v - a.v)
  const saiu = mesCats.reduce((s, x) => s + x.v, 0)

  return (
    <div className="fin-inicio">
      {p.revisar.length > 0 && <button className="fi-revisa" onClick={() => p.ir({ aba: 'transacoes', cat: null, f: null })}>
        <Sparkles size={18} />{p.revisar.length} {p.revisar.length === 1 ? 'compra nova para revisar' : 'compras novas para revisar'}<span>no Extrato <ArrowRight size={14} /></span></button>}

      <div className="fi-linha1">
        <section className="fi-card fi-tenho">
          <span className="fi-rot">Tenho agora · {dinheiro.length} {dinheiro.length === 1 ? 'conta' : 'contas'}</span>
          {temSaldo ? <b className="fi-total num">{brl(total).replace(/,(\d\d)$/, '')}<small>,{brl(total).slice(-2)}</small></b>
            : <b className="fi-total">—</b>}
          {temSaldo && Math.abs(delta) >= 1 && <span className={`fi-delta${delta < 0 ? ' neg' : ''}`}>{delta >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {brl0(Math.abs(delta))} {delta >= 0 ? 'a mais' : 'a menos'} que em {dm(dias30[0])}</span>}
          {temSaldo && <Evolucao valores={evolucao} />}
          {!temSaldo && <p className="dica">Conecte os bancos (ou informe o saldo de hoje) em Planejar › Bancos.</p>}
          <div className="fi-bancos">
            {contas.filter(c => c.tipo !== 'cartao').map(c => <button key={c.id} className="fi-banco" style={{ '--b': c.tipo === 'vr' ? '#00a443' : (BANCOS[c.banco] ?? BANCOS.outro).cor } as React.CSSProperties}
              onClick={() => p.ir({ aba: 'transacoes', conta: c.id })}>
              <span className="n">{c.nome}</span><span className="v num">{saldos[c.id] ? brl(saldos[c.id].valor) : '—'}</span>
              <small>{c.tipo === 'poupanca' ? 'caixinha' : c.tipo === 'vr' ? 'vale-refeição · fora do total' : saldos[c.id]?.atualizado ? `até ${dm(saldos[c.id].atualizado!)}` : 'conta corrente'}</small>
            </button>)}
          </div>
        </section>

        <section className="fi-fat-col">
          {fat ? <>
            <div className="fi-fatura">
              <div className="fi-fat-topo"><span className="fi-rot">Fatura de hoje</span>
                {faturas.length > 1 && <div className="fi-troca">{faturas.map(f => <button key={f.conta.id} aria-pressed={f.conta.id === fat.conta.id} onClick={() => setCartao(f.conta.id)}>{f.conta.nome}</button>)}</div>}</div>
              <b className="fi-vf num">{brl(fat.total).replace(/,(\d\d)$/, '')}<small>,{brl(fat.total).slice(-2)}</small></b>
              <div className="fi-info"><span className="fi-tag">vence {dm(fat.venc)}</span>aberta · {fat.conta.nome}{fat.fechada ? ` · a fechada (${brl(fat.fechada.valor)}) vence ${dm(fat.fechada.data)}` : ''}</div>
            </div>
            <div className="fi-fenda" />
            <div className="fi-cupom" key={fat.conta.id}>
              {fat.itens.slice(0, 7).map(t => <div key={t.id} className={`l${t.data === hoje ? ' hoje' : ''}`}><span>{dm(t.data)} {nomeDe(t)}</span><span>{Math.abs(Number(t.valor)).toFixed(2).replace('.', ',')}</span></div>)}
              {fat.itens.length === 0 && <div className="l"><span>nenhuma compra ainda</span><span /></div>}
              {fat.itens.length > 7 && <button className="mais" onClick={() => p.ir({ aba: 'cartao', cartao: fat.conta.id })}>ver as {fat.itens.length} compras da fatura</button>}
              <hr />
              <div className="l tot"><span>TOTAL ATÉ AGORA</span><span>{fat.total.toFixed(2).replace('.', ',')}</span></div>
              {fat.itens.some(t => t.data === hoje) && <div className="d">em verde: compras de hoje</div>}
            </div>
          </> : <div className="fi-card"><span className="fi-rot">Fatura</span><p className="dica">Cadastre um cartão com dia de fechamento e vencimento em Planejar › Bancos.</p></div>}
        </section>
      </div>

      <div className="fi-linha2">
        <section className="fi-card fi-hoje">
          <span className="fi-rot">Gastei hoje</span>
          <b className="fi-vh num">{brl(gastoHoje)}</b>
          <span className="fi-sub">{hojeLista.length} {hojeLista.length === 1 ? 'compra' : 'compras'} · sua média é {brl0(media)} por dia</span>
          <div className="fi-barras">{barras.map((v, i) => <i key={i} title={`${dm(dias14[i])}: ${brl(v)}`} style={{ height: `${Math.max(4, v / Math.max(1, ...barras) * 100)}%` }} />)}</div>
          <div className="fi-compras">{hojeLista.slice(0, 5).map(t => { const c = categorias.find(x => x.id === t.categoria_id)
            return <div key={t.id} className="fi-cp"><IconeCat c={c} todas={categorias} /><span>{nomeDe(t)}</span><b className="num">{brl(-Number(t.valor))}</b></div> })}
            {hojeLista.length === 0 && <span className="fi-sub">Nada gasto hoje ainda.</span>}</div>
        </section>

        <section className="fi-card">
          <h3 className="fi-h3">Limites do mês <button onClick={() => p.ir({ aba: 'orcamento' })}>editar</button></h3>
          {limites.length ? limites.map(({ c, gasto, limite }) => { const selo = seloOrcamento(gasto, limite, r.ritmo)
            return <div key={c.id} className={`fi-lm ${selo}`}><div className="t"><span>{c.nome}</span><small>{gasto > limite ? `passou ${brl0(gasto - limite)}` : `faltam ${brl0(limite - gasto)}`}</small></div>
              <div className="tr" style={{ '--c': selo === 'passou' ? '#ff4d5e' : corCat(c, categorias) } as React.CSSProperties}><i style={{ width: `${Math.min(100, gasto / limite * 100)}%` }} /></div></div> })
            : <p className="dica">Nenhum limite ainda. Defina em Planejar › Limites.</p>}
        </section>

        <section className="fi-card">
          <h3 className="fi-h3">Próximas contas <button onClick={() => p.ir({ aba: 'fixas' })}>todas</button></h3>
          {proximas.length ? proximas.map((v, i) => { const ct = contas.find(c => c.id === v.conta_id)
            const cor = v.tipo === 'renda' ? 'var(--dinheiro)' : v.tipo === 'fatura' ? (BANCOS[ct?.banco ?? 'outro'] ?? BANCOS.outro).cor : 'var(--casa)'
            return <div key={i} className={`fi-px${v.tipo === 'fatura' && v.data <= somarDias(hoje, 7) ? ' urg' : ''}`}>
              <span className="dt" style={{ '--c': cor } as React.CSSProperties}><small>{nomeMes(v.data.slice(0, 7)).slice(0, 3)}</small><b>{v.data.slice(8, 10)}</b></span>
              <span className="nm">{v.nome}<small>{v.tipo === 'renda' ? 'entra' : v.tipo === 'fatura' ? 'fatura' : 'fixa'}{v.data === hoje ? ' · hoje' : ''}</small></span>
              <b className={`num${v.tipo === 'renda' ? ' pos' : ''}`}>{v.tipo === 'renda' ? '+' : ''}{brl(v.valor)}</b></div> })
            : <p className="dica">Nada para pagar nas próximas semanas.</p>}
        </section>
      </div>

      {saiu > 0 && <section className="fi-card fi-mes">
        <div className="fi-mes-cab"><h3 className="fi-h3">Para onde foi {nomeMes(p.mes)}</h3><b className="num">{brl0(saiu)}</b><span>saiu até hoje</span></div>
        <div className="fi-pilha">{mesCats.map(x => <button key={x.c.id} style={{ '--c': corCat(x.c, categorias), flex: x.v } as React.CSSProperties} title={`${x.c.nome}: ${brl(x.v)}`}
          onClick={() => p.ir({ aba: 'transacoes', cat: x.c.id })}>{x.v / saiu > .12 ? x.c.nome : ''}</button>)}</div>
        <div className="fi-leg">{mesCats.map(x => <span key={x.c.id} style={{ '--c': corCat(x.c, categorias) } as React.CSSProperties}>{x.c.nome} <b className="num">{brl0(x.v)}</b></span>)}</div>
      </section>}
    </div>
  )
}

function Evolucao({ valores }: { valores: number[] }) {
  const mx = Math.max(...valores), mn = Math.min(...valores), alt = mx - mn || 1
  const pts = valores.map((v, i) => `${(i / (valores.length - 1) * 300).toFixed(1)},${(56 - (v - mn) / alt * 50).toFixed(1)}`).join(' ')
  return <svg className="fi-evo" viewBox="0 0 300 60" preserveAspectRatio="none" role="img" aria-label="Saldo nos últimos 30 dias">
    <defs><linearGradient id="fi-g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--dinheiro)" stopOpacity=".45" /><stop offset="1" stopColor="var(--dinheiro)" stopOpacity="0" /></linearGradient></defs>
    <polygon points={`0,60 ${pts} 300,60`} fill="url(#fi-g)" /><polyline points={pts} fill="none" stroke="var(--dinheiro)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
  </svg>
}
