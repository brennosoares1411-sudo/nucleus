'use client'
// Música › Trocas (seu lado): criar o link secreto da pessoa, mandar músicas e ver o que ela mandou.
import { useEffect, useState, useTransition } from 'react'
import { Copy, Pencil, RefreshCw, Share2, Trash2, UserPlus } from 'lucide-react'
import { useItens } from '../itens'
import { previaDoLink } from '../../r/acoes'
import type { Amigo, Comentario, Rec } from '@/lib/trocas'
import { Conversa, MandarMusica, type AcoesTroca } from './trocas'
import { apagarComentarioTroca, apagarPessoaTroca, apagarTroca, comentarTroca, criarPessoaTroca, enviarParaPessoa, lerComentariosTroca, ouviTroca, reagirTroca, renomearPessoaTroca, trocarLinkTroca } from './acoes-trocas'

export type RecDono = Rec & { amigo_id: string }

export function TrocasDono({ amigos, recs, comentarios }: { amigos: Amigo[]; recs: RecDono[]; comentarios: Comentario[] }) {
  const { avisar } = useItens()
  const [sel, setSel] = useState(amigos[0]?.id ?? null)
  // Veio da notificação de comentário (#c-<música>): abre a troca da pessoa certa; a Conversa abre o chat.
  useEffect(() => {
    const m = location.hash.match(/^#c-([0-9a-f-]{36})$/)
    const r = m && recs.find(x => x.id === m[1])
    if (r) setSel(r.amigo_id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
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
  const idsDela = new Set(dela.map(r => r.id))
  const comentariosDela = comentarios.filter(c => idsDela.has(c.rec_id))
  const acoes: AcoesTroca = {
    enviar: (l, m) => enviarParaPessoa(a.id, l, m), reagir: reagirTroca, ouvir: ouviTroca, apagar: apagarTroca, previa: previaDoLink,
    comentar: comentarTroca, lerComentarios: lerComentariosTroca, apagarComentario: apagarComentarioTroca,
  }
  /** Músicas não ouvidas + comentários não lidos de cada pessoa (bolinha no seletor). */
  const novidades = (id: string) => {
    const ids = new Set(recs.filter(r => r.amigo_id === id).map(r => r.id))
    return recs.filter(r => r.amigo_id === id && !r.de_mim && !r.ouvida_em).length + comentarios.filter(c => ids.has(c.rec_id) && !c.de_mim && !c.lido_em).length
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
        {amigos.length > 1 && <div className="tr-pessoas">{amigos.map(x => { const n = novidades(x.id); return <button key={x.id} aria-pressed={x.id === a.id} onClick={() => setSel(x.id)}>{x.nome}{n > 0 && <em>{n}</em>}</button> })}</div>}
        <MandarMusica para={a.nome} acoes={acoes} avisar={avisar} />
        <button className="add-l" onClick={() => setNovoAberto(true)}><UserPlus size={16} />Trocar com outra pessoa</button>
      </div>
      <Conversa eu="dono" nomeOutro={a.nome} recs={dela} comentarios={comentariosDela} acoes={acoes} avisar={avisar} />
    </div>
  )
}
