// Google Drive por fetch puro (escopo drive.file: o app só vê os arquivos que ele mesmo criou).
import { tokenDeAcesso } from '@/lib/google'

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
  const access_token = await tokenDeAcesso(refreshToken)
  let destino = pasta ?? await criarPasta(access_token)
  let r = await enviarArquivo(access_token, destino, nome, conteudo)
  if (r.status === 404 && pasta) {
    destino = await criarPasta(access_token)
    r = await enviarArquivo(access_token, destino, nome, conteudo)
  }
  if (!r.ok) throw new Error(`Drive: envio falhou (${r.status})`)
  return destino
}
