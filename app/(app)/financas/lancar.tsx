'use client'
// Lançamento rápido no "+": "mercado 87,50 nubank ontem", "notebook 4.800 10x", "recebi 71 pix".
import { useState, useTransition } from 'react'
import Link from 'next/link'
import { FileUp, X } from 'lucide-react'
import { categoriaAuto, interpretarGasto, parcelar } from '@/lib/financas'
import { hojeSP, somarDias } from '@/lib/linguagem'
import type { Categoria, Conta } from '@/lib/financas-banco'
import { lancar } from './acoes'
import { Logo, brl, dm } from './comum'

type Props = { texto: string; contas: Conta[]; categorias: Categoria[]; avisar: (t: string) => void; fechar: () => void; segmentos: React.ReactNode }

export function DialogoGasto({ texto: inicial, contas, categorias, avisar, fechar, segmentos }: Props) {
  const ativas = contas.filter(c => !c.arquivada)
  const ler = (t: string) => interpretarGasto(t, ativas)
  const [texto, setTexto] = useState(inicial)
  const [g, setG] = useState(() => ler(inicial))
  const [conta, setConta] = useState(g.conta_id ?? '')
  const [cat, setCat] = useState<string>('')
  const [ocupado, iniciar] = useTransition()
  const contaSel = ativas.find(c => c.id === (conta || g.conta_id))
  const grupo = g.entrada ? 'entrada' : 'despesa'
  const doGrupo = categorias.filter(c => c.grupo === grupo)
  const catAuto = categoriaAuto(g.descricao, [], doGrupo)
  const catSel = cat || catAuto || ''

  const mudarTexto = (t: string) => { setTexto(t); const r = ler(t); setG(r); if (r.conta_id) setConta(r.conta_id) }
  const set = <K extends keyof typeof g>(k: K, v: (typeof g)[K]) => setG(x => ({ ...x, [k]: v }))

  const salvar = () => {
    if (!g.valor) return avisar('Escreva o valor')
    if (!contaSel) return avisar(ativas.length ? 'Escolha a conta' : 'Cadastre uma conta em Finanças primeiro')
    if (g.parcelas > 1 && contaSel.tipo !== 'cartao') return avisar('Parcelado só no cartão')
    iniciar(async () => {
      const r = await lancar({ conta_id: contaSel.id, data: g.data, descricao: g.descricao, valor: (g.entrada ? 1 : -1) * g.valor!, parcelas: g.parcelas, categoria_id: catSel || null })
      if (r.erro) return avisar(r.erro)
      avisar(g.parcelas > 1 ? `Lançado em ${g.parcelas} parcelas` : `Lançado: ${g.descricao || 'gasto'} ${brl(g.valor!)}`)
      fechar()
    })
  }

  const hoje = hojeSP().data
  const quando = g.data === hoje ? 'Hoje' : g.data === somarDias(hoje, -1) ? 'Ontem' : dm(g.data)
  const nomeCat = categorias.find(c => c.id === catSel)?.nome
  const linha = (rotulo: string, filho: React.ReactNode) => <label className="campo"><span className="rot">{rotulo}</span><span className="val">{filho}</span></label>

  return (
    <form className="item-form gasto-form" style={{ '--cor': 'var(--dinheiro)' } as React.CSSProperties} onSubmit={x => { x.preventDefault(); salvar() }}>
      <div className="dlg-topo">{segmentos}<button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <input className="nl-grande" autoFocus placeholder='"mercado 87,50 nubank"' value={texto} onChange={x => mudarTexto(x.target.value)} />
      <div className="nl-previa">
        {!texto.trim() ? <span className="dica">Valor, conta, &quot;ontem&quot;, &quot;10x&quot; e &quot;recebi&quot; são reconhecidos.</span> : <>
          <span className="chip">{g.entrada ? 'Entrada' : 'Gasto'}</span>
          {g.valor ? <span className="chip">{g.parcelas > 1 ? `${g.parcelas}× ${brl(parcelar(g.valor, g.parcelas)[0])}` : brl(g.valor)}</span> : <span className="chip falta">valor?</span>}
          {contaSel ? <span className="chip"><Logo conta={contaSel} t={18} />{contaSel.nome}</span> : <span className="chip falta">conta?</span>}
          <span className="chip">{quando}</span>
          {nomeCat && <span className="chip">{nomeCat}</span>}
        </>}
      </div>
      <div className="campos">
        {linha('Tipo', <span className="segmentos">{([false, true] as const).map(e => <button type="button" key={String(e)} aria-pressed={g.entrada === e} onClick={() => { set('entrada', e); setCat('') }}>{e ? 'Entrou' : 'Saiu'}</button>)}</span>)}
        {linha('Descrição', <input value={g.descricao} onChange={x => set('descricao', x.target.value)} placeholder="Onde ou o quê" />)}
        {linha('Valor', <input type="number" inputMode="decimal" step="0.01" min="0" value={g.valor ?? ''} onChange={x => set('valor', x.target.value ? Number(x.target.value) : null)} />)}
        {linha('Conta', ativas.length
          ? <select value={contaSel?.id ?? ''} onChange={x => setConta(x.target.value)}><option value="" disabled>Escolha</option>{ativas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
          : <Link href="/financas?aba=contas" onClick={fechar}>Cadastrar uma conta</Link>)}
        {linha('Quando', <input type="date" value={g.data} max={hoje} onChange={x => x.target.value && set('data', x.target.value)} />)}
        {contaSel?.tipo === 'cartao' && !g.entrada && linha('Parcelas', <select value={g.parcelas} onChange={x => set('parcelas', Number(x.target.value))}>
          {Array.from({ length: 24 }, (_, i) => <option key={i} value={i + 1}>{i ? `${i + 1}×` : 'À vista'}</option>)}</select>)}
        {linha('Categoria', <select value={catSel} onChange={x => setCat(x.target.value)}>
          <option value="">Revisar depois</option>
          {doGrupo.filter(c => !c.pai_id).map(p => <optgroup key={p.id} label={p.nome}>
            <option value={p.id}>{p.nome}</option>
            {doGrupo.filter(s => s.pai_id === p.id).map(s => <option key={s.id} value={s.id}>{p.nome} · {s.nome}</option>)}
          </optgroup>)}
        </select>)}
      </div>
      <div className="dlg-rodape">
        <Link href="/financas?importar=1" className="botao secundario" onClick={fechar}><FileUp size={17} />Importar arquivo</Link>
        <button className="botao" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Lançar'}</button>
      </div>
    </form>
  )
}

/** Texto com cara de dinheiro: "87,50", "R$", "10x" ou o nome de uma conta. */
export const pareceGasto = (t: string, contas: Conta[]) => {
  const s = ` ${t.toLowerCase()} `
  return /r\$|\d+,\d{2}\b|\s\d{1,2}x\s|\s(recebi|gastei|paguei)\s/.test(s) || contas.some(c => s.includes(` ${c.banco} `) || s.includes(` ${c.nome.toLowerCase()} `))
}
