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
export async function enviarFotos(refreshToken: string, pastaBackup: string, subpasta: 'guarda-roupa' | 'diario' | 'mundo' | 'mural', fotos: { nome: string; tipo: string; dados: Blob }[]) {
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

// ---------- Estúdio: áudio das fitas na pasta "Nucleus Estúdio" ----------
const ARQ = 'https://www.googleapis.com/drive/v3/files'
const acessos = new Map<string, { token: string; ate: number }>()

/** Token de acesso do usuário (guardado ~50 min na memória da função: o player pede vários trechos seguidos). */
export async function acessoDoUsuario(userId: string, refreshToken: string) {
  const c = acessos.get(userId)
  if (c && c.ate > Date.now()) return c.token
  const token = await tokenDeAcesso(refreshToken)
  acessos.set(userId, { token, ate: Date.now() + 50 * 60_000 })
  return token
}

/** A pasta do Estúdio: confere a guardada (pode ter ido para a lixeira) ou cria outra. */
export async function pastaEstudio(acesso: string, guardada: string | null) {
  if (guardada) {
    const r = await fetch(`${ARQ}/${encodeURIComponent(guardada)}?fields=id,trashed`, { headers: { Authorization: `Bearer ${acesso}` } })
    if (r.ok && !(await r.json()).trashed) return guardada
  }
  const c = await fetch(`${ARQ}?fields=id`, {
    method: 'POST', headers: { Authorization: `Bearer ${acesso}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Nucleus Estúdio', mimeType: 'application/vnd.google-apps.folder' }),
  })
  if (!c.ok) throw new Error(`Drive: não criou a pasta do Estúdio (${c.status})`)
  return (await c.json()).id as string
}

/**
 * Abre o envio "resumable" e devolve o endereço da sessão. Com `origem` (o endereço do app), o Google
 * libera o aparelho para mandar os pedaços direto (CORS); sem ela, só a nossa rota consegue.
 */
export async function abrirEnvio(acesso: string, d: { pasta: string; nome: string; mime: string; tamanho: number; fita: string; origem?: string }) {
  const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${acesso}`, 'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': d.mime, 'X-Upload-Content-Length': String(d.tamanho), ...(d.origem && { Origin: d.origem }),
    },
    body: JSON.stringify({ name: d.nome, parents: [d.pasta], mimeType: d.mime, appProperties: { nucleusFita: d.fita } }),
  })
  const sessao = r.headers.get('location')
  if (!r.ok || !sessao) throw new Error(`Drive: não abriu o envio (${r.status})`)
  return sessao
}

/** Arquivo pequeno de uma vez (o Atalho do iPhone manda até ~4 MB): multipart com a mesma marca da fita. Devolve o id no Drive. */
export async function subirFitaInteira(acesso: string, d: { pasta: string; nome: string; mime: string; fita: string; dados: ArrayBuffer }) {
  const limite = 'nucleus' + crypto.randomUUID()
  const meta = JSON.stringify({ name: d.nome, parents: [d.pasta], mimeType: d.mime, appProperties: { nucleusFita: d.fita } })
  const corpo = new Blob([`--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${limite}\r\nContent-Type: ${d.mime}\r\n\r\n`, d.dados, `\r\n--${limite}--`])
  const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
    method: 'POST', headers: { Authorization: `Bearer ${acesso}`, 'Content-Type': `multipart/related; boundary=${limite}` }, body: corpo,
  })
  if (!r.ok) throw new Error(`Drive: não guardou o áudio (${r.status})`)
  return (await r.json()).id as string
}

/** Um pedaço do envio pela nossa rota (plano B). Devolve o estado e quantos bytes o Drive já tem. */
export async function pedacoAoDrive(sessao: string, ini: number, fim: number, total: number, corpo: ArrayBuffer) {
  const r = await fetch(sessao, { method: 'PUT', headers: { 'Content-Range': `bytes ${ini}-${fim}/${total}` }, body: corpo, redirect: 'manual' })
  return respostaDoEnvio(r)
}
/** Pergunta à sessão quanto já chegou. */
export async function perguntarEnvio(sessao: string, total: number) {
  const r = await fetch(sessao, { method: 'PUT', headers: { 'Content-Range': `bytes */${total}` }, redirect: 'manual' })
  return respostaDoEnvio(r)
}
function respostaDoEnvio(r: Response) {
  if (r.status === 200 || r.status === 201) return { estado: 'pronto' as const, recebido: -1 }
  if (r.status === 308) { const m = /bytes=0-(\d+)/.exec(r.headers.get('range') ?? ''); return { estado: 'continua' as const, recebido: m ? Number(m[1]) + 1 : 0 } }
  if (r.status === 404 || r.status === 410) return { estado: 'vencida' as const, recebido: 0 }
  throw new Error(`Drive: pedaço recusado (${r.status})`)
}

/** Acha o arquivo de uma fita pela marca que o envio deixou nele. */
export async function acharFita(acesso: string, fita: string) {
  const q = encodeURIComponent(`appProperties has { key='nucleusFita' and value='${fita.replace(/[^0-9a-f-]/gi, '')}' } and trashed=false`)
  const r = await fetch(`${ARQ}?q=${q}&fields=files(id,size)&pageSize=5`, { headers: { Authorization: `Bearer ${acesso}` } })
  if (!r.ok) throw new Error(`Drive: não procurou a fita (${r.status})`)
  const f = (await r.json()).files?.[0] as { id: string; size?: string } | undefined
  return f ? { id: f.id, tamanho: Number(f.size ?? 0) } : null
}

/** Um trecho do áudio (Range). Devolve a resposta do Drive para repassar ao player. */
export function trechoDoDrive(acesso: string, id: string, ini: number, fim: number) {
  return fetch(`${ARQ}/${encodeURIComponent(id)}?alt=media`, { headers: { Authorization: `Bearer ${acesso}`, Range: `bytes=${ini}-${fim}` } })
}

/** Manda para a lixeira do Drive (some de vez em 30 dias; dá para recuperar até lá). */
export async function lixeiraDoDrive(acesso: string, id: string) {
  const r = await fetch(`${ARQ}/${encodeURIComponent(id)}`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${acesso}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }),
  })
  if (!r.ok && r.status !== 404) throw new Error(`Drive: não apagou (${r.status})`)
}

/** Renomeia o arquivo (quando a fita muda de título). */
export async function renomearNoDrive(acesso: string, id: string, nome: string) {
  await fetch(`${ARQ}/${encodeURIComponent(id)}`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${acesso}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nome }),
  }).catch(() => null)
}
