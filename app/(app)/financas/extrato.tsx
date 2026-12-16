'use client'
// Extrato em papel térmico (ideia E2): o mês filtrado sai de uma maquininha. Só para ver; a lista de Gastos continua a de sempre.
import { useEffect, useState } from 'react'
import { Printer, X } from 'lucide-react'
import { nomeDe } from '@/lib/financas'
import type { Categoria, Conta, Transacao } from '@/lib/financas-banco'
import { brl, dm, nomeMes } from './comum'

const largura = (s: string, n: number) => s.length > n ? s.slice(0, n - 1) + '…' : s

export function ExtratoTermico({ mes, itens, contas, categorias, fechar }: { mes: string; itens: Transacao[]; contas: Conta[]; categorias: Categoria[]; fechar: () => void }) {
  const [saindo, setSaindo] = useState(false)
  useEffect(() => { const t = setTimeout(() => setSaindo(true), 60); return () => clearTimeout(t) }, [])
  const entrou = itens.filter(t => t.valor > 0).reduce((s, t) => s + Number(t.valor), 0)
  const saiu = -itens.filter(t => t.valor < 0).reduce((s, t) => s + Number(t.valor), 0)
  const ordem = [...itens].sort((a, b) => a.data.localeCompare(b.data))
  return (
    <div className="termico-palco">
      <header><b>Extrato</b><span><button onClick={() => { setSaindo(false); setTimeout(() => setSaindo(true), 60) }} aria-label="Imprimir de novo"><Printer size={18} /></button>
        <button onClick={fechar} aria-label="Fechar"><X size={18} /></button></span></header>
      <div className="termico-maq" />
      <div className={`termico${saindo ? ' sai' : ''}`}>
        <div className="t-centro"><b>NUCLEUS · EXTRATO</b></div>
        <div className="t-centro">{nomeMes(mes).toUpperCase()} · {itens.length} LANÇ.</div>
        <hr />
        {ordem.map(t => <div key={t.id} className="t-linha"><span>{dm(t.data)} {largura(nomeDe(t), 20)}</span><span>{t.valor > 0 ? '+' : '-'}{brl(Math.abs(Number(t.valor))).replace('R$', '').trim()}</span></div>)}
        <hr />
        <div className="t-linha"><span>ENTROU</span><span>{brl(entrou).replace('R$', '').trim()}</span></div>
        <div className="t-linha"><b>SAIU</b><b>{brl(saiu).replace('R$', '').trim()}</b></div>
        <div className="t-centro">*** obrigado ***</div>
      </div>
    </div>
  )
}
