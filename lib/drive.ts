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

/** Subpasta de fotos dentro da pasta de backups (acha a que o app já criou ou cria). */
async function pastaFotos(acesso: string, pai: string, nome: string) {
  const q = encodeURIComponent(`name='${nome}' and '${pai}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`)
  const r = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)`, { headers: { Authorization: `Bearer ${acesso}` } })
  if (!r.ok) throw new Error(`Drive: não listou (${r.status})`)
  const achada = (await r.json()).files?.[0]?.id as string | undefined
  if (achada) return achada
  const c = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST', headers: { Authorization: `Bearer ${acesso}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome, mimeType: 'application/vnd.google-apps.folder', parents: [pai] }),
  })
  if (!c.ok) throw new Error(`Drive: não criou a pasta das fotos (${c.status})`)
  return (await c.json()).id as string
}

/** Copia fotos (binário) para Nucleus backups/<subpasta>. Devolve os nomes enviados. */
export async function enviarFotos(refreshToken: string, pastaBackup: string, subpasta: 'guarda-roupa' | 'diario' | 'mundo', fotos: { nome: string; tipo: string; dados: Blob }[]) {
  const acesso = await tokenDeAcesso(refreshToken)
  const pasta = await pastaFotos(acesso, pastaBackup, subpasta)
  const enviadas: string[] = []
  for (const f of fotos) {
    const limite = 'nucleus' + crypto.randomUUID()
    const cabeca = `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: f.nome, parents: [pasta] })}\r\n`
      + `--${limite}\r\nContent-Type: ${f.tipo}\r\n\r\n`
    const corpo = new Blob([cabeca, f.dados, `\r\n--${limite}--`])
    const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
      method: 'POST', headers: { Authorization: `Bearer ${acesso}`, 'Content-Type': `multipart/related; boundary=${limite}` }, body: corpo,
    })
    if (!r.ok) throw new Error(`Drive: foto não enviada (${r.status})`)
    enviadas.push(f.nome)
  }
  return enviadas
}
