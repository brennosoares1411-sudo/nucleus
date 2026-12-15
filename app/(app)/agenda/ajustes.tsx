'use client'
// Engrenagem da Agenda: conexão com o Google, aniversários e notificações (as camadas ficam no painel da esquerda).
import { useState, useTransition } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { useItens } from '../itens'
import { apagarAniversario, salvarAniversario, salvarPreferencia, sincronizar } from '../acoes'
import { Notificacoes } from '../notificacoes'

type Props = {
  avisos: Record<string, boolean>
  pessoas: { id: string; nome: string; aniversario: string }[]
  google: { conectado: boolean; erro: string | null }
  fechar: () => void
}

const AVISOS = [['resumo', 'Resumo do dia (8h): compromissos, tarefas e aniversários'], ['compromissos', 'Compromissos'], ['tarefas', 'Tarefas com hora'], ['aniversarios', 'Aniversários (9h)'], ['wishlist', 'Wishlist: preço que baixou'],
  ['gastos', 'Lembrete de gastos às 21h (só em dia sem lançamento)'], ['financas', 'Finanças: fatura, contas, orçamento, gasto fora do padrão (9h)'],
  ['casa', 'Casa: rotinas atrasadas e o que vence no estoque (9h)'], ['look', 'Guarda-roupa: clima e look do dia (7h)'], ['episodios', 'Séries: episódio novo (9h)']] as const

export function Ajustes({ avisos, pessoas, google, fechar }: Props) {
  const { avisar } = useItens()
  const [ocupado, iniciar] = useTransition()
  const [nome, setNome] = useState(''), [data, setData] = useState('')
  const rodar = (f: () => Promise<{ erro?: string }>, ok?: string) => iniciar(async () => { const r = await f(); if (r.erro) avisar(r.erro); else if (ok) avisar(ok) })
  return (
    <div className="painel">
      <div className="dlg-topo"><h2 className="titulo">Ajustes da agenda</h2><button className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <h3>Google Agenda</h3>
      {google.conectado
        ? <>{google.erro && <p className="dica">O Google respondeu com erro: {google.erro}</p>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="botao secundario" disabled={ocupado} onClick={() => rodar(() => sincronizar(true), 'Sincronizado')}><RefreshCw size={16} />Sincronizar agora</button>
            <a className="botao secundario" href="/api/drive/conectar?para=agenda">Reconectar</a></div></>
        : <a className="botao" href="/api/drive/conectar?para=agenda">Conectar Google Agenda</a>}
      <p className="dica">Quais agendas aparecem: no painel da esquerda, em &quot;Minhas agendas&quot;.</p>

      <h3>Aniversários</h3>
      {pessoas.map(x => (
        <div key={x.id} className="ag-linha"><span>{x.nome}</span><small>{x.aniversario.slice(8, 10)}/{x.aniversario.slice(5, 7)}{x.aniversario.startsWith('1900') ? '' : `/${x.aniversario.slice(0, 4)}`}</small>
          <button className="btn-icone" aria-label={`Tirar o aniversário de ${x.nome}`} onClick={() => rodar(() => apagarAniversario(x.id))}><X size={16} /></button></div>))}
      <form className="add-aniversario" onSubmit={e => { e.preventDefault(); rodar(() => salvarAniversario(nome, data), 'Aniversário salvo'); setNome(''); setData('') }}>
        <input placeholder="Nome" value={nome} onChange={e => setNome(e.target.value)} />
        <input type="date" value={data} onChange={e => setData(e.target.value)} aria-label="Data de nascimento" />
        <button className="botao secundario" disabled={ocupado}>Adicionar</button>
      </form>
      <p className="dica">Sem o ano? Use 1900. Os aniversários do Google ficam desligados para não aparecerem duas vezes.</p>

      <h3>Notificações</h3>
      {AVISOS.map(([k, n]) => (
        <label key={k} className="ag-linha interruptor">
          <input type="checkbox" role="switch" checked={avisos[k] !== false} disabled={ocupado} onChange={e => rodar(() => salvarPreferencia('avisos', { ...avisos, [k]: e.target.checked }))} /><span>{n}</span></label>))}
      <Notificacoes />
    </div>
  )
}
