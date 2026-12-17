'use client'
// Engrenagem da Agenda: conexão com o Google, aniversários e notificações (as camadas ficam no painel da esquerda).
import { Fragment, useState, useTransition } from 'react'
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

// O aviso da manhã (7h30) junta várias áreas numa notificação só; cada interruptor liga ou tira a linha da área.
const AVISOS = [['compromissos', '🗓 Compromissos, na hora do lembrete'], ['tarefas', '✅ Tarefas com hora (o toque abre Feito, +1h e Amanhã)'],
  ['gastos', '💸 Lembrete de gastos às 21h (só em dia sem lançamento)'], ['wishlist', '🏷️ Wishlist: preço que baixou']] as const
const MANHA = [['resumo', '🗓 Agenda e tarefas do dia'], ['aniversarios', '🎂 Aniversários'], ['financas', '💳 Finanças: fatura, contas, orçamento, gasto fora do padrão'],
  ['casa', '🏠 Casa: rotinas atrasadas e o que vence no estoque'], ['look', '👕 Look do dia'], ['episodios', '📺 Séries: episódio novo']] as const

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
      {[...AVISOS, ...MANHA].map(([k, n], i) => (<Fragment key={k}>{i === AVISOS.length && <p className="dica">Aviso da manhã (7h30), uma notificação só com o dia e o clima. O que entra nele:</p>}
        <label className="ag-linha interruptor">
          <input type="checkbox" role="switch" checked={avisos[k] !== false} disabled={ocupado} onChange={e => rodar(() => salvarPreferencia('avisos', { ...avisos, [k]: e.target.checked }))} /><span>{n}</span></label></Fragment>))}
      <p className="dica">O número no ícone do app mostra as tarefas de hoje e atrasadas mais as transações para revisar.</p>
      <Notificacoes />
    </div>
  )
}
