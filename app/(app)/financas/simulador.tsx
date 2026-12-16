'use client'
// Simulador: até 3 cenários lado a lado, cada um com blocos somáveis e reordenáveis, 12 meses e veredito pelo colchão. Não cria lançamentos.
import { useState, useTransition } from 'react'
import { ArrowDown, ArrowUp, Plus, Save, Trash2, X } from 'lucide-react'
import { simular, type Bloco } from '@/lib/financas'
import type { Categoria } from '@/lib/financas-banco'
import type { ContaSaldo } from '@/lib/financas-dados'
import { useItens } from '../itens'
import { apagarCenario, salvarCenario, salvarColchao } from './acoes'
import { brl, brl0, nomeMes } from './comum'
import { Ese, SaldoAteSalario } from './ese'
import type { BaseSimulador, Cenario, Saldos } from './tela'

type Local = Omit<Cenario, 'id'> & { id?: string; chave: string; mudou?: boolean }
const NOVOS: Record<Bloco['tipo'], [string, () => Bloco]> = {
  compra: ['Compra', () => ({ tipo: 'compra', nome: '', valor: 0, parcelas: 1, juros: 0, entrada: 0, mes: 0 })],
  renda_extra: ['Renda extra', () => ({ tipo: 'renda_extra', nome: '', valor: 0, mes: 0 })],
  salario: ['Novo salário', () => ({ tipo: 'salario', valor: 0, mes: 0 })],
  fixa: ['Nova fixa', () => ({ tipo: 'fixa', nome: '', valor: 0, mes: 0 })],
  cancelar: ['Cancelar fixa', () => ({ tipo: 'cancelar', nome: '', valor: 0, mes: 0 })],
}

export function Simulador(p: { base: BaseSimulador; categorias: Categoria[]; saldos: Saldos; contas: ContaSaldo[]; hoje: string; mesHoje: string }) {
  const b = p.base
  const variavel = Object.values(b.media).reduce((s, v) => s + v, 0) + b.semCategoria
  // O que costuma sobrar por mês: renda − fixas − dia a dia médio (3 meses) − parcelas que já existem no mês que vem.
  const sobraMes = b.renda - b.fixas - variavel - (b.parcelasExistentes[1] ?? 0)
  return <>
    <Ese e={b.ese} hoje={p.hoje} mesHoje={p.mesHoje} reserva={b.colchao} sobraMes={sobraMes} compra={b.compra} />
    <SaldoAteSalario e={b.ese} hoje={p.hoje} />
    <details className="sim-avancado" open={b.cenarios.length > 0 && !b.compra}>
      <summary>Cenários de 12 meses <small>compare compras, novo salário, fixas novas ou canceladas</small></summary>
      <Tela key={b.cenarios.map(c => c.id + c.nome).join()} {...p} />
    </details>
  </>
}

function Tela({ base, categorias, saldos, contas }: { base: BaseSimulador; categorias: Categoria[]; saldos: Saldos; contas: ContaSaldo[] }) {
  const { avisar } = useItens()
  const [ocupado, iniciar] = useTransition()
  const [colchao, setColchao] = useState(base.colchao)
  const [cens, setCens] = useState<Local[]>(() => {
    const salvos: Local[] = base.cenarios.map(c => ({ ...c, chave: c.id }))
    const item = base.compra
    // Vindo da Wishlist: um cenário novo já com a compra (só é gravado se você salvar).
    if (item) return [{ nome: item.nome.slice(0, 40), blocos: [{ ...NOVOS.compra[1](), nome: item.nome, valor: item.valor } as Bloco], ajustes: {}, ordem: salvos.length, chave: 'item', mudou: true }, ...salvos.slice(0, 2)]
    return salvos.length ? salvos : [{ nome: 'Cenário 1', blocos: [NOVOS.compra[1]()], ajustes: {}, ordem: 0, chave: 'novo0', mudou: true }]
  })
  const saldoInicial = contas.filter(c => c.tipo === 'corrente' || c.tipo === 'poupanca').reduce((s, c) => s + (saldos[c.id]?.valor ?? 0), 0)
  const cats = categorias.filter(c => !c.pai_id && base.media[c.id] > 0)
  const variavel = (aj: Record<string, number>) => cats.reduce((s, c) => s + (aj[c.id] ?? base.media[c.id]), 0) + base.semCategoria
  const mudar = (i: number, f: (c: Local) => Local) => setCens(xs => xs.map((c, j) => j === i ? { ...f(c), mudou: true } : c))
  const salvar = (c: Local, i: number) => iniciar(async () => {
    const r = await salvarCenario({ id: c.id, nome: c.nome, blocos: c.blocos, ajustes: c.ajustes, ordem: i })
    avisar(r.erro ?? 'Cenário salvo')
  })
  const apagar = (c: Local, i: number) => c.id ? iniciar(async () => { const r = await apagarCenario(c.id!); avisar(r.erro ?? 'Cenário apagado') }) : setCens(xs => xs.filter((_, j) => j !== i))

  return (
    <>
      <section className="sim-base painel-fin">
        <span>Base por mês: entra <b>{brl0(base.renda)}</b> · fixas <b>{brl0(base.fixas)}</b> · dia a dia <b>{brl0(variavel({}))}</b> (média de 3 meses) · em conta hoje <b>{brl0(saldoInicial)}</b></span>
        <label className="quando">Colchão mínimo <input type="number" min={0} step="50" value={colchao} onChange={e => setColchao(Number(e.target.value))}
          onBlur={() => colchao !== base.colchao && iniciar(async () => { const r = await salvarColchao(colchao); if (r.erro) avisar(r.erro) })} /></label>
      </section>

      <div className="sim-cols" style={{ '--n': cens.length } as React.CSSProperties}>
        {cens.map((c, i) => {
          const s = simular({ renda: base.renda, fixas: base.fixas, variavel: variavel(c.ajustes), parcelasExistentes: base.parcelasExistentes, saldoInicial, colchao, limite: base.limite, blocos: c.blocos })
          const maxS = Math.max(1, ...s.linhas.map(l => Math.abs(l.saldo)))
          const v = s.veredito
          return (
            <section key={c.chave} className="painel-fin sim-cen">
              <div className="sim-topo">
                <input className="sim-nome" value={c.nome} onChange={e => mudar(i, x => ({ ...x, nome: e.target.value }))} aria-label="Nome do cenário" />
                {c.mudou && <button className="opc" disabled={ocupado} onClick={() => salvar(c, i)} title="Salvar"><Save size={14} /></button>}
                <button className="opc" disabled={ocupado} onClick={() => apagar(c, i)} title="Apagar cenário"><Trash2 size={14} /></button>
              </div>
              <div className={`veredito ${v.tipo}`}>
                <span className="titulo">{v.tipo === 'cabe' ? 'Cabe' : v.tipo === 'aperta' ? 'Aperta' : 'Não cabe'}</span>
                <small>{v.tipo === 'cabe' ? `o saldo nunca fica abaixo de ${brl0(colchao)}` : v.tipo === 'aperta' ? `em ${nomeMes(base.meses[v.mes])} fica abaixo do colchão` : `em ${nomeMes(base.meses[v.mes])} o saldo fica negativo`}</small>
              </div>
              <div className="meses-s">{s.linhas.map((l, m) => <span key={m} className={l.saldo < 0 ? 'neg' : l.saldo < colchao ? 'aperto' : ''} title={`${nomeMes(base.meses[m])}: sobra ${brl(l.sobra)}, saldo ${brl(l.saldo)}, fatura ${brl(l.fatura)}`}>
                <i style={{ height: `${(Math.abs(l.saldo) / maxS) * 100}%` }} /><small>{nomeMes(base.meses[m]).slice(0, 3)}</small></span>)}</div>
              <p className="dica">Saldo no fim de cada mês. Menor: <b>{brl0(Math.min(...s.linhas.map(l => l.saldo)))}</b>
                {s.livreLimite && <> · limite livre mínimo <b>{brl0(Math.min(...s.livreLimite))}</b></>} · maior fatura <b>{brl0(Math.max(...s.linhas.map(l => l.fatura)))}</b></p>

              <div className="blocos">
                {c.blocos.map((b, k) => <BlocoEd key={k} b={b} meses={base.meses} fixas={base.fixasLista}
                  mudar={nb => mudar(i, x => ({ ...x, blocos: x.blocos.map((y, j) => j === k ? nb : y) }))}
                  tirar={() => mudar(i, x => ({ ...x, blocos: x.blocos.filter((_, j) => j !== k) }))}
                  mover={d => mudar(i, x => { const bl = [...x.blocos]; const [y] = bl.splice(k, 1); bl.splice(Math.max(0, Math.min(bl.length, k + d)), 0, y); return { ...x, blocos: bl } })} />)}
                <div className="opcoes">{(Object.keys(NOVOS) as Bloco['tipo'][]).map(t => <button key={t} className="opc" onClick={() => mudar(i, x => ({ ...x, blocos: [...x.blocos, NOVOS[t][1]()] }))}><Plus size={13} />{NOVOS[t][0]}</button>)}</div>
              </div>

              <details className="ajustes">
                <summary>Dia a dia: {brl0(variavel(c.ajustes))}/mês</summary>
                {cats.map(cat => <label key={cat.id} className="it"><span>{cat.nome}</span><span className="pont" />
                  <input type="number" min={0} step="10" value={Math.round(c.ajustes[cat.id] ?? base.media[cat.id])}
                    onChange={e => mudar(i, x => ({ ...x, ajustes: { ...x.ajustes, [cat.id]: Number(e.target.value) } }))} /></label>)}
                {base.semCategoria > 0 && <div className="it"><span>Sem categoria</span><span className="pont" /><b>{brl0(base.semCategoria)}</b></div>}
              </details>
            </section>
          )
        })}
      </div>
      {cens.length < 3 && <button className="botao secundario" style={{ marginTop: 16 }} onClick={() => setCens(xs => [...xs, { nome: `Cenário ${xs.length + 1}`, blocos: [], ajustes: {}, ordem: xs.length, chave: `novo${Date.now()}`, mudou: true }])}><Plus size={17} />Outro cenário para comparar</button>}
    </>
  )
}

function BlocoEd({ b, meses, fixas, mudar, tirar, mover }: { b: Bloco; meses: string[]; fixas: { id: string; nome: string; valor: number }[]; mudar: (b: Bloco) => void; tirar: () => void; mover: (d: number) => void }) {
  const n = (k: string, v: number, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <input type="number" min={0} step="0.01" value={v || ''} onChange={e => mudar({ ...b, [k]: Number(e.target.value) } as Bloco)} {...extra} />
  const mes = <select value={b.mes} onChange={e => mudar({ ...b, mes: Number(e.target.value) })} aria-label="Quando">
    {meses.map((m, i) => <option key={m} value={i}>{i === 0 ? 'este mês' : nomeMes(m)}</option>)}</select>
  return (
    <div className="bloco-sim">
      <div className="bloco-topo"><b>{NOVOS[b.tipo][0]}</b>
        <button onClick={() => mover(-1)} aria-label="Subir"><ArrowUp size={14} /></button><button onClick={() => mover(1)} aria-label="Descer"><ArrowDown size={14} /></button>
        <button onClick={tirar} aria-label="Tirar"><X size={14} /></button></div>
      {b.tipo === 'compra' && <div className="bloco-campos">
        <input value={b.nome} onChange={e => mudar({ ...b, nome: e.target.value })} placeholder="O quê" />
        <label>R$ {n('valor', b.valor)}</label>
        <label><select value={b.parcelas} onChange={e => mudar({ ...b, parcelas: Number(e.target.value) })}>
          {[1, 2, 3, 4, 5, 6, 8, 10, 12, 18, 24].map(x => <option key={x} value={x}>{x === 1 ? 'à vista' : `${x}x`}</option>)}</select></label>
        {b.parcelas > 1 && <label>juros % a.m. {n('juros', b.juros)}</label>}
        <label>entrada {n('entrada', b.entrada)}</label>
        <label>{b.mes === 0 ? 'compra' : 'adiar para'} {mes}</label>
      </div>}
      {(b.tipo === 'renda_extra' || b.tipo === 'fixa') && <div className="bloco-campos">
        <input value={b.nome} onChange={e => mudar({ ...b, nome: e.target.value })} placeholder={b.tipo === 'fixa' ? 'Academia, plano…' : '13º, freela…'} />
        <label>R$ {n('valor', b.valor)}</label><label>{b.tipo === 'fixa' ? 'a partir de' : 'em'} {mes}</label></div>}
      {b.tipo === 'salario' && <div className="bloco-campos"><label>novo salário R$ {n('valor', b.valor)}</label><label>a partir de {mes}</label></div>}
      {b.tipo === 'cancelar' && <div className="bloco-campos">
        <select value={b.nome} onChange={e => { const f = fixas.find(x => x.nome === e.target.value); mudar({ ...b, nome: e.target.value, valor: Number(f?.valor ?? 0) }) }}>
          <option value="">Qual fixa?</option>{fixas.map(f => <option key={f.id} value={f.nome}>{f.nome} · {brl0(Number(f.valor))}</option>)}</select>
        <label>a partir de {mes}</label></div>}
    </div>
  )
}
