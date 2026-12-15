'use client'
// Música › Trocas (seu lado): criar o link secreto da pessoa, mandar músicas e ver o que ela mandou.
import { useState, useTransition } from 'react'
import { Copy, Pencil, RefreshCw, Share2, Trash2, UserPlus } from 'lucide-react'
import { useItens } from '../itens'
import { previaDoLink } from '../../r/acoes'
import type { Amigo, Rec } from '@/lib/trocas'
import { Conversa, MandarMusica, type AcoesTroca } from './trocas'
import { apagarPessoaTroca, apagarTroca, criarPessoaTroca, enviarParaPessoa, ouviTroca, reagirTroca, renomearPessoaTroca, trocarLinkTroca } from './acoes-trocas'

export type RecDono = Rec & { amigo_id: string }

export function TrocasDono({ amigos, recs }: { amigos: Amigo[]; recs: RecDono[] }) {
  const { avisar } = useItens()
  const [sel, setSel] = useState(amigos[0]?.id ?? null)
  const [nome, setNome] = useState('')
  const [novoAberto, setNovoAberto] = useState(false)
  const [ocupado, iniciar] = useTransition()
  const a = amigos.find(x => x.id === sel) ?? amigos[0]
  const rodar = (f: () => Promise<{ erro?: string }>, ok?: string) => iniciar(async () => { const r = await f(); if (r.erro) avisar(r.erro); else if (ok) avisar(ok) })

  if (!a || novoAberto) return (
    <div className="tr-convite">
      <span style={{ fontSize: 40 }}>🎧</span>
      <h2 className="titulo">Trocar músicas com alguém</h2>
      <p>Você cria um link secreto e manda para a pessoa. Ela abre sem precisar de conta e só enxerga esta troca: o que você mandou, o que ela mandou e as reações. Instalando o link na tela de início do iPhone, ela recebe notificação quando chega música, e você também.</p>
      <form onSubmit={e => { e.preventDefault(); rodar(async () => { const r = await criarPessoaTroca(nome); if (!r.erro) { setNome(''); setNovoAberto(false) } return r }, 'Link criado. Agora é só mandar para ela.') }}>
        <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome da pessoa" autoFocus maxLength={60} />
        <button className="botao" disabled={!nome.trim() || ocupado}><UserPlus size={16} />Criar link</button>
      </form>
      {amigos.length > 0 && <button className="botao secundario" onClick={() => setNovoAberto(false)}>Voltar</button>}
    </div>
  )

  const link = typeof location !== 'undefined' ? `${location.origin}/r/${a.token}` : `/r/${a.token}`
  const dela = recs.filter(r => r.amigo_id === a.id)
  const acoes: AcoesTroca = {
    enviar: (l, m) => enviarParaPessoa(a.id, l, m), reagir: reagirTroca, ouvir: ouviTroca, apagar: apagarTroca, previa: previaDoLink,
  }
  const copiar = async () => { try { await navigator.clipboard.writeText(link); avisar('Link copiado') } catch { avisar(link) } }
  const compartilhar = async () => { try { await navigator.share({ title: 'Trocas de música', text: `Bora trocar músicas? Abre aqui e adiciona na tela de início:`, url: link }) } catch { /* cancelou */ } }

  return (
    <div className="tr-dono">
      <div className="tr-lado">
        <div className="tr-pessoa">
          <div className="tr-pessoa-topo"><span className="tr-pessoa-nome">Você ⇄ {a.nome}</span></div>
          <small>{a.ultimo_acesso ? `Abriu o link ${new Date(a.ultimo_acesso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}` : 'Ainda não abriu o link'} · {dela.length} {dela.length === 1 ? 'música' : 'músicas'}</small>
          <div className="tr-pessoa-acoes">
            <button onClick={copiar}><Copy size={14} />Copiar link</button>
            {typeof navigator !== 'undefined' && 'share' in navigator && <button onClick={compartilhar}><Share2 size={14} />Mandar</button>}
            <button className="claro" onClick={() => { const n = prompt('Nome da pessoa', a.nome); if (n && n !== a.nome) rodar(() => renomearPessoaTroca(a.id, n), 'Nome trocado') }} aria-label="Renomear"><Pencil size={14} /></button>
            <button className="claro" onClick={() => confirm(`Gerar um link novo? O antigo para de funcionar e ${a.nome} vai precisar do novo.`) && rodar(() => trocarLinkTroca(a.id), 'Link novo criado. Copie e mande de novo.')} title="Trocar link (se vazou)"><RefreshCw size={14} /></button>
            <button className="claro" onClick={() => confirm(`Apagar a troca com ${a.nome}? Todas as músicas somem e o link para de funcionar.`) && rodar(() => apagarPessoaTroca(a.id), 'Troca apagada')} aria-label="Apagar"><Trash2 size={14} /></button>
          </div>
        </div>
        {amigos.length > 1 && <div className="tr-pessoas">{amigos.map(x => <button key={x.id} aria-pressed={x.id === a.id} onClick={() => setSel(x.id)}>{x.nome}</button>)}</div>}
        <MandarMusica para={a.nome} acoes={acoes} avisar={avisar} />
        <button className="add-l" onClick={() => setNovoAberto(true)}><UserPlus size={16} />Trocar com outra pessoa</button>
      </div>
      <Conversa eu="dono" nomeOutro={a.nome} recs={dela} acoes={acoes} avisar={avisar} />
    </div>
  )
}
