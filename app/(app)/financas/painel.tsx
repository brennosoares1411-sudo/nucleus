'use client'
// Painel (direção D): "R$ X por dia", o mês dia a dia (o dia tocado se abre), o que vem aí, a conta do salário e as contas.
import { useEffect, useRef, useState } from 'react'
import { CircleCheck, Gauge, X } from 'lucide-react'
import { somarDias } from '@/lib/linguagem'
import { dias, recorrenciaDe } from '@/lib/financas'
import { CartaoBanco, Cofre, Logo, brl, brl0, dm, nomeMes, sinal } from './comum'
import { raizId, type Dados, type Ir } from './tela'

export function Painel(p: Dados & { ir: Ir }) {
  const { resumo: r, hoje, inicio, fim, contas, categorias } = p
  const [sel, setSel] = useState<string | null>(null)
  const pista = useRef<HTMLDivElement>(null)
  const mov = new Set(categorias.filter(c => c.grupo === 'movimento').map(c => c.id))
  const tipo = new Map(contas.map(c => [c.id, c.tipo]))
  const recs = p.recorrencias.map(x => ({ ...x, valor: Number(x.valor) }))
  const txs = (p.transacoes ?? []).filter(t => (t.parcela ?? 1) === 1 || !t.parcela)
  // Gasto do dia na pista: saídas que não são movimento, nem VR, nem conta fixa (a fixa já está separada).
  const gastoDia = (d: string) => -txs.filter(t => t.data === d && t.valor < 0 && tipo.get(t.conta_id) !== 'vr' && !(t.categoria_id && mov.has(raizId(t.categoria_id, categorias)!))
    && !recorrenciaDe({ ...t, valor: Number(t.valor) }, recs)).reduce((s, t) => s + Number(t.valor), 0)
  const lista = Array.from({ length: dias(inicio, fim) }, (_, i) => somarDias(inicio, i))
  const atual = p.mes === p.mesHoje
  const vem = p.vencimentos ?? []
  // Dinheiro de verdade: saldo das contas correntes menos o que ainda vence até o salário (faturas e fixas).
  const correntes = contas.filter(c => c.tipo === 'corrente')
  const temSaldo = correntes.some(c => p.saldos?.[c.id])
  const emConta = correntes.reduce((t, c) => t + (p.saldos?.[c.id]?.valor ?? 0), 0)
  const aPagar = vem.filter(v => v.tipo !== 'renda' && v.data >= hoje).reduce((t, v) => t + v.valor, 0)
  // Sem salário cadastrado o plano do mês não tem de onde partir: o "por dia" sai do saldo.
  const pelaConta = atual && r.renda <= 0 && temSaldo
  const caixa = emConta - aPagar
  const porDia = pelaConta ? (r.diasRestantes ? Math.max(0, caixa) / r.diasRestantes : 0) : r.porDia
  const passos: { nome: string; dica: string; feito: boolean; aba: string }[] = [
    { nome: 'Conectar os bancos', dica: 'Em Bancos, pelo Meu Pluggy: tudo entra sozinho.', feito: contas.length > 0, aba: 'contas' },
    { nome: 'Cadastrar o salário', dica: 'Em Planejar › Salário e contas fixas, tipo renda.', feito: p.recorrencias.some(x => x.tipo === 'renda' && x.ativa), aba: 'fixas' },
    { nome: `Revisar ${p.revisar.length || ''} sem categoria`.replace('  ', ' '), dica: 'Em Gastos: toque e escolha. O app aprende para as próximas.', feito: p.revisar.length === 0, aba: 'transacoes' },
  ]
  const max = Math.max(porDia * 1.6, ...lista.map(gastoDia), 1), px = 130 / max
  const discricionario = r.renda - r.fixas - r.guardado - r.parcelas
  const adiantado = discricionario > 0 && r.variavel / discricionario > r.ritmo + .05
  const cols = lista.map(d => d === sel ? 'minmax(230px, 9fr)' : 'minmax(12px, 1fr)').join(' ')
  useEffect(() => { const s = pista.current?.querySelector<HTMLElement>('.dd.sel'); if (s && pista.current!.scrollWidth > pista.current!.clientWidth) pista.current!.scrollLeft = s.offsetLeft - 20 }, [sel])

  const partes: [string, number, string, string?][] = [['Contas fixas', r.fixas, 'c1'], ['Parcelas', r.parcelas, 'c7'], ['Guardado', r.guardado, 'dinheiro'], ['Gastos', r.variavel, 'c2'], ['Sobra', Math.max(0, r.livre), 'dinheiro', 'sobra']]
  const vr = contas.filter(c => c.tipo === 'vr')

  const listaDia = (d: string) => {
    const xs = txs.filter(t => t.data === d).sort((a, b) => a.valor - b.valor)
    const saiu = -xs.filter(x => x.valor < 0).reduce((s, x) => s + Number(x.valor), 0), entrou = xs.filter(x => x.valor > 0).reduce((s, x) => s + Number(x.valor), 0)
    return (
      <div className="dia-lista">
        <header><span>{d === hoje ? 'Hoje' : dm(d)}</span><button onClick={e => { e.stopPropagation(); setSel(null) }} aria-label="Fechar"><X /></button></header>
        {xs.length ? <>
          {xs.map(t => { const c = categorias.find(x => x.id === t.categoria_id), cn = contas.find(x => x.id === t.conta_id)
            const total = t.parcelas && t.parcelas > 1 ? Number(t.valor) * t.parcelas : Number(t.valor)
            return <div className="li" key={t.id}><Logo conta={cn} t={18} /><span>{t.descricao}</span><b className={t.valor > 0 ? 'pos' : ''}>{sinal(total)}</b>
              <small>{c?.nome ?? 'Sem categoria'}{t.parcelas && t.parcelas > 1 ? ` · ${t.parcelas}x de ${brl(Math.abs(Number(t.valor)))}` : ''}{cn?.tipo === 'cartao' && t.fatura && t.fatura > fim ? ` · cartão, conta em ${nomeMes(t.fatura)}` : ''}</small></div> })}
          <div className="li total-dia"><span /><span>{entrou ? `Entrou ${brl(entrou)} · ` : ''}Saiu</span><b>{brl(saiu)}</b></div>
        </> : <span className="vazio-d">Nada neste dia.</span>}
      </div>
    )
  }

  return (
    <>
      <section className="topo-d">
        <span className="titulo grande num">{atual ? <>{brl0(porDia)}<small> por dia</small></> : <>{brl0(r.livre)}<small> {r.livre >= 0 ? 'sobraram' : 'passou'}</small></>}</span>
        {pelaConta && <div className="lado">
          <b>{brl0(emConta)} em conta{aPagar > 0 ? ` − ${brl0(aPagar)} a pagar` : ''} = {brl0(caixa)} até {dm(fim)}</b>
          <span className="pilula"><Gauge />Sem salário cadastrado: o cálculo sai do saldo. Cadastre em Fixas (tipo renda) para ver o mês inteiro.</span>
        </div>}
        {atual && !pelaConta && discricionario > 0 && <Cofre nivel={Math.max(0, r.livre) / discricionario} rotulo={r.livre > 0 ? `sobra ${Math.round(Math.max(0, r.livre) / discricionario * 100)}%` : 'vazio'} />}
        {atual && !pelaConta && <div className="lado">
          <b>{r.livre >= 0 ? `${brl0(r.livre)} até o salário de ${dm(somarDias(fim, 1))}` : `Passou ${brl0(-r.livre)} do que dava`}</b>
          <span className={`pilula${adiantado || r.livre < 0 ? '' : ' ok'}`}>{adiantado || r.livre < 0 ? <Gauge /> : <CircleCheck />}{r.livre < 0 ? 'Acima do mês' : adiantado ? 'Um pouco acima do ritmo' : 'No ritmo'}</span>
          {temSaldo && <small className="real">Em conta hoje: {brl0(emConta)}{aPagar > 0 ? ` · a pagar até ${dm(fim)}: ${brl0(aPagar)}` : ''}</small>}
        </div>}
      </section>

      {passos.some(x => !x.feito) && <section className="comece">
        <b>Para os números ficarem certos</b>
        <ol>{passos.map(x => <li key={x.nome} className={x.feito ? 'feito' : ''}>
          <button onClick={() => p.ir({ aba: x.aba, cat: null, f: null })}><i>{x.feito ? <CircleCheck size={16} /> : null}</i><span><strong>{x.nome}</strong><small>{x.dica}</small></span></button></li>)}</ol>
      </section>}

      {atual && <details className="como-conta">
        <summary>Como chego nesse número?</summary>
        {pelaConta
          ? <p>Somo o saldo das contas correntes ({brl(emConta)}), tiro o que ainda vence até {dm(fim)} (faturas e contas fixas: {brl(aPagar)}) e divido pelos {r.diasRestantes} dias que faltam.</p>
          : <p>Salário do mês ({brl(r.renda)}) − contas fixas ({brl(r.fixas)}) − parcelas ({brl(r.parcelas)}) − guardado ({brl(r.guardado)}) − gastos do dia a dia até agora ({brl(r.variavel)}) = {brl(r.livre)}. Dividido pelos {r.diasRestantes} dias que faltam até {dm(fim)}.</p>}
        <p>Não contam: transferências entre as suas contas, pagamento de fatura (a compra já contou no cartão) e o VR.</p>
      </details>}

      <section className="painel-fin" style={{ marginBottom: 16 }}>
        <div className="rot-fin"><span>Dia a dia</span><span className="dica-dia">{sel ? 'toque em outro dia para trocar' : 'toque num dia para ver o que teve'}</span></div>
        <div className="pista-scroll" ref={pista}>
          <div className={`dias-d${sel ? ' aberto' : ''}`} style={{ '--cols': cols } as React.CSSProperties}>
            {lista.map(d => { const g = gastoDia(d), aberto = d === sel, conta = vem.some(v => v.data === d && v.tipo !== 'renda')
              return <div key={d} className={`dd${d > hoje ? ' futuro' : ''}${d === hoje ? ' hoje' : ''}${atual && g > porDia && porDia > 0 ? ' acima' : ''}${aberto ? ' sel' : ''}`}
                onClick={() => !aberto && setSel(d)} title={`${dm(d)}${g ? ` · ${brl(g)}` : ''}`}>
                {aberto && listaDia(d)}{conta && <span className="conta" />}{g > 0 && <span className="g" style={{ height: Math.min(g, max) * px }} />}</div> })}
            {atual && porDia > 0 && <span className="limite-dia" style={{ bottom: porDia * px }}><span>limite {brl0(porDia)}</span></span>}
          </div>
          <div className="eixo-d" style={{ '--cols': cols } as React.CSSProperties}>{lista.map(d => <span key={d} className={d === hoje ? 'marco' : ''}>{d === hoje ? 'hoje' : Number(d.slice(8))}</span>)}</div>
        </div>
        {vem.length > 0 && <div className="vem">{vem.map((v, i) => <span key={i} className={v.tipo}><i />{v.nome} {brl0(v.valor)} · dia {Number(v.data.slice(8))}</span>)}</div>}
      </section>

      <section className="duas-d">
        <div className="painel-fin"><div className="rot-fin"><span>O salário de {nomeMes(p.mes)}</span><span>{brl0(r.renda)}</span></div>
          {r.renda > 0 ? <>
            <div className="salario-barra">{partes.filter(x => x[1] > 0).map(([n, v, c, cl]) => <span key={n} className={cl} style={{ '--cor': `var(--${c})`, flex: v } as React.CSSProperties} title={`${n}: ${brl(v)}`} />)}</div>
            <div className="salario-leg">{partes.map(([n, v, c, cl]) => <button key={n} className={cl} style={{ '--cor': `var(--${c})` } as React.CSSProperties}
              onClick={() => p.ir(n === 'Gastos' ? { aba: 'orcamento' } : n === 'Contas fixas' ? { aba: 'fixas' } : n === 'Parcelas' ? { aba: 'cartao' } : n === 'Guardado' ? { aba: 'metas' } : { aba: 'transacoes' })}>
              <small><i />{n}</small><b className="num">{brl0(v)}</b></button>)}</div>
          </> : <p className="dica">Cadastre o salário em Fixas (tipo renda) ou marque a entrada do salário como &quot;salário&quot; numa transação.</p>}
        </div>
        <div className="carteira">
          <div className="cart-cartoes">
            {contas.map(c => { const s = p.saldos?.[c.id]
              const porDiaVr = c.tipo === 'vr' && s && c.recarga_dia ? s.valor / Math.max(1, dias(hoje, proximaRecarga(hoje, c.recarga_dia)) - 1) : null
              return <button key={c.id} onClick={() => p.ir(c.tipo === 'cartao' ? { aba: 'cartao', cartao: c.id } : { aba: 'contas' })}>
                <CartaoBanco conta={c} valor={s ? brl(s.valor) : undefined} velho={Boolean(s?.atualizado && s.atualizado < somarDias(hoje, -7))}
                  sub={`${s?.rotulo ?? ''}${s?.atualizado ? ` · até ${dm(s.atualizado)}` : ''}${porDiaVr != null ? ` · ${brl0(porDiaVr)}/dia` : ''}`} /></button> })}
          </div>
          <span className="cart-bolso"><span>Carteira</span>
            {contas.some(c => p.saldos?.[c.id]) && <span className="cart-total">
              <small>Em conta</small><b className="num">{brl(contas.filter(c => c.tipo === 'corrente' || c.tipo === 'poupanca').reduce((t, c) => t + (p.saldos?.[c.id]?.valor ?? 0), 0))}</b>
              {contas.some(c => c.tipo === 'cartao') && <><small>Faturas abertas</small><b className="num">{brl(contas.filter(c => c.tipo === 'cartao').reduce((t, c) => t + (p.saldos?.[c.id]?.valor ?? 0), 0))}</b></>}
            </span>}</span>
          {vr.length === 0 && contas.length > 0 && <p className="dica cart-dica">O VR fica fora do &quot;posso gastar&quot;: cadastre como conta tipo Vale-refeição, com recarga de R$ 360 no dia 1.</p>}
        </div>
      </section>
    </>
  )
}

/** Próximo dia de recarga depois de hoje. */
function proximaRecarga(hoje: string, dia: number) {
  const [a, m, d] = hoje.split('-').map(Number)
  const alvo = d < dia ? new Date(Date.UTC(a, m - 1, dia)) : new Date(Date.UTC(a, m, dia))
  return alvo.toISOString().slice(0, 10)
}
