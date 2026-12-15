'use client'
// Contas e cartões › Bancos pelo Meu Pluggy: cole o ID de cada conexão; o resto vem sozinho todo dia.
import { useState, useTransition } from 'react'
import { Link2, RefreshCw, Trash2 } from 'lucide-react'
import { estadoDoItem, type ItemPluggy } from '@/lib/pluggy'
import { useItens } from '../itens'
import { adicionarPluggy, removerPluggy, sincronizarAgora } from './acoes'

const ROTULO = { ok: 'Em dia', atualizando: 'Atualizando no banco', renovar: 'Renove a autorização', erro: 'Com erro' } as const
const quando = (iso: string | null) => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : 'nunca'
const diasAte = (iso: string | null) => iso ? Math.ceil((Date.parse(iso) - Date.now()) / 864e5) : null

export function BancosPluggy({ ativo, itens }: { ativo: boolean; itens: ItemPluggy[] }) {
  const { avisar } = useItens()
  const [id, setId] = useState('')
  const [ocupado, iniciar] = useTransition()
  const rodar = (f: () => Promise<{ erro?: string; dados?: unknown }>, ok: (d: unknown) => string) =>
    iniciar(async () => { const r = await f(); avisar(r.erro ?? ok(r.dados)) })
  const novas = (n: unknown) => n ? `${n} transações novas` : 'Nada novo por enquanto'

  return (
    <div className="painel-fin pg-bancos">
      <div className="rot-fin"><span>Bancos pelo Meu Pluggy</span>
        {itens.length > 0 && <button className="mu-chip" disabled={ocupado} onClick={() => rodar(sincronizarAgora, novas)}><RefreshCw size={14} className={ocupado ? 'girando' : ''} />Sincronizar agora</button>}
      </div>
      {!ativo && <p className="dica">Faltam as chaves PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET na Vercel.</p>}
      {itens.map(i => {
        const e = estadoDoItem(i.status, i.erro), d = diasAte(i.expira)
        return (
          <div key={i.id} className="pg-item" data-estado={e}>
            <span className="pg-ponto" />
            <span><b>{i.nome}</b><small className="suave">{ROTULO[e]} · última vez {quando(i.sincronizado_em)}{d != null && d <= 30 ? ` · autorização vence em ${Math.max(d, 0)} dias` : ''}</small>
              {i.erro && e !== 'ok' && <small className="pg-erro">{i.erro}</small>}</span>
            <button className="btn-ic" aria-label="Tirar conexão" disabled={ocupado} onClick={() => confirm('Tirar esta conexão? As contas e transações ficam.') && rodar(() => removerPluggy(i.id), () => 'Conexão tirada')}><Trash2 size={16} /></button>
          </div>
        )
      })}
      <form className="pg-novo" onSubmit={ev => { ev.preventDefault(); if (id.trim()) rodar(() => adicionarPluggy(id), n => { setId(''); return `Conectado · ${novas(n)}` }) }}>
        <Link2 size={16} />
        <input value={id} onChange={e => setId(e.target.value)} placeholder="Cole o ID da conexão (item id)" disabled={!ativo || ocupado} />
        <button className="botao" disabled={!ativo || ocupado || !id.trim()}>Conectar</button>
      </form>
      <p className="dica">No painel do Pluggy: Applications › seu app › Demo › Connect Account › <b>MeuPluggy</b>. Cada banco vira uma conexão; copie o ID de cada uma. A sincronização roda sozinha todo dia; a autorização vale 1 ano.</p>
    </div>
  )
}
