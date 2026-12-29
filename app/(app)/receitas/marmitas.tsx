'use client'
// Marmitas: a caixa com três lugares (base, proteína, legume) e quantos mais quiser; diz quantas vai fazer, o app escolhe os espaços e você ajusta.
import { useState, useTransition } from 'react'
import { Check, ChevronRight, Minus, Package, Plus, ShoppingBasket } from 'lucide-react'
import { maisDias, normalizar } from '@/lib/casa'
import { livres, parteMarmita, type Parte } from '@/lib/cardapio'
import { salvarMarmita } from './acoes'
import { DialogoCompras } from './compras'
import { DIAS, DIAS_L, dm, doDia, ds, Foto, nomeTipo, num, Conta, Opcao, resumo, Topo } from './pecas'
import type { Ctx } from './tela'

const LUGARES = ['Base', 'Proteína', 'Legume'], BASES = ['Arroz e feijão', 'Arroz integral', 'Purê de batata', 'Macarrão']
export const nomeParte = (x: Parte, p: Ctx) => x.r ? p.receitas.find(r => r.id === x.r)?.nome ?? 'Receita apagada' : x.t ?? ''

export function Caixa({ itens, lugares, on, tocar, ...p }: Ctx & { itens: Parte[]; lugares: number; on?: number | null; tocar: (l: number) => void }) {
  return <div className="k-marmita">{Array.from({ length: lugares }, (_, l) => {
    const x = itens.find(i => i.l === l), r = x?.r ? p.receitas.find(y => y.id === x.r) : undefined
    return <button type="button" key={l} className={`k-lug${r ? ' k-tem' : ''}${on === l ? ' k-on' : ''}`} aria-pressed={on === l} onClick={() => tocar(l)}>{r && <Foto r={r} mudo />}<span>{LUGARES[l] ?? 'Mais um'}</span><b>{x ? nomeParte(x, p) : 'Escolher'}</b></button> })}</div>
}

export function DialogoMarmita(p: Ctx) {
  const ocupado = (d: string, t: string) => doDia(p.grupos, d, t).length > 0
  const passou = (d: string, t: string) => d < p.hoje || d === p.hoje && Number(p.horarios[t].slice(0, 2)) * 60 + Number(p.horarios[t].slice(3)) <= p.agora
  const preencher = (de: string, n: number) => livres(de, n, (d, t) => ocupado(d, t) || passou(d, t), undefined, 7).map(e => `${e.data}|${e.tipo}`)
  const [dia, setDia] = useState(p.hoje), [n, setN] = useState(4), [cel, setCel] = useState<string[]>(() => preencher(p.hoje, 4))
  const [itens, setItens] = useState<Parte[]>([]), [lugares, setLugares] = useState(3), [on, setOn] = useState<number | null>(1), [q, setQ] = useState('')
  const [ocup, iniciar] = useTransition()
  // Combinações já feitas, sem repetir: um toque enche a caixa.
  const guardadas = [...new Map(p.marmitas.filter(m => m.itens.length > 1).map(m => [m.itens.map(i => i.r ?? i.t).sort().join('|'), m.itens])).values()].slice(0, 8)
  const usar = (g: Parte[]) => { setItens(g); setLugares(Math.max(3, ...g.map(x => x.l + 1))); setOn(null) }
  const por = (x: { r?: string; t?: string } | null) => {
    if (on == null) return
    const l = [...itens.filter(i => i.l !== on), ...(x ? [{ l: on, ...x }] : [])]
    setItens(l); setQ(''); const v = Array.from({ length: lugares }, (_, k) => k).find(k => !l.some(i => i.l === k)); setOn(x && v != null ? v : null)
  }
  const mudarN = (d: number) => { const x = Math.max(1, Math.min(14, n + d)), prox = preencher(dia, 14).find(e => !cel.includes(e)); setN(x); setCel(cel.length > x ? cel.slice(0, x) : cel.length < x && d > 0 && prox ? [...cel, prox] : cel) }
  const mudarDia = (d: string) => { if (!d) return; setDia(d); setCel(preencher(d, n)) }
  const tocarCel = (c: string) => { const l = cel.includes(c) ? cel.filter(x => x !== c) : [...cel, c]; setCel(l); if (l.length > n) setN(l.length) }
  const b = normalizar(q).trim().split(/\s+/).filter(Boolean)
  // Sem busca, as receitas que já foram para este lugar vêm primeiro.
  const usadas = new Set(p.marmitas.flatMap(m => m.itens.filter(i => i.l === on && i.r).map(i => i.r)))
  const opcoes = p.receitas.filter(r => !r.rascunho && b.every(w => normalizar(`${r.nome} ${r.colecao ?? ''}`).includes(w))).sort((x, y) => Number(usadas.has(y.id)) - Number(usadas.has(x.id)) || Number(/marmita/i.test(y.colecao ?? '')) - Number(/marmita/i.test(x.colecao ?? '')) || Number(y.favorita) - Number(x.favorita)).slice(0, 30)
  const salvar = (compras: boolean) => iniciar(async () => {
    const r = await salvarMarmita({ data: dia, itens: [...itens].sort((x, y) => x.l - y.l), n, espacos: cel.map(c => ({ data: c.split('|')[0], tipo: c.split('|')[1] })) }).catch(() => ({ erro: 'Sem conexão. Tente de novo.', antes: undefined }))
    if (r.erro) return p.avisar(r.erro)
    p.avisar(`${n} ${n > 1 ? 'marmitas' : 'marmita'} no cardápio`, r.antes && { nome: 'Desfazer', fazer: () => p.desfazer(r.antes!) })
    if (compras) p.abrirDlg(<DialogoCompras {...p} de={p.hoje} ate={cel.map(c => c.split('|')[0]).concat(dia).sort().at(-1)!} />); else p.fechar()
  })
  const semana = Array.from({ length: 7 }, (_, k) => maisDias(dia, k)), vence = maisDias(dia, 4), tarde = cel.filter(c => c.split('|')[0] > vence).length
  return (
    <form className="item-form" onSubmit={e => { e.preventDefault(); if (itens.length) salvar(false) }}>
      <Topo titulo="Marmitas" fechar={p.fechar} />
      {guardadas.length > 0 && <div className="k-chips" aria-label="Combinações guardadas">{guardadas.map((g, k) => <button type="button" key={k} className="k-chip" onClick={() => usar(g)}>{nomeParte(parteMarmita(g), p)}</button>)}</div>}
      <Caixa {...p} itens={itens} lugares={lugares} on={on} tocar={l => { setOn(on === l ? null : l); setQ('') }} />
      <div className="k-linha"><button type="button" className="k-bt k-txt" onClick={() => { setLugares(lugares + 1); setOn(lugares) }} disabled={lugares >= 8}><Plus />Mais um lugar</button>
        {lugares > 3 && <button type="button" className="k-bt k-txt" onClick={() => { setLugares(lugares - 1); setItens(itens.filter(i => i.l < lugares - 1)); setOn(null) }}><Minus />Tirar o último</button>}</div>
      {on != null && <div className="k-escolha">
        <input className="k-cx" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (q.trim()) por({ t: q.trim() }) } }} placeholder="Buscar receita ou escrever, ex.: arroz" aria-label={`O que vai em ${LUGARES[on] ?? 'mais um lugar'}`} autoComplete="off" />
        <div>{q.trim() ? <Opcao nome={`Usar “${q.trim()}”`} sub="Só o nome" onClick={() => por({ t: q.trim() })} /> : on === 0 && BASES.map(t => <Opcao key={t} foto={<span className="k-ic"><Package /></span>} nome={t} sub="Só o nome" onClick={() => por({ t })} />)}
          {opcoes.map(r => <Opcao key={r.id} foto={<Foto r={r} />} nome={r.nome} sub={resumo(r, p)} onClick={() => por({ r: r.id })} />)}</div>
        {itens.some(i => i.l === on) && <button type="button" className="k-bt k-txt" onClick={() => por(null)}>Deixar vazio</button>}
      </div>}
      <div className="k-linha k-entre"><b>Quantas vai fazer</b><Conta n={n} mudar={mudarN} nome="marmitas" /></div>
      <label className="k-linha k-entre"><b>Vou cozinhar em</b><input className="k-cx k-auto" type="date" min={p.hoje} value={dia} onChange={e => mudarDia(e.target.value)} /></label>
      <div className="k-grd"><span />{semana.map(d => <span key={d}>{DIAS[ds(d)]}<br />{num(d)}</span>)}
        {['almoco', 'jantar'].map(t => [<span key={t} className="k-rt">{nomeTipo(t)}</span>, ...semana.map(d => { const c = `${d}|${t}`, sim = cel.includes(c), tem = ocupado(d, t)
          return <button type="button" key={c} className={sim ? 'k-on' : tem ? 'k-oc' : ''} aria-pressed={sim} aria-label={`${nomeTipo(t)} de ${DIAS_L[ds(d)]}${tem ? ', já tem prato' : ''}`} onClick={() => tocarCel(c)}>{sim ? <Check /> : tem ? 'tem' : ''}</button> })])}</div>
      <p className="k-sua">{cel.length < n ? `${n - cel.length} sem dia: toque num espaço para usar.` : 'Todas têm dia.'} {cel.some(c => ocupado(c.split('|')[0], c.split('|')[1])) && 'Onde já tem prato, a marmita entra no lugar. '}Na geladeira valem até {DIAS_L[ds(vence)]} ({dm(vence)}){tarde ? `; congele ${tarde > 1 ? `as ${tarde} que passam` : 'a que passa'} disso` : ''}.</p>
      <div className="dlg-rodape"><button type="button" className="botao secundario" disabled={ocup || !itens.length} onClick={() => salvar(true)}><ShoppingBasket size={17} />Pôr e ver compras</button><button className="botao" disabled={ocup || !itens.length}>{ocup ? 'Salvando…' : 'Pôr no cardápio'}</button></div>
    </form>
  )
}

/** Dia de cozinhar: as receitas da última marmita, a mais demorada primeiro. */
export function DialogoPartes(p: Ctx) {
  const l = (p.marmitas[0]?.itens ?? []).flatMap(i => p.receitas.filter(r => r.id === i.r)).sort((a, b) => (b.tempo ?? 0) - (a.tempo ?? 0))
  return <div className="item-form"><Topo titulo="Cozinhar as partes" fechar={p.fechar} /><p className="k-sua">{l.length ? 'Comece pela mais demorada.' : 'A última marmita não tem receitas do caderno.'}</p>
    {l.map(r => <Opcao key={r.id} foto={<Foto r={r} />} nome={r.nome} sub={resumo(r, p)} lado={<ChevronRight />} onClick={() => { p.fechar(); p.verReceita(r.id) }} />)}</div>
}
