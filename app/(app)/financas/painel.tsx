'use client'
// Hoje (protótipo aprovado em 15/12): faixa verde com a sobra do mês, em conta e por dia; o mês como pista; os próximos 7 dias; onde está o dinheiro.
import { useState } from 'react'
import { X } from 'lucide-react'
import { somarDias } from '@/lib/linguagem'
import { dias, recorrenciaDe } from '@/lib/financas'
import { BANCOS, Logo, brl, brl0, dm, sinal } from './comum'
import { raizId, type Dados, type Ir } from './tela'

export function Painel(p: Dados & { ir: Ir }) {
  const { resumo: r, hoje, inicio, fim, contas, categorias } = p
  const [sel, setSel] = useState<string | null>(null)
  const mov = new Set(categorias.filter(c => c.grupo === 'movimento').map(c => c.id))
  const tipo = new Map(contas.map(c => [c.id, c.tipo]))
  const recs = p.recorrencias.map(x => ({ ...x, valor: Number(x.valor) }))
  const txs = (p.transacoes ?? []).filter(t => (t.parcela ?? 1) === 1 || !t.parcela)
  // Gasto do dia: saídas que não são movimento, nem VR, nem conta fixa.
  const gastoDia = (d: string) => -txs.filter(t => t.data === d && t.valor < 0 && tipo.get(t.conta_id) !== 'vr' && !(t.categoria_id && mov.has(raizId(t.categoria_id, categorias)!))
    && !recorrenciaDe({ ...t, valor: Number(t.valor) }, recs)).reduce((s, t) => s + Number(t.valor), 0)
  const lista = Array.from({ length: dias(inicio, fim) }, (_, i) => somarDias(inicio, i))
  const atual = p.mes === p.mesHoje
  const vem = p.vencimentos ?? []

  // Dinheiro de verdade: saldo das correntes menos o que vence até o salário.
  const correntes = contas.filter(c => c.tipo === 'corrente')
  const temSaldo = correntes.some(c => p.saldos?.[c.id])
  const emConta = correntes.reduce((t, c) => t + (p.saldos?.[c.id]?.valor ?? 0), 0)
  const aPagar = vem.filter(v => v.tipo !== 'renda' && v.data >= hoje).reduce((t, v) => t + v.valor, 0)
  // Sem salário cadastrado o plano do mês não tem de onde partir: a sobra sai do saldo.
  const pelaConta = atual && r.renda <= 0 && temSaldo
  const sobra = pelaConta ? emConta - aPagar : r.livre
  const porDia = atual && r.diasRestantes ? Math.max(0, sobra) / r.diasRestantes : 0
  const gastos = lista.map(gastoDia)
  const gastou = gastos.reduce((s, g, i) => s + (lista[i] <= hoje ? g : 0), 0)
  const max = Math.max(porDia * 1.6, ...gastos, 1)
  const semana = vem.filter(v => v.tipo !== 'renda' && v.data >= hoje && v.data <= somarDias(hoje, 7))

  const listaDia = (d: string) => {
    const xs = txs.filter(t => t.data === d).sort((a, b) => a.valor - b.valor)
    return <div className="h-dia">
      <header><b>{d === hoje ? 'Hoje' : dm(d)}</b><button onClick={() => setSel(null)} aria-label="Fechar"><X size={18} /></button></header>
      {xs.length ? xs.map(t => { const c = categorias.find(x => x.id === t.categoria_id), cn = contas.find(x => x.id === t.conta_id)
        return <div className="h-li" key={t.id}><Logo conta={cn} t={18} /><span><b>{t.descricao}</b><small>{c?.nome ?? 'Sem categoria'}</small></span><b className={`num${t.valor > 0 ? ' pos' : ''}`}>{sinal(Number(t.valor))}</b></div> })
        : <p className="dica">Nada neste dia.</p>}
    </div>
  }

  return (
    <div className="hoje-fin">
      <section className="h-faixa">
        <span className="h-rot">{atual ? (sobra >= 0 ? 'Sobra do mês' : 'Passou do mês') : sobra >= 0 ? 'Sobrou no mês' : 'Passou no mês'}</span>
        <b className="titulo num h-grande">{brl0(Math.abs(sobra))}</b>
        <div className="h-pares">
          <div><small>Em conta hoje</small><b className="titulo num">{temSaldo ? brl0(emConta) : '—'}</b></div>
          {atual ? <div><small>Por dia · {r.diasRestantes} {r.diasRestantes === 1 ? 'dia' : 'dias'}</small><b className="titulo num">{brl0(porDia)}</b></div>
            : <div><small>Gastou no mês</small><b className="titulo num">{brl0(gastou)}</b></div>}
        </div>
        {pelaConta && <p className="h-nota">Sem salário cadastrado, a sobra é o saldo menos o que vence até {dm(fim)}. <button onClick={() => p.ir({ aba: 'fixas' })}>Cadastrar salário</button></p>}
      </section>

      <section>
        <div className="h-cab"><h2 className="titulo">O mês até aqui</h2><span>gastou <b className="num">{brl0(gastou)}</b></span></div>
        <div className="h-pista">
          <div className="h-barras">
            {lista.map((d, i) => { const g = gastos[i], futuro = d > hoje
              return <button key={d} className={`h-b${futuro ? ' futuro' : ''}${d === hoje ? ' hoje' : ''}${atual && g > porDia && porDia > 0 ? ' acima' : ''}${d === sel ? ' sel' : ''}`}
                style={{ height: futuro ? '100%' : `${Math.max(4, Math.min(g, max) / max * 100)}%` }}
                onClick={() => setSel(d === sel ? null : d)} aria-label={`${dm(d)}${g ? `: ${brl(g)}` : ''}`} /> })}
            {atual && porDia > 0 && <span className="h-limite" style={{ bottom: `${porDia / max * 100}%` }} />}
          </div>
          <div className="h-eixo"><span>{dm(inicio)}</span>{atual && <b>hoje</b>}<span>{dm(fim)}</span></div>
          {sel && listaDia(sel)}
        </div>
      </section>

      {atual && <section>
        <h2 className="titulo h-tit">Próximos 7 dias</h2>
        {semana.length ? <div className="h-faixas">{semana.map((v, i) => <div key={i} className="h-f" style={{ '--c': v.data === hoje ? 'var(--eu)' : 'var(--casa)' } as React.CSSProperties}>
          <span className="num">{v.data === hoje ? 'HOJE' : dm(v.data)}</span><b>{v.nome}</b><b className="num">{brl(v.valor)}</b></div>)}</div>
          : <p className="dica">Nada vence nos próximos 7 dias.</p>}
      </section>}

      <section>
        <h2 className="titulo h-tit">Onde está o dinheiro</h2>
        {contas.length ? <div className="h-cartoes">{contas.map(c => { const s = p.saldos?.[c.id]
          const cor = c.tipo === 'cartao' ? '#000' : c.tipo === 'poupanca' ? 'var(--dinheiro)' : c.tipo === 'vr' ? 'var(--casa)' : BANCOS[c.banco]?.cor ?? '#6b6b70'
          const escuro = c.tipo !== 'poupanca' && c.tipo !== 'vr'
          return <button key={c.id} className="h-cartao" style={{ background: cor, color: escuro ? '#fff' : '#000' }}
            onClick={() => p.ir(c.tipo === 'cartao' ? { aba: 'cartao', cartao: c.id } : { aba: 'contas' })}>
            <span className="h-ct"><b>{c.nome}</b><small>{c.tipo === 'cartao' ? 'Cartão' : c.tipo === 'poupanca' ? 'Guardado' : c.tipo === 'vr' ? 'Vale' : 'Conta'}</small></span>
            <span><small>{s?.rotulo ?? 'sem saldo'}{s?.atualizado ? ` · ${dm(s.atualizado)}` : ''}</small><b className="titulo num">{s ? brl0(s.valor) : '—'}</b></span>
          </button> })}</div>
          : <button className="h-revisar" onClick={() => p.ir({ aba: 'contas' })}><span>Conecte seus bancos</span><b>Conectar</b></button>}
      </section>

      {p.revisar.length > 0 && <button className="h-revisar" onClick={() => p.ir({ aba: 'transacoes', cat: null, f: null })}>
        <span>{p.revisar.length} {p.revisar.length === 1 ? 'gasto sem categoria' : 'gastos sem categoria'}</span><b>Revisar</b></button>}
    </div>
  )
}
