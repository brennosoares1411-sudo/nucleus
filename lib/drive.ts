// Google Drive por fetch puro (escopo drive.file: o app só vê os arquivos que ele mesmo criou).
const TOKEN = 'https://oauth2.googleapis.com/token'
export const ESCOPO_DRIVE = 'https://www.googleapis.com/auth/drive.file'

const credenciais = () => ({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET! })

export function urlAutorizacao(redirectUri: string, state: string) {
  const q = new URLSearchParams({
    client_id: credenciais().client_id, redirect_uri: redirectUri, response_type: 'code', scope: ESCOPO_DRIVE,
    access_type: 'offline', prompt: 'consent', state,
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`
}

async function postToken(corpo: Record<string, string>) {
  const r = await fetch(TOKEN, { method: 'POST', body: new URLSearchParams({ ...credenciais(), ...corpo }) })
  const j = await r.json()
  if (!r.ok) throw new Error(`Google recusou o token: ${j.error ?? r.status}`)
  return j as { access_token: string; refresh_token?: string }
}

export async function trocarCodigo(code: string, redirectUri: string) {
  const j = await postToken({ code, redirect_uri: redirectUri, grant_type: 'authorization_code' })
  if (!j.refresh_token) throw new Error('O Google não devolveu o acesso permanente; conecte de novo.')
  return j.refresh_token
}

async function criarPasta(acesso: string) {
  const r = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST', headers: { Authorization: `Bearer ${acesso}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Nucleus backups', mimeType: 'application/vnd.google-apps.folder' }),
  })
  if (!r.ok) throw new Error(`Drive: não criou a pasta (${r.status})`)
  return (await r.json()).id as string
}

async function enviarArquivo(acesso: string, pasta: string, nome: string, conteudo: string) {
  const limite = 'nucleus' + crypto.randomUUID()
  const corpo = `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: nome, parents: [pasta] })}\r\n`
    + `--${limite}\r\nContent-Type: application/json\r\n\r\n${conteudo}\r\n--${limite}--`
  return fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
    method: 'POST', headers: { Authorization: `Bearer ${acesso}`, 'Content-Type': `multipart/related; boundary=${limite}` }, body: corpo,
  })
}

/** Envia o arquivo e devolve o id da pasta usada (recria a pasta se ela foi apagada). */
export async function enviarBackup(refreshToken: string, pasta: string | null, nome: string, conteudo: string) {
  const { access_token } = await postToken({ refresh_token: refreshToken, grant_type: 'refresh_token' })
  let destino = pasta ?? await criarPasta(access_token)
  let r = await enviarArquivo(access_token, destino, nome, conteudo)
  if (r.status === 404 && pasta) {
    destino = await criarPasta(access_token)
    r = await enviarArquivo(access_token, destino, nome, conteudo)
  }
  if (!r.ok) throw new Error(`Drive: envio falhou (${r.status})`)
  return destino
}
