'use client'
// Extrato (protótipo aprovado, 4ª rodada): entrou/saiu/sobrou, gasto por dia, "Para revisar" em cartões amarelos,
// filtros por banco, forma e categoria, dias agrupados com linhas que abrem ações, e ao lado rosca, maiores e o que repete.
import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { BookOpen, CreditCard, Pencil, Repeat, Search, Sparkles, X } from 'lucide-react'
import { nomeDe } from '@/lib/financas'
import type { Categoria, Conta, Transacao } from '@/lib/financas-banco'
import { useItens } from '../itens'
import { categorizar, renomear } from './acoes'
import { BANCOS, IconeCat, brl, brl0, corCat, dm, nomeMes, raiz, sinal } from './comum'
import { ExtratoTermico } from './extrato'
import { EditarTx, LoteIA, diaLongo, raizId, type Dados } from './tela'

type Forma = 'cartao' | 'pix' | 'entrada' | 'debito'
const ref = (t: Transacao) => (t.parcela ?? 1) > 1 && t.fatura ? t.fatura : t.data
const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const FORMAS: Record<Forma, string> = { cartao: 'Cartão', pix: 'Pix', entrada: 'Entradas', debito: 'Débito' }
const corBanco = (c?: Conta) => c?.tipo === 'vr' ? '#00a443' : (BANCOS[c?.banco ?? 'outro'] ?? BANCOS.outro).cor

export function Extrato({ contas, categorias, transacoes, revisar, hoje, filtroCat, mes, recorrencias }: Dados & { transacoes: Transacao[] }) {
  const [banco, setBanco] = useState<string | null>(null)
  const [forma, setForma] = useState<Forma | null>(null)
  const [cat, setCat] = useState(filtroCat)
  const [dia, setDia] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [aberta, setAberta] = useState<string | null>(null)
  const [editando, setEditando] = useState<Transacao | null>(null)
  const [termico, setTermico] = useState(false)
  const dlg = useRef<HTMLDialogElement>(null)

  const tipo = new Map(contas.map(c => [c.id, c.tipo]))
  const mov = new Set(categorias.filter(c => c.grupo === 'movimento').map(c => c.id))
  const formaDe = (t: Transacao): Forma => t.valor > 0 ? 'entrada' : tipo.get(t.conta_id) === 'cartao' ? 'cartao' : /\bpix\b/i.test(t.descricao) ? 'pix' : 'debito'
  const conta = (t: Transacao) => !t.categoria_id || !mov.has(t.categoria_id)

  const termo = semAcento(q.trim())
  const lista = transacoes
    .filter(t => (!banco || bancoDe(t) === banco) && (!forma || formaDe(t) === forma) && (!cat || raizId(t.categoria_id, categorias) === cat) && (!dia || ref(t) === dia)
      && (!termo || semAcento(`${nomeDe(t)} ${t.descricao} ${categorias.find(c => c.id === t.categoria_id)?.nome ?? ''} ${t.notas ?? ''}`).includes(termo)))
    .sort((a, b) => ref(b).localeCompare(ref(a)) || b.criado_em.localeCompare(a.criado_em))
  const dias = new Map<string, Transacao[]>()
  for (const t of lista) dias.set(ref(t), [...(dias.get(ref(t)) ?? []), t])

  const validas = transacoes.filter(conta)
  const entrou = validas.filter(t => t.valor > 0).reduce((s, t) => s + Number(t.valor), 0)
  const saiu = -validas.filter(t => t.valor < 0).reduce((s, t) => s + Number(t.valor), 0)
  const porDia = new Map<string, number>()
  for (const t of validas) if (t.valor < 0) porDia.set(ref(t), (porDia.get(ref(t)) ?? 0) - Number(t.valor))
  const colunas = [...porDia].sort((a, b) => a[0].localeCompare(b[0]))
  const maxDia = Math.max(1, ...colunas.map(c => c[1]))
  const maxGrupo = Math.max(1, ...[...dias.values()].map(xs => -xs.filter(t => t.valor < 0 && conta(t)).reduce((s, t) => s + Number(t.valor), 0)))

  const porCat = new Map<string, number>()
  for (const t of validas) if (t.valor < 0) { const r = raizId(t.categoria_id, categorias) ?? '-'; porCat.set(r, (porCat.get(r) ?? 0) - Number(t.valor)) }
  const fatias = [...porCat].sort((a, b) => b[1] - a[1])
  let acc = 0
  const rosca = fatias.map(([id, v]) => { const c = categorias.find(x => x.id === id), de = acc / saiu * 360; acc += v
    return `${corCat(c, categorias)} ${de}deg ${acc / saiu * 360}deg` }).join(', ')
  const maiores = validas.filter(t => t.valor < 0).sort((a, b) => a.valor - b.valor).slice(0, 5)
  const repete = recorrencias.filter(r => r.ativa && r.tipo !== 'renda').sort((a, b) => b.valor - a.valor).slice(0, 6)
  // Um chip por banco (conta e cartão do mesmo banco juntos).
  const bancos = [...new Map(contas.filter(c => transacoes.some(t => t.conta_id === c.id)).map(c => [c.tipo === 'vr' ? 'vr' : c.banco, c])).entries()]
  const bancoDe = (t: Transacao) => { const c = contas.find(x => x.id === t.conta_id); return c?.tipo === 'vr' ? 'vr' : c?.banco }
  const catsPresentes = categorias.filter(c => !c.pai_id && porCat.has(c.id))
  const formas = (Object.keys(FORMAS) as Forma[]).filter(f => transacoes.some(t => formaDe(t) === f))
  const editar = (t: Transacao) => { setEditando(t); requestAnimationFrame(() => dlg.current?.showModal()) }
  const limpar = () => { setBanco(null); setForma(null); setCat(null); setDia(null); setQ('') }
  const filtrado = banco || forma || cat || dia || termo

  return (
    <div className="ex">
      <div className="ex-principal">
        <div className="ex-kpis">
          <div className="ex-kpi entrou"><span>Entrou</span><b className="num">{brl0(entrou)}</b></div>
          <div className="ex-kpi saiu"><span>Saiu</span><b className="num">{brl0(saiu)}</b></div>
          <div className="ex-kpi"><span>Sobrou</span><b className={`num${entrou - saiu < 0 ? ' neg' : ''}`}>{brl0(entrou - saiu)}</b></div>
        </div>

        {colunas.length > 1 && <section className="ex-card">
          <h3 className="ex-h3">Gasto por dia <small>{nomeMes(mes)} · toque num dia</small></h3>
          <div className="ex-colunas">{colunas.map(([d, v]) => <button key={d} aria-pressed={dia === d} title={`${dm(d)}: ${brl(v)}`} onClick={() => setDia(dia === d ? null : d)}>
            <i style={{ height: `${Math.max(3, v / maxDia * 100)}%` }} /><small>{d.slice(8, 10)}</small></button>)}</div>
        </section>}

        {revisar.length > 0 && <Revisar itens={revisar} contas={contas} categorias={categorias} />}

        <div className="ex-filtros">
          <label className="ex-busca"><Search size={16} /><input placeholder="Buscar no extrato" value={q} onChange={e => setQ(e.target.value)} />{q && <button onClick={() => setQ('')} aria-label="Limpar"><X size={14} /></button>}</label>
          <div className="ex-chips">
            {bancos.length > 1 && bancos.map(([k, c]) => <button key={k} className="ex-chip banco" aria-pressed={banco === k} style={{ '--b': corBanco(c) } as React.CSSProperties} onClick={() => setBanco(banco === k ? null : k)}>{c.tipo === 'vr' ? c.nome : BANCOS[c.banco]?.nome ?? c.nome}</button>)}
            {formas.length > 1 && formas.map(f => <button key={f} className="ex-chip" aria-pressed={forma === f} onClick={() => setForma(forma === f ? null : f)}>{FORMAS[f]}</button>)}
            {catsPresentes.map(c => <button key={c.id} className="ex-chip cat" aria-pressed={cat === c.id} style={{ '--c': corCat(c, categorias) } as React.CSSProperties} onClick={() => setCat(cat === c.id ? null : c.id)}>{c.nome}</button>)}
            {filtrado && <button className="ex-chip limpar" onClick={limpar}><X size={13} />Limpar</button>}
          </div>
        </div>

        {lista.length === 0 && <p className="dica">{transacoes.length ? 'Nada com esse filtro.' : 'Nenhuma transação neste mês. Lance pelo "+" ou importe um extrato.'}</p>}
        {[...dias].map(([d, xs]) => { const g = -xs.filter(t => t.valor < 0 && conta(t)).reduce((s, t) => s + Number(t.valor), 0)
          return <section className="ex-dia" key={d}>
            <header><b className="n">{d.slice(8, 10)}</b><span className="dl">{diaLongo(d, hoje)}<small>{xs.length} {xs.length === 1 ? 'lançamento' : 'lançamentos'}</small></span>
              <span className="tot"><b className="num">{g ? `−${brl(g)}` : ''}</b><i style={{ width: `${g / maxGrupo * 100}%` }} /></span></header>
            {xs.map(t => { const c = categorias.find(x => x.id === t.categoria_id), cn = contas.find(x => x.id === t.conta_id), mae = c?.pai_id ? categorias.find(x => x.id === c.pai_id) : null
              const aberto = aberta === t.id
              return <div key={t.id} className={`ex-tx${aberto ? ' aberta' : ''}`} style={{ '--c': corCat(c, categorias) } as React.CSSProperties}>
                <button className="ex-linha" aria-expanded={aberto} onClick={() => setAberta(aberto ? null : t.id)}>
                  <IconeCat c={c} todas={categorias} />
                  <span className="txt"><b>{nomeDe(t)}</b><small>
                    <span className="bb" style={{ '--b': corBanco(cn) } as React.CSSProperties}>{cn?.nome}</span>
                    <span>{FORMAS[formaDe(t)]}</span>
                    <span className="ct">{c ? (mae ? `${mae.nome} · ${c.nome}` : c.nome) : 'Sem categoria'}</span>
                    {t.parcela && <span className="pc">{t.parcela}/{t.parcelas}</span>}
                    {t.notas && <span className="nt">“{t.notas}”</span>}
                  </small></span>
                  <span className={`v num${t.valor > 0 ? ' pos' : ''}`}>{sinal(Number(t.valor))}</span>
                </button>
                {aberto && <div className="ex-acoes">
                  <small className="orig">No banco: {t.descricao}{cn?.tipo === 'cartao' && t.fatura ? ` · fatura ${dm(t.fatura)}` : ''}</small>
                  <button onClick={() => editar(t)}><Pencil size={14} />Nome, categoria e nota</button>
                  {t.valor < 0 && <button onClick={() => editar(t)}><CreditCard size={14} />Dividir</button>}
                  <Link href={`/diario?d=${t.data}`}><BookOpen size={14} />Ver no Diário</Link>
                </div>}
              </div> })}
          </section> })}
      </div>

      <aside className="ex-lado">
        {saiu > 0 && <section className="ex-card">
          <h3 className="ex-h3">Por categoria</h3>
          <div className="ex-rosca" style={{ background: `conic-gradient(${rosca})` }}><div><small>saiu</small><b className="num">{brl0(saiu)}</b></div></div>
          <div className="ex-leg">{fatias.slice(0, 7).map(([id, v]) => { const c = categorias.find(x => x.id === id)
            return <button key={id} aria-pressed={cat === id} style={{ '--c': corCat(c, categorias) } as React.CSSProperties} onClick={() => c && setCat(cat === id ? null : id)}>
              <span>{c?.nome ?? 'Sem categoria'}</span><b className="num">{Math.round(v / saiu * 100)}%</b></button> })}</div>
        </section>}
        {maiores.length > 0 && <section className="ex-card">
          <h3 className="ex-h3">Maiores do mês</h3>
          {maiores.map((t, i) => <button key={t.id} className="ex-maior" onClick={() => editar(t)}><b className="i">{i + 1}</b><span>{nomeDe(t)}<small>{dm(t.data)} · {raiz(categorias.find(c => c.id === t.categoria_id), categorias)?.nome ?? 'Sem categoria'}</small></span><b className="num">{brl0(-t.valor)}</b></button>)}
        </section>}
        {repete.length > 0 && <section className="ex-card">
          <h3 className="ex-h3">Repete todo mês</h3>
          {repete.map(r => <div key={r.id} className="ex-rep"><Repeat size={14} /><span>{r.nome}<small>dia {r.dia} · {r.tipo === 'assinatura' ? 'assinatura' : 'fixa'}</small></span><b className="num">{brl0(r.valor)}</b></div>)}
          <small className="suave">{brl0(repete.reduce((s, r) => s + Number(r.valor), 0))} por mês</small>
        </section>}
        {lista.length > 0 && <button className="botao secundario ex-termico" onClick={() => setTermico(true)}>Ver como cupom</button>}
      </aside>

      {termico && <div className="termico-fundo" onClick={e => e.target === e.currentTarget && setTermico(false)}><ExtratoTermico mes={mes} itens={lista} contas={contas} categorias={categorias} fechar={() => setTermico(false)} /></div>}
      <dialog className="criar item-dlg" ref={dlg} onClose={() => setEditando(null)} onClick={e => e.target === dlg.current && dlg.current?.close()}>
        {editando && <EditarTx key={editando.id} t={editando} contas={contas} categorias={categorias} fechar={() => dlg.current?.close()} />}
      </dialog>
    </div>
  )
}

/** "Para revisar": um cartão por compra nova, com o nome editável, as categorias como chips e "lembrar" (que guarda categoria e nome). */
function Revisar({ itens, contas, categorias }: { itens: Transacao[]; contas: Conta[]; categorias: Categoria[] }) {
  const [feitos, setFeitos] = useState<string[]>([])
  const fila = itens.filter(x => !feitos.includes(x.id))
  if (!fila.length) return null
  return (
    <section className="ex-revisar">
      <div className="cab"><Sparkles size={18} /><h2>Para revisar</h2><span>{fila.length} {fila.length === 1 ? 'compra nova' : 'compras novas'}</span></div>
      <div className="ex-trilho">{fila.slice(0, 12).map(x => <CartaoRevisar key={x.id} x={x} contas={contas} categorias={categorias} feito={() => setFeitos(f => [...f, x.id])} desfeito={() => setFeitos(f => f.filter(i => i !== x.id))} />)}</div>
      <LoteIA fila={fila} categorias={categorias} />
    </section>
  )
}

const COMUNS = ['Mercado', 'Comer fora', 'Transporte', 'Compras', 'Lazer', 'Casa', 'Saúde', 'Outros']

export const NAO_LEMBRA = 'Feito nesta. Não dá para lembrar: o banco manda essa descrição igual para qualquer compra.'

function CartaoRevisar({ x, contas, categorias, feito, desfeito }: { x: Transacao; contas: Conta[]; categorias: Categoria[]; feito: () => void; desfeito: () => void }) {
  const { avisar } = useItens()
  const [nome, setNome] = useState(nomeDe(x))
  const [lembrar, setLembrar] = useState(true)
  const [, iniciar] = useTransition()
  const cn = contas.find(c => c.id === x.conta_id)
  const grupo = x.valor > 0 ? 'entrada' : 'despesa'
  const sugestao = categorias.find(c => c.id === x.sugestao_id)
  const opcoes = categorias.filter(c => !c.pai_id && c.id !== sugestao?.id && (grupo === 'entrada' ? c.grupo === 'entrada' : COMUNS.includes(c.nome)))
  const outras = categorias.filter(c => !c.pai_id && !opcoes.includes(c) && c.id !== sugestao?.id)
  const escolher = (cat: string) => {
    feito()
    iniciar(async () => {
      if (nome.trim() && nome.trim() !== nomeDe(x)) { const r = await renomear(x.id, nome, lembrar); if (r.erro) avisar(r.erro) }
      const r = await categorizar(x.id, cat, lembrar)
      if (r.erro) { desfeito(); return avisar(r.erro) }
      if (r.dados === -1) avisar(NAO_LEMBRA)
      else if (r.dados) avisar(`Lembrado: mais ${r.dados} ${r.dados === 1 ? 'compra igual mudou' : 'compras iguais mudaram'}`)
    })
  }
  return (
    <div className="ex-rv">
      <div className="ex-rv-topo"><span className="bb" style={{ '--b': corBanco(cn) } as React.CSSProperties}>{cn?.nome}</span><small>{dm(x.data)}{x.parcela ? ` · ${x.parcela}/${x.parcelas}` : ''}</small>
        <b className="num">{brl(Math.abs(Number(x.valor)))}</b></div>
      <input className="nome" value={nome} onChange={e => setNome(e.target.value)} aria-label="Nome" />
      <small className="orig">{x.descricao}</small>
      <div className="chips">
        {sugestao && <button className="sug" onClick={() => escolher(sugestao.id)} title="Sugestão do Gemini"><Sparkles size={12} />{sugestao.nome}</button>}
        {opcoes.map(c => <button key={c.id} style={{ '--c': corCat(c, categorias) } as React.CSSProperties} onClick={() => escolher(c.id)}><i />{c.nome}</button>)}
        <select value="" onChange={e => e.target.value && escolher(e.target.value)} aria-label="Outra categoria"><option value="">Outra…</option>
          {outras.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
      </div>
      <label className="lembrar"><input type="checkbox" checked={lembrar} onChange={e => setLembrar(e.target.checked)} />Lembrar nome e categoria para as próximas</label>
    </div>
  )
}
