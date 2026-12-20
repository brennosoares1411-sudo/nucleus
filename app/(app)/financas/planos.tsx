'use client'
// Orçamento, Salário (com fluxo previsto), Metas e dívidas, Pessoas.
import { useMemo, useState, useTransition } from 'react'
import { Check, CircleAlert, CircleCheck, Gauge, Plus, Repeat, Trash2, Undo2 } from 'lucide-react'
import { acharRecorrentes, quitarAntes, seloOrcamento } from '@/lib/financas'
import { useItens } from '../itens'
import {
  apagarAcerto, apagarDivida, apagarMeta, apagarRecorrencia, marcarRecorrencia, quitarAcerto, salvarAcerto, salvarDivida, salvarMeta, salvarOrcamento, salvarRecorrencia, type DadosRecorrencia,
} from './acoes'
import { Logo, brl, brl0, corCat, dm, nomeMes } from './comum'
import type { Acerto, Dados, Divida, Ir } from './tela'

type R = { erro?: string; dados?: unknown }
function useRodar() {
  const { avisar } = useItens()
  const [ocupado, iniciar] = useTransition()
  return { ocupado, avisar, rodar: (f: () => Promise<R>, ok: string, depois?: () => void) => iniciar(async () => { const r = await f(); if (r.erro) return avisar(r.erro); avisar(ok); depois?.() }) }
}
const linha = (rotulo: string, filho: React.ReactNode) => <label className="campo"><span className="rot">{rotulo}</span><span className="val">{filho}</span></label>
const numero = (v: string) => v === '' ? null : Number(v.replace(',', '.'))

// ---------- Orçamento ----------

export function Orcamento({ categorias, resumo: r, mes, ir }: Dados & { ir: Ir }) {
  const { ocupado, rodar } = useRodar()
  const [editando, setEditando] = useState<string | null>(null)
  const [valor, setValor] = useState('')
  const raizes = categorias.filter(c => !c.pai_id && c.grupo === 'despesa')
  const comLimite = raizes.filter(c => c.orcamento), semLimite = raizes.filter(c => !c.orcamento)
  const sobra = comLimite.reduce((s, c) => s + Math.max(0, Number(c.orcamento) - (r.porCat[c.id] ?? 0)), 0)
  const SELO = { tranquilo: [CircleCheck, 'Tranquilo', 'ok'], atencao: [Gauge, 'Atenção', 'at'], passou: [CircleAlert, 'Passou', 'passou'] } as const

  const editar = (id: string, atual: number | null) => { setEditando(id); setValor(atual ? String(atual) : '') }
  const form = (id: string) => (
    <form className="orc-edit" onSubmit={e => { e.preventDefault(); rodar(() => salvarOrcamento(id, numero(valor)), 'Limite salvo', () => setEditando(null)) }}>
      <input autoFocus type="number" min={0} step="10" value={valor} onChange={e => setValor(e.target.value)} placeholder="Limite" />
      <button className="opc" disabled={ocupado}><Check size={14} /></button>
    </form>
  )

  return (
    <>
      <section className="total-orc">
        <span className="titulo grande num">{brl0(sobra)}</span>
        <span>{comLimite.length ? `ainda cabem nos limites de ${nomeMes(mes)}` : 'Defina limites por categoria para acompanhar o mês'}<br />
          <small className="suave">Conta o gasto do dia a dia e as parcelas; contas fixas ficam de fora.</small></span>
      </section>
      {comLimite.length > 0 && <section className="eq">
        {comLimite.map(c => { const gasto = r.porCat[c.id] ?? 0, lim = Number(c.orcamento), p = gasto / lim, s = SELO[seloOrcamento(gasto, lim, r.ritmo)], I = s[0]
          return <div key={c.id} className={`col${p > 1 ? ' passou' : ''}`} style={{ '--cor': corCat(c, categorias) } as React.CSSProperties}>
            <button className="tubo" onClick={() => ir({ aba: 'transacoes', cat: c.id })} title={`${c.nome}: ${brl(gasto)} de ${brl(lim)}`}><span className="cheio" style={{ height: `${Math.min(p, 1) * 100}%` }} /></button>
            <span className="nm">{c.nome}</span>
            {editando === c.id ? form(c.id) : <button className="valor-orc" onClick={() => editar(c.id, lim)} title="Mudar limite"><b className="num">{p > 1 ? `−${brl0(gasto - lim).replace('R$', '').trim()}` : brl0(lim - gasto).replace('R$', '').trim()}</b></button>}
            <span className={`selo ${s[2]}`}><I />{s[1]}</span>
          </div> })}
      </section>}
      {semLimite.length > 0 && <section className="painel-fin" style={{ marginTop: 18 }}>
        <div className="rot-fin"><span>Sem limite</span><span>toque para definir</span></div>
        <div className="sem-limite">{semLimite.map(c => <div key={c.id} className="it" style={{ '--cor': corCat(c, categorias) } as React.CSSProperties}>
          <span className="pt-cat" /><button onClick={() => ir({ aba: 'transacoes', cat: c.id })}>{c.nome}</button><span className="pont" />
          <b>{brl(r.porCat[c.id] ?? 0)}</b>{editando === c.id ? form(c.id) : <button className="opc" onClick={() => editar(c.id, null)}><Plus size={14} />Limite</button>}</div>)}</div>
      </section>}
    </>
  )
}

// ---------- Salário (renda), o que se repete no extrato (só consulta) e fluxo previsto ----------
// Contas fixas e assinaturas não se cadastram mais: com o extrato automático, entram como gasto comum quando caem.

const NOVA: DadosRecorrencia = { nome: '', tipo: 'renda', valor: 0, dia: 5, trecho: null, categoria_id: null, conta_id: null, ativa: true }

export function Fixas({ recorrencias, categorias, contas, vencimentos = [], saldos = {}, hoje, extrato = [] }: Dados) {
  const { ocupado, rodar } = useRodar()
  const [edit, setEdit] = useState<DadosRecorrencia | null>(null)
  const rendas = recorrencias.filter(r => r.tipo === 'renda')
  const recs = useMemo(() => rendas.map(r => ({ ...r, valor: Number(r.valor) })), [rendas])
  const achados = useMemo(() => acharRecorrentes(extrato.map(t => ({ ...t, valor: Number(t.valor) })), categorias, recs), [extrato, categorias, recs])
  const entram = achados.filter(a => a.tipo === 'renda'), saem = achados.filter(a => a.tipo !== 'renda').sort((a, b) => b.valor - a.valor)
  const caixa = contas.filter(c => c.tipo === 'corrente').reduce((s, c) => s + (saldos[c.id]?.valor ?? 0), 0)
  let corre = caixa
  const fluxo = vencimentos.map(v => { corre += v.tipo === 'renda' ? v.valor : -v.valor; return { ...v, saldo: corre } })

  return (
    <div className="contas-tela">
      <div>
        <section className="painel-fin" style={{ marginBottom: 16 }}>
          <div className="rot-fin"><span>Salário e renda</span><span>{brl0(rendas.filter(r => r.ativa).reduce((s, r) => s + Number(r.valor), 0))}/mês</span></div>
          {rendas.length === 0 && <p className="dica">Cadastre o salário para o &quot;posso gastar&quot; funcionar antes de ele cair.</p>}
          {rendas.map(r => { const cn = contas.find(x => x.id === r.conta_id)
            return <button key={r.id} className={`conta-d${r.ativa ? '' : ' suave'}`} onClick={() => setEdit({ ...r, valor: Number(r.valor) })}>
              {cn ? <Logo conta={cn} t={32} /> : <span className="ic-cat" />}
              <span><b>{r.nome}</b><small className="suave">no dia do salário{!r.ativa ? ' · pausada' : ''}</small></span>
              <span className="saldo-conta"><b className="num">{brl(Number(r.valor))}</b></span>
            </button> })}
          {entram.map(a => <div key={a.chave} className="fx-it"><div className="fx-linha">
            <span><b>{a.nome}</b><small className="suave">entra todo dia {a.dia} · visto em {a.meses} meses</small></span>
            <button type="button" className="mu-chip" disabled={ocupado} onClick={() => rodar(() => marcarRecorrencia(a.transacao_id, 'renda', { nome: a.nome, valor: a.valor, dia: a.dia }), 'Renda cadastrada')}>É renda</button></div></div>)}
          {!edit && <button className="botao secundario" style={{ marginTop: 10 }} onClick={() => setEdit(NOVA)}><Plus size={17} />Cadastrar renda</button>}
        </section>
        {edit && <form className="painel-fin" style={{ marginBottom: 16 }} onSubmit={e => { e.preventDefault(); rodar(() => salvarRecorrencia({ ...edit, tipo: 'renda' }), 'Salvo', () => setEdit(null)) }}>
          <div className="rot-fin"><span>{edit.id ? 'Editar renda' : 'Nova renda'}</span></div>
          <div className="campos">
            {linha('Nome', <input value={edit.nome} onChange={e => setEdit({ ...edit, nome: e.target.value })} placeholder="Salário" />)}
            {linha('Valor', <input type="number" min={0} step="0.01" value={edit.valor || ''} onChange={e => setEdit({ ...edit, valor: Number(e.target.value) })} />)}
            {linha('No extrato', <input value={edit.trecho ?? ''} onChange={e => setEdit({ ...edit, trecho: e.target.value })} placeholder="Trecho da descrição (ex.: EMPRESA LTDA)" />)}
            {linha('Conta', <select value={edit.conta_id ?? ''} onChange={e => setEdit({ ...edit, conta_id: e.target.value || null })}>
              <option value="">Qualquer</option>{contas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>)}
            {edit.id && linha('Ativa', <input type="checkbox" checked={edit.ativa} onChange={e => setEdit({ ...edit, ativa: e.target.checked })} />)}
          </div>
          <div className="dlg-rodape">
            {edit.id && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarRecorrencia(edit.id!), 'Apagada', () => setEdit(null))}><Trash2 size={17} />Apagar</button>}
            <button type="button" className="botao secundario" onClick={() => setEdit(null)}>Cancelar</button>
            <button className="botao" disabled={ocupado}>Salvar</button>
          </div>
        </form>}
        <section className="painel-fin">
          <div className="rot-fin"><span><Repeat size={14} /> Se repete todo mês</span><span>{brl0(saem.reduce((s, a) => s + a.valor, 0))}/mês</span></div>
          {!extrato.length && <p className="dica">Ainda não há extrato. Conecte o banco em ⋯ › Bancos e cartões.</p>}
          {extrato.length > 0 && !saem.length && <p className="dica">Nada se repetindo nos últimos meses.</p>}
          {saem.map(a => { const cn = contas.find(c => c.id === a.conta_id)
            return <div key={a.chave} className="fx-it"><div className="fx-linha">
              <span><b>{a.nome}</b><small className="suave">todo dia {a.dia} · visto em {a.meses} meses{cn ? ` · ${cn.nome}` : ''}</small></span>
              <b className="num">{brl(a.valor)}</b></div></div> })}
          {saem.length > 0 && <p className="dica" style={{ marginTop: 10 }}>Só para consulta: contas e assinaturas achadas no extrato. Elas contam como gasto comum.</p>}
        </section>
      </div>
      <div>
        <section className="painel-fin">
          <div className="rot-fin"><span>Fluxo previsto · 60 dias</span><span>{brl0(caixa)} hoje</span></div>
          {fluxo.length === 0 && <p className="dica">Nada previsto. Cadastre a renda e os cartões.</p>}
          {fluxo.map((v, i) => <div key={i} className={`it fluxo${v.saldo < 0 ? ' negativo' : ''}`}>
            <span className="data-f">{v.data === hoje ? 'hoje' : dm(v.data)}</span>{v.nome}<span className="pont" />
            <b className={v.tipo === 'renda' ? 'pos' : ''}>{v.tipo === 'renda' ? '+' : '−'}{brl0(v.valor).replace('R$', '').trim()}</b><small className="num">{brl0(v.saldo)}</small></div>)}
          <p className="dica" style={{ marginTop: 10 }}>Saldo das contas correntes mais o salário e as faturas. O gasto do dia a dia não entra aqui.</p>
        </section>
      </div>
    </div>
  )
}

// ---------- Metas e dívidas ----------

export function Metas({ metas = [], dividas = [], contas, saldos = {} }: Dados) {
  const { ocupado, rodar } = useRodar()
  const [meta, setMeta] = useState<{ id?: string; nome: string; alvo: number; conta_id: string | null } | null>(null)
  const [div, setDiv] = useState<Omit<Divida, 'id'> & { id?: string } | null>(null)
  const caixinhas = contas.filter(c => c.tipo === 'poupanca')
  return (
    <div className="contas-tela">
      <section className="painel-fin">
        <div className="rot-fin"><span>Metas</span><span>guardado fica fora do &quot;posso gastar&quot;</span></div>
        {metas.length === 0 && !meta && <p className="dica">Uma meta é um nome e um valor; o progresso é o saldo da caixinha ligada.</p>}
        {metas.map(m => { const s = m.conta_id ? saldos[m.conta_id]?.valor ?? 0 : 0, p = Math.min(1, s / Number(m.alvo))
          return <button key={m.id} className="meta" onClick={() => setMeta({ ...m, alvo: Number(m.alvo) })}>
            <span className="meta-topo"><b>{m.nome}</b><span className="num">{brl0(s)} de {brl0(Number(m.alvo))}</span></span>
            <span className="limite-d"><i style={{ width: `${p * 100}%`, background: 'var(--dinheiro)' }} /></span>
            <small className="suave">{p >= 1 ? 'Chegou lá!' : `faltam ${brl0(Number(m.alvo) - s)}`}{m.conta_id ? ` · ${contas.find(c => c.id === m.conta_id)?.nome}` : ' · sem caixinha ligada'}</small>
          </button> })}
        {meta ? <form onSubmit={e => { e.preventDefault(); rodar(() => salvarMeta(meta), 'Meta salva', () => setMeta(null)) }}>
          <div className="campos">
            {linha('Nome', <input value={meta.nome} onChange={e => setMeta({ ...meta, nome: e.target.value })} placeholder="Viagem, reserva…" />)}
            {linha('Alvo', <input type="number" min={0} step="50" value={meta.alvo || ''} onChange={e => setMeta({ ...meta, alvo: Number(e.target.value) })} />)}
            {linha('Caixinha', <select value={meta.conta_id ?? ''} onChange={e => setMeta({ ...meta, conta_id: e.target.value || null })}>
              <option value="">Nenhuma</option>{caixinhas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>)}
          </div>
          {caixinhas.length === 0 && <p className="dica">Cadastre a caixinha em Contas (tipo Poupança / caixinha) com o saldo de hoje.</p>}
          <div className="dlg-rodape">
            {meta.id && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarMeta(meta.id!), 'Meta apagada', () => setMeta(null))}><Trash2 size={17} /></button>}
            <button type="button" className="botao secundario" onClick={() => setMeta(null)}>Cancelar</button><button className="botao" disabled={ocupado}>Salvar</button></div>
        </form> : <button className="botao secundario" style={{ marginTop: 12 }} onClick={() => setMeta({ nome: '', alvo: 0, conta_id: caixinhas[0]?.id ?? null })}><Plus size={17} />Nova meta</button>}
      </section>

      <section className="painel-fin">
        <div className="rot-fin"><span>Dívidas</span><span>{brl0(dividas.reduce((s, d) => s + Number(d.saldo), 0))}</span></div>
        {dividas.length === 0 && !div && <p className="dica">Nenhuma dívida. Que continue assim.</p>}
        {dividas.map(d => { const q = quitarAntes(Number(d.saldo), Number(d.parcela), Number(d.juros))
          return <button key={d.id} className="meta" onClick={() => setDiv({ ...d, saldo: Number(d.saldo), parcela: Number(d.parcela), juros: Number(d.juros) })}>
            <span className="meta-topo"><b>{d.nome}</b><span className="num">{brl(Number(d.saldo))}</span></span>
            <small className="suave">{brl(Number(d.parcela))}/mês · {Number(d.juros)}% a.m.{d.fim ? ` · até ${dm(d.fim)}/${d.fim.slice(2, 4)}` : ''}</small>
            <small>{q.parcelas === Infinity ? 'A parcela não cobre os juros: a dívida cresce.' : q.economia > 0 ? `Quitar hoje economiza ${brl0(q.economia)} (faltam ${q.parcelas} parcelas)` : `Faltam ${q.parcelas} parcelas, sem juros`}</small>
          </button> })}
        {div ? <form onSubmit={e => { e.preventDefault(); rodar(() => salvarDivida(div), 'Dívida salva', () => setDiv(null)) }}>
          <div className="campos">
            {linha('Nome', <input value={div.nome} onChange={e => setDiv({ ...div, nome: e.target.value })} />)}
            {linha('Saldo devedor', <input type="number" min={0} step="0.01" value={div.saldo || ''} onChange={e => setDiv({ ...div, saldo: Number(e.target.value) })} />)}
            {linha('Parcela', <input type="number" min={0} step="0.01" value={div.parcela || ''} onChange={e => setDiv({ ...div, parcela: Number(e.target.value) })} />)}
            {linha('Juros % a.m.', <input type="number" min={0} step="0.01" value={div.juros} onChange={e => setDiv({ ...div, juros: Number(e.target.value) })} />)}
            {linha('Termina em', <input type="date" value={div.fim ?? ''} onChange={e => setDiv({ ...div, fim: e.target.value || null })} />)}
          </div>
          <div className="dlg-rodape">
            {div.id && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarDivida(div.id!), 'Dívida apagada', () => setDiv(null))}><Trash2 size={17} /></button>}
            <button type="button" className="botao secundario" onClick={() => setDiv(null)}>Cancelar</button><button className="botao" disabled={ocupado}>Salvar</button></div>
        </form> : <button className="botao secundario" style={{ marginTop: 12 }} onClick={() => setDiv({ nome: '', saldo: 0, parcela: 0, juros: 0, fim: null, notas: null })}><Plus size={17} />Registrar dívida</button>}
      </section>
    </div>
  )
}

// ---------- Pessoas: a receber, a pagar, dividir ----------

export function Pessoas({ acertos }: { acertos: Acerto[] }) {
  const { ocupado, rodar } = useRodar()
  const hoje = new Date().toISOString().slice(0, 10)
  const [novo, setNovo] = useState({ pessoa: '', descricao: '', valor: '', direcao: 'me deve', data: hoje })
  const [vendoQuitados, setVendoQuitados] = useState(false)
  const abertos = acertos.filter(a => !a.quitado_em), quitados = acertos.filter(a => a.quitado_em)
  const porPessoa = new Map<string, Acerto[]>()
  for (const a of abertos) porPessoa.set(a.pessoa, [...(porPessoa.get(a.pessoa) ?? []), a])
  const receber = abertos.filter(a => a.valor > 0).reduce((s, a) => s + Number(a.valor), 0), pagar = -abertos.filter(a => a.valor < 0).reduce((s, a) => s + Number(a.valor), 0)
  const lista = (xs: Acerto[]) => xs.map(a => <div key={a.id} className="it">
    <span className="data-f">{dm(a.data)}</span>{a.descricao || (a.valor > 0 ? 'Te deve' : 'Você deve')}<span className="pont" />
    <b className={a.valor > 0 ? 'pos' : ''}>{brl(Math.abs(Number(a.valor)))}</b>
    <button className="opc" disabled={ocupado} title={a.quitado_em ? 'Desfazer' : 'Acertado'} onClick={() => rodar(() => quitarAcerto(a.id, !a.quitado_em), a.quitado_em ? 'Reaberto' : 'Acertado')}>{a.quitado_em ? <Undo2 size={14} /> : <Check size={14} />}</button>
    <button className="opc" disabled={ocupado} title="Apagar" onClick={() => rodar(() => apagarAcerto(a.id), 'Apagado')}><Trash2 size={14} /></button></div>)

  return (
    <div className="contas-tela">
      <div>
        <section className="total-orc"><span className="titulo grande num pos">{brl0(receber)}</span><span>a receber{pagar ? <><br /><b>{brl0(pagar)}</b> a pagar</> : null}</span></section>
        {porPessoa.size === 0 && <p className="dica">Ninguém te deve e você não deve a ninguém. Para dividir uma compra, abra a transação e use &quot;Dividir com&quot;.</p>}
        {[...porPessoa].map(([pessoa, xs]) => { const s = xs.reduce((t, a) => t + Number(a.valor), 0)
          return <section key={pessoa} className="painel-fin" style={{ marginBottom: 12 }}>
            <div className="rot-fin"><span>{pessoa}</span><span className={s > 0 ? 'pos' : ''}>{s > 0 ? `te deve ${brl(s)}` : `você deve ${brl(-s)}`}</span></div>{lista(xs)}</section> })}
        {quitados.length > 0 && <button className="btn-mes texto" onClick={() => setVendoQuitados(!vendoQuitados)}>{vendoQuitados ? 'Esconder' : 'Ver'} acertados ({quitados.length})</button>}
        {vendoQuitados && <section className="painel-fin suave">{lista(quitados)}</section>}
      </div>
      <form className="painel-fin" onSubmit={e => { e.preventDefault()
        const v = numero(novo.valor) ?? 0
        rodar(() => salvarAcerto({ pessoa: novo.pessoa, descricao: novo.descricao, valor: novo.direcao === 'me deve' ? v : -v, data: novo.data }), 'Anotado', () => setNovo({ ...novo, descricao: '', valor: '' })) }}>
        <div className="rot-fin"><span>Anotar</span></div>
        <div className="campos">
          {linha('Quem', <input value={novo.pessoa} onChange={e => setNovo({ ...novo, pessoa: e.target.value })} list="pessoas-fin" placeholder="Nome" />)}
          <datalist id="pessoas-fin">{[...new Set(acertos.map(a => a.pessoa))].map(n => <option key={n} value={n} />)}</datalist>
          {linha('', <span className="segmentos">{['me deve', 'eu devo'].map(d => <button type="button" key={d} aria-pressed={novo.direcao === d} onClick={() => setNovo({ ...novo, direcao: d })}>{d === 'me deve' ? 'Me deve' : 'Eu devo'}</button>)}</span>)}
          {linha('Valor', <input type="number" min={0} step="0.01" value={novo.valor} onChange={e => setNovo({ ...novo, valor: e.target.value })} />)}
          {linha('O quê', <input value={novo.descricao} onChange={e => setNovo({ ...novo, descricao: e.target.value })} placeholder="Opcional" />)}
          {linha('Quando', <input type="date" value={novo.data} onChange={e => setNovo({ ...novo, data: e.target.value })} />)}
        </div>
        <div className="dlg-rodape"><button className="botao" disabled={ocupado}>Anotar</button></div>
      </form>
    </div>
  )
}



// ---------- Fixas: pegar do extrato (o que veio do banco) em vez de cadastrar ----------

