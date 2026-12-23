// OAuth do Google por fetch puro. Um só refresh token em integracoes cobre Drive e Agenda
// (include_granted_scopes: cada nova autorização soma escopos às anteriores).
const TOKEN = 'https://oauth2.googleapis.com/token'
export const ESCOPO_DRIVE = 'https://www.googleapis.com/auth/drive.file'
export const ESCOPO_DRIVE_LER = 'https://www.googleapis.com/auth/drive.readonly' // Currículo: ler a pasta de certificados que você mesmo encheu
export const ESCOPO_GMAIL = 'https://www.googleapis.com/auth/gmail.readonly' // ler a caixa de entrada
export const ESCOPO_GMAIL_MARCAR = 'https://www.googleapis.com/auth/gmail.modify' // só para marcar como lido (a Agenda)
export const ESCOPOS_AGENDA = ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/calendar.calendarlist.readonly']

const credenciais = () => ({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET! })

export function urlAutorizacao(redirectUri: string, state: string, escopos: string[]) {
  const q = new URLSearchParams({
    client_id: credenciais().client_id, redirect_uri: redirectUri, response_type: 'code', scope: escopos.join(' '),
    access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state,
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`
}

async function postToken(corpo: Record<string, string>) {
  const r = await fetch(TOKEN, { method: 'POST', body: new URLSearchParams({ ...credenciais(), ...corpo }) })
  const j = await r.json()
  if (!r.ok) throw new Error(`Google recusou o token: ${j.error ?? r.status}`)
  return j as { access_token: string; refresh_token?: string; scope?: string }
}

export async function trocarCodigo(code: string, redirectUri: string) {
  const j = await postToken({ code, redirect_uri: redirectUri, grant_type: 'authorization_code' })
  if (!j.refresh_token) throw new Error('O Google não devolveu o acesso permanente; conecte de novo.')
  return { refreshToken: j.refresh_token, escopos: j.scope ?? '' }
}

export async function tokenDeAcesso(refreshToken: string) {
  return (await postToken({ refresh_token: refreshToken, grant_type: 'refresh_token' })).access_token
}
