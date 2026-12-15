'use client'
// Cozinha, ideias escolhidas: receitas novas com o estoque (IA9), frutas e legumes da época (F31) e substituições (IA14).
import { useState, useTransition } from 'react'
import { Sparkles } from 'lucide-react'
import { NOMES_MESES, SAZONAIS } from '@/lib/sazonais'
import { casar } from '@/lib/receitas'
import { faltantesParaLista, ideiasDoEstoque, salvarReceita, substituir, type Ideia } from './acoes'

type Est = { nome: string; quantidade: number; estado: string }

/** IA9: 3 ideias novas com o que está em casa. Salvar vira receita do caderno (você revisa depois). */
export function IdeiasDoEstoque({ avisar }: { avisar: (t: string) => void }) {
  const [pedido, setPedido] = useState('')
  const [ideias, setIdeias] = useState<Ideia[] | null>(null)
  const [salvas, setSalvas] = useState<string[]>([])
  const [ocupado, iniciar] = useTransition()
  const pedir = () => iniciar(async () => { const r = await ideiasDoEstoque(pedido); if (r.erro) return avisar(r.erro); setIdeias(r.ideias ?? []); setSalvas([]) })
  const guardar = (i: Ideia) => iniciar(async () => {
    const r = await salvarReceita({ nome: i.nome, tempo: i.tempo, porcoes: i.porcoes, dificuldade: null, colecao: 'Ideias da IA', ingredientes: i.ingredientes.join('\n'), passos: i.passos.join('\n'),
      fonte_url: null, origem: 'manual', observacoes: 'Ideia gerada com o que havia no estoque. Confira as medidas.' })
    if (r.erro) return avisar(r.erro)
    setSalvas(s => [...s, i.nome]); avisar('Receita guardada no caderno')
  })
  return (
    <div className="coz-aba">
      <small className="dica">A IA lê só os nomes do estoque.</small>
      <div className="ia-linha"><input placeholder="Pedido (opcional): rápido, sem forno, leve…" value={pedido} onChange={e => setPedido(e.target.value)} aria-label="Pedido" />
        <button className="botao secundario" disabled={ocupado} onClick={pedir}><Sparkles size={16} />{ocupado ? 'Pensando…' : 'Sugerir'}</button></div>
      {ideias?.map(i => <div key={i.nome} className="ideia">
        <b>{i.nome}</b><small>{i.porcoes} {i.porcoes === 1 ? 'porção' : 'porções'}{i.tempo ? ` · ${i.tempo} min` : ''}{i.falta.length ? ` · falta ${i.falta.join(', ').toLowerCase()}` : ' · tem tudo'}</small>
        <p>{i.ingredientes.join(' · ')}</p>
        <ol>{i.passos.map((p, k) => <li key={k}>{p}</li>)}</ol>
        <div className="ia-linha">{salvas.includes(i.nome) ? <small>Guardada no caderno.</small> : <button className="botao secundario" disabled={ocupado} onClick={() => guardar(i)}>Guardar no caderno</button>}
          {i.falta.length > 0 && <button className="botao secundario" disabled={ocupado} onClick={() => iniciar(async () => { const r = await faltantesParaLista(i.falta); avisar(r.erro ?? 'Foi para a lista de compras') })}>Faltantes → lista</button>}</div>
      </div>)}
    </div>
  )
}

/** F31: o que está na época neste mês, e o que você já tem. Toque para pôr o que falta na lista do mercado. */
export function Sazonais({ estoque, hoje, avisar }: { estoque: Est[]; hoje: string; avisar: (t: string) => void }) {
  const [mes, setMes] = useState(Number(hoje.slice(5, 7)))
  const [marcados, setMarcados] = useState<string[]>([])
  const [ocupado, iniciar] = useTransition()
  const tem = estoque.filter(e => e.quantidade > 0 && e.estado !== 'acabou')
  const lista = SAZONAIS[mes]
  const grupo = (titulo: string, itens: string[]) => <div><div className="saz-rot">{titulo}</div><div className="saz-chips">{itens.map(n => {
    const jaTem = Boolean(casar(n, tem)), on = marcados.includes(n)
    return <button key={n} className={`saz-chip${jaTem ? ' tem' : ''}${on ? ' on' : ''}`} aria-pressed={on} disabled={jaTem} title={jaTem ? 'Já tem no estoque' : 'Marcar para a lista'}
      onClick={() => setMarcados(m => on ? m.filter(x => x !== n) : [...m, n])}>{jaTem ? '✓ ' : ''}{n}</button> })}</div></div>
  return (
    <div className="coz-aba">
      <div className="saz-meses" role="tablist" aria-label="Mês">{NOMES_MESES.map((n, i) => <button key={n} role="tab" aria-selected={mes === i + 1} onClick={() => { setMes(i + 1); setMarcados([]) }}>{n.slice(0, 3)}</button>)}</div>
      {grupo('Frutas', lista.frutas)}{grupo('Legumes e verduras', lista.legumes)}
      {marcados.length > 0 && <button className="botao secundario" disabled={ocupado} onClick={() => iniciar(async () => { const r = await faltantesParaLista(marcados); avisar(r.erro ?? `${marcados.length} na lista de compras`); setMarcados([]) })}>Pôr {marcados.length} na lista de compras</button>}
      <small className="dica">Referência geral para o Brasil; varia por região. ✓ = já tem no estoque.</small>
    </div>
  )
}

/** IA14: "não tenho X" → o que usar no lugar. */
export function Substituicoes({ avisar }: { avisar: (t: string) => void }) {
  const [item, setItem] = useState('')
  const [receita, setReceita] = useState('')
  const [opcoes, setOpcoes] = useState<{ troca: string; como: string }[] | null>(null)
  const [ocupado, iniciar] = useTransition()
  return (
    <div className="coz-aba">
      <form className="ia-linha" onSubmit={e => { e.preventDefault(); iniciar(async () => { const r = await substituir(item, receita); if (r.erro) return avisar(r.erro); setOpcoes(r.opcoes ?? []) }) }}>
        <input placeholder="Ex.: creme de leite" value={item} onChange={e => setItem(e.target.value)} aria-label="Ingrediente que falta" />
        <input placeholder="Para qual receita? (opcional)" value={receita} onChange={e => setReceita(e.target.value)} aria-label="Receita" />
        <button className="botao secundario" disabled={ocupado || !item.trim()}><Sparkles size={16} />{ocupado ? 'Pensando…' : 'Substituir'}</button></form>
      {opcoes && <ul className="subst-lista">{opcoes.map(o => <li key={o.troca}><b>{o.troca}</b><span>{o.como}</span></li>)}</ul>}
    </div>
  )
}

/** As três ferramentas da cozinha numa faixa compacta com abas. */
export function FerramentasCozinha({ estoque, hoje, avisar }: { estoque: Est[]; hoje: string; avisar: (t: string) => void }) {
  const [aba, setAba] = useState<'ideias' | 'epoca' | 'troca' | null>(null)
  const abas = [['ideias', 'Ideias com o que tenho'], ['epoca', 'Na época'], ['troca', 'Não tenho…']] as const
  return (
    <section className="coz-ferr">
      <div className="coz-abas" role="tablist" aria-label="Ferramentas da cozinha">
        {abas.map(([id, nome]) => <button key={id} role="tab" aria-selected={aba === id} onClick={() => setAba(a => a === id ? null : id)}>{id !== 'epoca' && <Sparkles size={14} />}{nome}</button>)}
      </div>
      {aba === 'ideias' && <IdeiasDoEstoque avisar={avisar} />}
      {aba === 'epoca' && <Sazonais estoque={estoque} hoje={hoje} avisar={avisar} />}
      {aba === 'troca' && <Substituicoes avisar={avisar} />}
    </section>
  )
}
