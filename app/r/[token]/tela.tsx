'use client'
import { useCallback, useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, Share } from 'lucide-react'
import type { Comentario, Rec } from '@/lib/trocas'
import { Conversa, MandarMusica, type AcoesTroca } from '../../(app)/musica/trocas'
import { apagarComentarioPessoa, apagarDaPessoa, comentarPessoa, enviarDaPessoa, inscreverPessoa, lerComentariosPessoa, ouviuPessoa, previaDoLink, reagirPessoa } from '../acoes'

/**
 * O app instalado no iPhone fica com a página aberta por dias; depois de uma publicação nova, as ações antigas
 * não existem mais no servidor ("Failed to find Server Action") e a chamada estoura. Aí recarrega a página.
 */
async function seguro<T extends { erro?: string }>(f: () => Promise<T>): Promise<T> {
  try { return await f() } catch {
    setTimeout(() => location.reload(), 1200)
    return { erro: 'O app foi atualizado. Recarregando…' } as T
  }
}

const chave = () => Uint8Array.from(atob(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))

export function TelaPessoa({ token, nome, dono, recs, comentarios }: { token: string; nome: string; dono: string; recs: Rec[]; comentarios: Comentario[] }) {
  const router = useRouter()
  const [aviso, setAviso] = useState('')
  const avisar = useCallback((t: string) => setAviso(t), [])
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 2600); return () => clearTimeout(t) }, [aviso])
  // Volta para a tela (abriu pela notificação ou trocou de app): busca o que chegou.
  useEffect(() => {
    navigator.serviceWorker?.register('/sw.js').catch(() => null)
    const f = () => { if (document.visibilityState === 'visible') router.refresh() }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [router])

  const acoes: AcoesTroca = {
    enviar: (l, m) => seguro(() => enviarDaPessoa(token, l, m)), reagir: (id, r) => seguro(() => reagirPessoa(token, id, r)),
    ouvir: id => seguro(() => ouviuPessoa(token, id)), apagar: id => seguro(() => apagarDaPessoa(token, id)), previa: l => seguro(() => previaDoLink(l)),
    comentar: (id, t) => seguro(() => comentarPessoa(token, id, t)), lerComentarios: id => seguro(() => lerComentariosPessoa(token, id)),
    apagarComentario: id => seguro(() => apagarComentarioPessoa(token, id)),
  }
  const novas = recs.filter(r => r.de_mim && !r.ouvida_em).length
  const papos = comentarios.filter(c => c.de_mim && !c.lido_em).length
  const resumo = [novas && `${novas} ${novas === 1 ? 'música nova' : 'músicas novas'}`, papos && `${papos} ${papos === 1 ? 'comentário novo' : 'comentários novos'}`].filter(Boolean).join(' e ')
  return (
    <main className="tr-pagina" style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
      <header className="tr-cab">
        <h1 className="titulo">Trocas<br />de música</h1>
        <p>{nome} ⇄ {dono}{resumo ? ` · ${resumo} para você` : ''}</p>
      </header>
      <Sino token={token} avisar={avisar} />
      <MandarMusica para={dono} acoes={acoes} avisar={avisar} />
      <Conversa eu="pessoa" nomeOutro={dono} recs={recs} comentarios={comentarios} acoes={acoes} avisar={avisar} />
      <div className={`tr-aviso${aviso ? ' on' : ''}`} role="status">{aviso}</div>
    </main>
  )
}

/** Notificações: no iPhone só funcionam com a página instalada na tela de início. */
function Sino({ token, avisar }: { token: string; avisar: (t: string) => void }) {
  const [estado, setEstado] = useState<'?' | 'instalar' | 'sem' | 'negado' | 'desligado' | 'ligado'>('?')
  const [ocupado, iniciar] = useTransition()
  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad/i.test(navigator.userAgent), instalado = matchMedia('(display-mode: standalone)').matches
      if (ios && !instalado) return setEstado('instalar')
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return setEstado('sem')
      if (Notification.permission === 'denied') return setEstado('negado')
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (!sub || Notification.permission !== 'granted') return setEstado('desligado')
      // Já inscrito no aparelho: manda de novo ao servidor (upsert). Conserta inscrição que não chegou a ser guardada
      // (página desatualizada) ou que o servidor apagou; se falhar, mostra o botão de novo.
      const r = await seguro(() => inscreverPessoa(token, sub.toJSON()))
      setEstado(r.erro ? 'desligado' : 'ligado')
    })()
  }, [token])
  const ligar = () => iniciar(async () => {
    if (await Notification.requestPermission() !== 'granted') return setEstado('negado')
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave() })
    const r = await seguro(() => inscreverPessoa(token, sub.toJSON()))
    if (r.erro) return avisar(r.erro)
    setEstado('ligado'); avisar('Pronto: os avisos estão ligados')
  })
  if (estado === '?' || estado === 'ligado' || estado === 'sem') return null
  if (estado === 'instalar') return <div className="tr-sino"><Share size={18} /><span>Para receber aviso quando chegar música: toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>. Abra por lá.</span></div>
  if (estado === 'negado') return <div className="tr-sino"><Bell size={18} /><span>As notificações estão bloqueadas. Libere em Ajustes › Notificações › Trocas.</span></div>
  return <div className="tr-sino"><Bell size={18} /><span>Quer saber na hora quando chegar música?</span><button onClick={ligar} disabled={ocupado}>Ativar avisos</button></div>
}
