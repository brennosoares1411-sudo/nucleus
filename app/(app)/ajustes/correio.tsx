'use client'
// E45: caixa de correio visual (envelopes) + ajuda da IA para erros de integração e ideias de automação.
import { useState } from 'react'
import { Mail, MailOpen, Sparkles } from 'lucide-react'
import type { Carta } from '@/lib/gmail'
import { explicarErro, lerCorreio, sugerirAutomacoes } from './acoes-correio'

const quando = (iso: string) => iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''

export function CaixaDeCorreio() {
  const [cartas, setCartas] = useState<Carta[] | null>(null)
  const [nao, setNao] = useState(0), [msg, setMsg] = useState(''), [ocupado, setOcupado] = useState(false)
  const abrir = async () => {
    setOcupado(true); setMsg('')
    const r = await lerCorreio().catch(() => ({ erro: 'Sem conexão.', cartas: undefined, naoLidas: 0 }))
    setOcupado(false)
    if (r.cartas) { setCartas(r.cartas); setNao(r.naoLidas ?? 0) } else setMsg(r.erro ?? '')
  }
  return (
    <>
      <div className="acoes"><button className="botao secundario" onClick={abrir} disabled={ocupado}><Mail size={18} />{ocupado ? 'Abrindo…' : cartas ? 'Atualizar a caixa' : 'Abrir a caixa de correio'}</button></div>
      {msg && <p className="mensagem erro">{msg}</p>}
      {cartas && <div className="correio">
        <p className="mensagem">{nao} não lida{nao === 1 ? '' : 's'} na caixa principal. Os e-mails são lidos na hora e não ficam guardados no Nucleus.</p>
        {cartas.map(c => (
          <a key={c.id} className={`envelope${c.lida ? '' : ' nova'}`} href={`https://mail.google.com/mail/u/0/#inbox/${c.id}`} target="_blank" rel="noreferrer">
            {c.lida ? <MailOpen size={18} /> : <Mail size={18} />}<span><b>{c.de}</b><small>{c.assunto}</small></span><em>{quando(c.quando)}</em>
          </a>))}
        {!cartas.length && <p className="mensagem">Caixa vazia.</p>}
      </div>}
    </>
  )
}

/** IA47: ao lado de um erro de integração. */
export function ExplicarErro({ servico, erro }: { servico: string; erro: string }) {
  const [t, setT] = useState(''), [ocupado, setOcupado] = useState(false)
  return <>
    <button className="botao secundario" disabled={ocupado} onClick={async () => { setOcupado(true); const r = await explicarErro(servico, erro).catch(() => ({ erro: 'Sem conexão.', texto: undefined })); setOcupado(false); setT(r.texto ?? r.erro ?? '') }}>
      <Sparkles size={16} />{ocupado ? 'Pensando…' : 'Explicar este erro'}</button>
    {t && <p className="mensagem">{t}</p>}
  </>
}

/** IA48 */
export function AutomacoesIA() {
  const [itens, setItens] = useState<{ titulo: string; como: string }[]>([]), [msg, setMsg] = useState(''), [ocupado, setOcupado] = useState(false)
  return <>
    <div className="acoes"><button className="botao secundario" disabled={ocupado} onClick={async () => { setOcupado(true); setMsg(''); const r = await sugerirAutomacoes().catch(() => ({ erro: 'Sem conexão.', itens: undefined })); setOcupado(false); if (r.itens) setItens(r.itens); else setMsg(r.erro ?? '') }}>
      <Sparkles size={16} />{ocupado ? 'Pensando…' : 'Sugerir automações'}</button></div>
    <p className="mensagem">A IA recebe só quantas coisas você tem em cada área, nunca o conteúdo.</p>
    {msg && <p className="mensagem erro">{msg}</p>}
    {itens.map(i => <p key={i.titulo} className="mensagem"><b>{i.titulo}</b> — {i.como}</p>)}
  </>
}
