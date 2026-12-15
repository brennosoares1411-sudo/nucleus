// Leitura da caixa de entrada do Gmail (só leitura; nada é guardado no Nucleus).
import { supabaseAdmin } from '@/lib/supabase/server'
import { tokenDeAcesso } from '@/lib/google'

export type Carta = { id: string; de: string; assunto: string; quando: string; lida: boolean }

export async function caixaDeEntrada(userId: string, quantas = 8): Promise<{ naoLidas: number; cartas: Carta[] }> {
  const { data } = await supabaseAdmin().from('integracoes').select('google_refresh_token, google_escopos').eq('user_id', userId).maybeSingle()
  if (!data?.google_refresh_token || !data.google_escopos?.includes('gmail.readonly')) throw new Error('Gmail não conectado.')
  const token = await tokenDeAcesso(data.google_refresh_token)
  const h = { Authorization: `Bearer ${token}` }
  const [lista, perfil] = await Promise.all([
    fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${quantas}&q=${encodeURIComponent('in:inbox category:primary')}`, { headers: h }).then(r => r.json()),
    fetch('https://gmail.googleapis.com/gmail/v1/users/me/labels/UNREAD', { headers: h }).then(r => r.json()),
  ])
  if (lista.error) throw new Error(lista.error.message ?? 'O Gmail recusou.')
  const cartas = await Promise.all(((lista.messages ?? []) as { id: string }[]).map(async m => {
    const j = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`, { headers: h }).then(r => r.json())
    const cab = (n: string) => (j.payload?.headers as { name: string; value: string }[] | undefined)?.find(x => x.name === n)?.value ?? ''
    const de = cab('From').replace(/<.*>/, '').replace(/"/g, '').trim() || cab('From')
    return { id: m.id, de: de.slice(0, 60), assunto: (cab('Subject') || '(sem assunto)').slice(0, 120), quando: j.internalDate ? new Date(Number(j.internalDate)).toISOString() : '', lida: !(j.labelIds as string[] | undefined)?.includes('UNREAD') }
  }))
  return { naoLidas: Number(perfil.messagesUnread ?? 0), cartas }
}
