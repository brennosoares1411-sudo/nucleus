'use client'
// Ativar notificações neste aparelho. No iPhone só funciona com o Nucleus instalado na tela de início.
import { useEffect, useState, useTransition } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { apagarInscricao, avisoDeTeste, salvarInscricao } from './acoes-push'
import { useItens } from './itens'

const chave = () => Uint8Array.from(atob(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))

export function Notificacoes() {
  const { avisar } = useItens()
  const [estado, setEstado] = useState<'carregando' | 'sem-suporte' | 'instalar' | 'negado' | 'desligado' | 'ligado'>('carregando')
  const [ocupado, iniciar] = useTransition()

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad/i.test(navigator.userAgent)
      const instalado = matchMedia('(display-mode: standalone)').matches
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return setEstado(ios && !instalado ? 'instalar' : 'sem-suporte')
      if (Notification.permission === 'denied') return setEstado('negado')
      const reg = await navigator.serviceWorker.ready
      setEstado(await reg.pushManager.getSubscription() ? 'ligado' : 'desligado')
    })()
  }, [])

  const ligar = () => iniciar(async () => {
    if (await Notification.requestPermission() !== 'granted') { setEstado('negado'); return }
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave() })
    const r = await salvarInscricao(sub.toJSON(), /iphone/i.test(navigator.userAgent) ? 'iPhone' : 'Computador')
    if (r.erro) return avisar(r.erro)
    setEstado('ligado'); avisar('Notificações ligadas neste aparelho')
  })
  const desligar = () => iniciar(async () => {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
    if (sub) { await apagarInscricao(sub.endpoint); await sub.unsubscribe() }
    setEstado('desligado')
  })
  const testar = () => iniciar(async () => { const r = await avisoDeTeste(); avisar(r.erro ?? 'Teste enviado') })

  if (estado === 'carregando') return null
  if (estado === 'instalar') return <p className="dica">No iPhone, as notificações só funcionam com o Nucleus instalado: Compartilhar, &quot;Adicionar à Tela de Início&quot;, e abra por lá.</p>
  if (estado === 'sem-suporte') return <p className="dica">Este navegador não recebe notificações.</p>
  if (estado === 'negado') return <p className="dica">As notificações foram bloqueadas neste aparelho. Libere nos ajustes do navegador ou do iPhone.</p>
  return (
    <div className="acoes">
      {estado === 'ligado'
        ? <><button className="botao secundario" disabled={ocupado} onClick={testar}><Bell size={16} />Enviar teste</button>
            <button className="botao secundario" disabled={ocupado} onClick={desligar}><BellOff size={16} />Desligar neste aparelho</button></>
        : <button className="botao" disabled={ocupado} onClick={ligar}><Bell size={16} />Ligar notificações neste aparelho</button>}
    </div>
  )
}
