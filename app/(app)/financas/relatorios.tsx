'use client'
// Relatórios dos últimos 12 meses: mês a mês, categorias, maiores gastos, estabelecimentos, retrospectiva e CSV. Sem Sankey (recusado).
import { useState } from 'react'
import { Download } from 'lucide-react'
import { chaveRegra, contraMedia, nomeDe } from '@/lib/financas'
import { Logo, brl, brl0, corCat, dm, nomeMes } from './comum'
import { raizId, type Dados, type Ir } from './tela'

export function Relatorios({ historico = [], categorias, contas, mesHoje, ir }: Dados & { ir: Ir }) {
  const [mes, setMes] = useState(mesHoje)
  const mov = new Set(categorias.filter(c => c.grupo === 'movimento').map(c => c.id))
  const ent = new Set(categorias.filter(c => c.grupo === 'entrada').map(c => c.id))
  const raiz = (id: string | null) => raizId(id, categorias)
  // Gasto = saída que não é movimento (fatura paga, entre contas, caixinha); estorno em categoria de gasto abate.
  const gastos = historico.filter(t => !(t.categoria_id && (mov.has(raiz(t.categoria_id)!) || ent.has(raiz(t.categoria_id)!))) && (t.valor < 0 || t.categoria_id))
  const entradas = historico.filter(t => t.valor > 0 && t.categoria_id && ent.has(raiz(t.categoria_id)!))
  const meses = [...new Set(historico.map(t => t.mes))].sort().slice(-12)
  if (!meses.includes(mesHoje)) meses.push(mesHoje)
  const soma = (xs: { valor: number }[]) => -xs.reduce((s, t) => s + Number(t.valor), 0)
  const porMes = meses.map(m => ({ m, gasto: soma(gastos.filter(t => t.mes === m)), entrou: -soma(entradas.filter(t => t.mes === m)) }))
  const max = Math.max(1, ...porMes.map(x => Math.max(x.gasto, x.entrou)))
  const doMes = gastos.filter(t => t.mes === mes)
  const porCat = new Map<string, number>()
  for (const t of doMes) { const r = raiz(t.categoria_id) ?? 'sem'; porCat.set(r, (porCat.get(r) ?? 0) - Number(t.valor)) }
  const cats = [...porCat].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), maxCat = Math.max(1, ...cats.map(c => c[1]))
  // Contra a média dos até 3 meses anteriores com dado (por categoria de cima).
  const anteriores = meses.slice(Math.max(0, meses.indexOf(mes) - 3), Math.max(0, meses.indexOf(mes)))
  const doCat = (m: string, id: string) => -gastos.filter(t => t.mes === m && (raiz(t.categoria_id) ?? 'sem') === id).reduce((s, t) => s + Number(t.valor), 0)
  const contra = (id: string, v: number) => contraMedia(v, anteriores.map(m => doCat(m, id)))
  const totalContra = contraMedia(soma(doMes), anteriores.map(m => soma(gastos.filter(t => t.mes === m))))
  const maiores = [...doMes].filter(t => t.valor < 0).sort((a, b) => a.valor - b.valor).slice(0, 10)
  const lojas = new Map<string, { total: number; vezes: number; nome: string }>()
  for (const t of gastos.filter(t => t.valor < 0)) {
    const k = chaveRegra(t.descricao) || t.descricao, x = lojas.get(k) ?? { total: 0, vezes: 0, nome: t.descricao.split(/\s[-*]/)[0] }
    lojas.set(k, { ...x, total: x.total - Number(t.valor), vezes: x.vezes + 1 })
  }
  const topLojas = [...lojas.values()].sort((a, b) => b.total - a.total).slice(0, 10)
  const totalAno = porMes.reduce((s, x) => s + x.gasto, 0), entrouAno = porMes.reduce((s, x) => s + x.entrou, 0)
  const campeaCat = [...gastos.reduce((m, t) => { const r = raiz(t.categoria_id); if (r) m.set(r, (m.get(r) ?? 0) - Number(t.valor)); return m }, new Map<string, number>())].sort((a, b) => b[1] - a[1])[0]
  const maisVezes = [...lojas.values()].sort((a, b) => b.vezes - a.vezes)[0]
  const mesCaro = [...porMes].sort((a, b) => b.gasto - a.gasto)[0]

  const baixar = () => {
    const nomeCat = (id: string | null) => { const c = categorias.find(x => x.id === id); const p = c?.pai_id ? categorias.find(x => x.id === c.pai_id) : null; return c ? (p ? `${p.nome} / ${c.nome}` : c.nome) : '' }
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`
    const linhas = [['data', 'mes', 'descricao', 'valor', 'categoria', 'conta', 'parcela'].join(';'),
      ...historico.map(t => [t.data, t.mes, esc(t.descricao), String(t.valor).replace('.', ','), esc(nomeCat(t.categoria_id)), esc(contas.find(c => c.id === t.conta_id)?.nome ?? ''), t.parcela ? `${t.parcela}/${t.parcelas}` : ''].join(';'))]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['﻿' + linhas.join('\n')], { type: 'text/csv;charset=utf-8' }))
    a.download = `nucleus-financas-${meses[0]}-a-${meses.at(-1)}.csv`; a.click(); URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <section className="painel-fin" style={{ marginBottom: 16 }}>
        <div className="rot-fin"><span>Mês a mês · gastos</span><button className="btn-mes texto" onClick={baixar}><Download size={15} />Baixar CSV</button></div>
        <div className="barras-mes" role="list">
          {porMes.map(x => <button key={x.m} role="listitem" className={x.m === mes ? 'sel' : ''} onClick={() => setMes(x.m)} title={`${nomeMes(x.m)}: gastou ${brl(x.gasto)}, entrou ${brl(x.entrou)}`}>
            <span className="valor-b num">{brl0(x.gasto).replace('R$', '').trim()}</span>
            <span className="coluna-b"><i style={{ height: `${(Math.max(0, x.gasto) / max) * 100}%` }} />{x.entrou > 0 && <em style={{ bottom: `${(x.entrou / max) * 100}%` }} title={`Entrou ${brl(x.entrou)}`} />}</span>
            <small>{nomeMes(x.m).slice(0, 3)}</small></button>)}
        </div>
        <p className="dica">Barra: o que saiu no mês financeiro (compra no cartão conta no mês da fatura). Traço verde: o que entrou. Toque num mês para ver o detalhe.</p>
      </section>

      <section className="duas-d">
        <div className="painel-fin"><div className="rot-fin"><span>Categorias · {nomeMes(mes)}</span><span>{brl0(soma(doMes))}</span></div>
          {totalContra?.pct != null && <p className="dica vs-resumo">Neste mês: <b className={totalContra.pct > .05 ? 'acima' : totalContra.pct < -.05 ? 'abaixo' : ''}>{Math.abs(totalContra.pct) < .05 ? 'na média' : `${Math.round(Math.abs(totalContra.pct) * 100)}% ${totalContra.pct > 0 ? 'acima' : 'abaixo'} da média`}</b> dos {anteriores.length} meses anteriores ({brl0(totalContra.media)}).</p>}
          {cats.length === 0 && <p className="dica">Nada neste mês.</p>}
          {cats.map(([id, v]) => { const c = categorias.find(x => x.id === id)
            return <button key={id} className="barra-cat" style={{ '--cor': corCat(c, categorias) } as React.CSSProperties} onClick={() => id !== 'sem' && ir({ aba: 'transacoes', m: mes, cat: id })}>
              <span>{c?.nome ?? 'Sem categoria'}</span><span className="trilho-cat"><i style={{ width: `${(v / maxCat) * 100}%` }} /></span><b className="num">{brl0(v)}{(() => { const k = contra(id, v); return k && <small className={`vs-media${k.pct == null || k.pct > .1 ? ' acima' : k.pct < -.1 ? ' abaixo' : ''}`} title={`Média dos ${anteriores.length} meses anteriores: ${brl0(k.media)}`}>{k.pct == null ? 'novo' : `${k.pct > 0 ? '+' : '−'}${Math.round(Math.abs(k.pct) * 100)}%`}</small> })()}</b></button> })}
        </div>
        <div className="painel-fin"><div className="rot-fin"><span>Maiores gastos · {nomeMes(mes)}</span></div>
          {maiores.map(t => <div key={t.id} className="it"><Logo conta={contas.find(c => c.id === t.conta_id)} t={18} /><span className="data-f">{dm(t.data)}</span>{nomeDe(t)}<span className="pont" /><b>{brl(-Number(t.valor))}</b></div>)}
        </div>
      </section>

      <section className="duas-d">
        <div className="painel-fin"><div className="rot-fin"><span>Onde mais gastou · 12 meses</span></div>
          {topLojas.map(l => <div key={l.nome} className="it"><span>{l.nome}</span><small className="suave">{l.vezes}×</small><span className="pont" /><b>{brl0(l.total)}</b></div>)}
        </div>
        <div className="painel-fin retro"><div className="rot-fin"><span>Retrospectiva · 12 meses</span></div>
          <dl>
            <div><dt>Saiu</dt><dd className="titulo num">{brl0(totalAno)}</dd></div>
            <div><dt>Entrou</dt><dd className="titulo num pos">{brl0(entrouAno)}</dd></div>
            <div><dt>Média por mês</dt><dd className="titulo num">{brl0(totalAno / Math.max(1, porMes.length))}</dd></div>
            {mesCaro && <div><dt>Mês mais caro</dt><dd className="titulo">{nomeMes(mesCaro.m)}</dd></div>}
            {campeaCat && <div><dt>Categoria campeã</dt><dd className="titulo">{categorias.find(c => c.id === campeaCat[0])?.nome}</dd></div>}
            {maisVezes && <div><dt>Mais frequente</dt><dd className="titulo">{maisVezes.nome}<small> {maisVezes.vezes}×</small></dd></div>}
          </dl>
        </div>
      </section>
    </>
  )
}
