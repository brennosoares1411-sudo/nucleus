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

// ---------- Agenda: o correio de cada dia (Principal) e a carta inteira, sem guardar nada ----------

export type CartaDia = Carta & { fio: string; trecho: string }
export type CartaInteira = {
  id: string; fio: string; de: string; email: string; para: string; cc: string; assunto: string; quando: string; lida: boolean
  html: string; anexos: { nome: string; tamanho: number }[]
}

const SP = '-03:00'
const somarUmDia = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
const diaSP = (ms: number) => new Date(ms - 3 * 3600_000).toISOString().slice(0, 10)

async function acesso(userId: string) {
  const { data } = await supabaseAdmin().from('integracoes').select('google_refresh_token, google_escopos').eq('user_id', userId).maybeSingle()
  if (!data?.google_refresh_token || !data.google_escopos?.includes('gmail')) throw new Error('Gmail não conectado.')
  const token = await tokenDeAcesso(data.google_refresh_token)
  return { h: { Authorization: `Bearer ${token}` }, podeMarcar: data.google_escopos.includes('gmail.modify') }
}

const cabecalho = (j: { payload?: { headers?: { name: string; value: string }[] } }, n: string) =>
  j.payload?.headers?.find(x => x.name.toLowerCase() === n.toLowerCase())?.value ?? ''
/** GET no Gmail com nova tentativa quando ele pede calma (429/403 de limite/5xx). */
async function pedir(url: string, h: Record<string, string>) {
  for (let t = 0; ; t++) {
    const r = await fetch(url, { headers: h })
    const j = await r.json().catch(() => ({}))
    const limite = r.status === 429 || r.status >= 500 || (r.status === 403 && /rate|quota/i.test(JSON.stringify(j.error ?? '')))
    if (!limite || t >= 3) return j
    await new Promise(res => setTimeout(res, 400 * 2 ** t))
  }
}
const nomeDe = (from: string) => from.replace(/<.*>/, '').replace(/"/g, '').trim() || from

/** E-mails da caixa Principal recebidos de `de` a `ate` (dias de São Paulo), agrupados por dia, mais novos primeiro. */
export async function correioDoPeriodo(userId: string, de: string, ate: string): Promise<{ porDia: Record<string, CartaDia[]>; podeMarcar: boolean }> {
  const { h, podeMarcar } = await acesso(userId)
  const depois = Math.floor(Date.parse(`${de}T00:00:00${SP}`) / 1000), antes = Math.floor(Date.parse(`${somarUmDia(ate)}T00:00:00${SP}`) / 1000)
  const q = encodeURIComponent(`in:inbox category:primary after:${depois} before:${antes}`)
  const ids: string[] = []
  let pagina = ''
  for (let i = 0; i < 3 && ids.length < 250; i++) {
    const j = await pedir(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=100&q=${q}${pagina ? `&pageToken=${pagina}` : ''}`, h)
    if (j.error) throw new Error(j.error.message ?? 'O Gmail recusou.')
    ids.push(...((j.messages ?? []) as { id: string }[]).map(m => m.id))
    if (!j.nextPageToken) break
    pagina = j.nextPageToken
  }
  const cartas: CartaDia[] = []
  for (let i = 0; i < ids.length; i += 10) {
    cartas.push(...await Promise.all(ids.slice(i, i + 10).map(async id => {
      const j = await pedir(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`, h)
      return {
        id, fio: j.threadId ?? id, de: nomeDe(cabecalho(j, 'From')).slice(0, 60), assunto: (cabecalho(j, 'Subject') || '(sem assunto)').slice(0, 140),
        quando: j.internalDate ? new Date(Number(j.internalDate)).toISOString() : '', lida: !(j.labelIds as string[] | undefined)?.includes('UNREAD'),
        trecho: String(j.snippet ?? '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').slice(0, 160),
      }
    })))
  }
  if (ids.length && !cartas.some(c => c.quando)) throw new Error('O Gmail não entregou os e-mails. Tente de novo em instantes.')
  const porDia: Record<string, CartaDia[]> = {}
  for (const c of cartas.filter(c => c.quando).sort((a, b) => b.quando.localeCompare(a.quando))) (porDia[diaSP(Date.parse(c.quando))] ??= []).push(c)
  return { porDia, podeMarcar }
}

type Parte = { mimeType?: string; filename?: string; body?: { data?: string; size?: number; attachmentId?: string }; parts?: Parte[] }
const decodificar = (d: string) => Buffer.from(d.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** A carta inteira para ler no modal: corpo em HTML (ou texto virado HTML) e a lista de anexos. */
export async function cartaInteira(userId: string, id: string): Promise<CartaInteira> {
  if (!/^[0-9a-f]+$/i.test(id)) throw new Error('E-mail inválido.')
  const { h } = await acesso(userId)
  const j = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`, { headers: h }).then(r => r.json())
  if (j.error) throw new Error(j.error.message ?? 'O Gmail recusou.')
  let html = '', texto = ''
  const anexos: CartaInteira['anexos'] = []
  const andar = (p: Parte) => {
    if (p.filename) { anexos.push({ nome: p.filename, tamanho: p.body?.size ?? 0 }); return }
    if (p.mimeType === 'text/html' && p.body?.data && !html) html = decodificar(p.body.data)
    else if (p.mimeType === 'text/plain' && p.body?.data && !texto) texto = decodificar(p.body.data)
    for (const f of p.parts ?? []) andar(f)
  }
  andar(j.payload ?? {})
  const from = cabecalho(j, 'From')
  return {
    id, fio: j.threadId ?? id, de: nomeDe(from), email: from.match(/<(.+)>/)?.[1] ?? from, para: cabecalho(j, 'To'), cc: cabecalho(j, 'Cc'),
    assunto: cabecalho(j, 'Subject') || '(sem assunto)', quando: j.internalDate ? new Date(Number(j.internalDate)).toISOString() : '',
    lida: !(j.labelIds as string[] | undefined)?.includes('UNREAD'),
    html: html || `<pre style="white-space:pre-wrap;font:15px/1.5 system-ui,sans-serif;margin:0">${escapar(texto || String(j.snippet ?? ''))}</pre>`, anexos,
  }
}

/** Tira o "não lido" (precisa da permissão de modificar, pedida ao reconectar o Gmail). */
export async function marcarLida(userId: string, id: string) {
  if (!/^[0-9a-f]+$/i.test(id)) throw new Error('E-mail inválido.')
  const { h, podeMarcar } = await acesso(userId)
  if (!podeMarcar) throw new Error('Reconecte o Gmail para poder marcar como lido.')
  const r = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}/modify`, { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify({ removeLabelIds: ['UNREAD'] }) })
  if (!r.ok) throw new Error('O Gmail recusou.')
}
