// Estúdio · áudio das fitas: contas puras (pedaços do envio, cabeçalho Range, picos da onda, nomes).
// Sem dependência do navegador nem do servidor, para rodar em `node lib/estudio-audio.check.ts`.

/** Pedaço do envio ao Drive: múltiplo de 256 KiB (exigência do envio "resumable") e abaixo do limite de 4,5 MB da Vercel. */
export const PEDACO = 12 * 256 * 1024 // 3 MiB
/** Maior trecho que a rota de áudio devolve de uma vez (o player pede o resto sozinho). */
export const MAX_TRECHO = 3 * 1024 * 1024
export const MAX_SEGUNDOS = 15 * 60
export const MAX_BYTES = 200 * 1024 * 1024
export const N_PICOS = 400

export type Trecho = { ini: number; fim: number } // fim incluso, como no HTTP

/**
 * Lê o cabeçalho Range do player. Devolve o trecho (limitado a `max` bytes), null sem cabeçalho
 * ou 'invalido' (responder 416). Aceita "bytes=a-b", "bytes=a-" e "bytes=-n" (os últimos n).
 */
export function lerRange(h: string | null | undefined, total: number, max = MAX_TRECHO): Trecho | null | 'invalido' {
  if (!h) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(h.trim())
  if (!m || (!m[1] && !m[2]) || total <= 0) return 'invalido'
  let ini: number, fim: number
  if (!m[1]) { const n = Number(m[2]); if (!n) return 'invalido'; ini = Math.max(0, total - n); fim = total - 1 }
  else { ini = Number(m[1]); fim = m[2] ? Math.min(Number(m[2]), total - 1) : total - 1 }
  if (ini >= total || fim < ini) return 'invalido'
  return { ini, fim: Math.min(fim, ini + max - 1) }
}
export const conteudoRange = (t: Trecho, total: number) => `bytes ${t.ini}-${t.fim}/${total}`

/** Próximo pedaço a enviar a partir de `ini` (fim incluso). */
export function proximoPedaco(ini: number, total: number, tam = PEDACO): Trecho {
  return { ini, fim: Math.min(total, ini + tam) - 1 }
}
/** Cabeçalho Content-Range de um pedaço do envio "resumable"; `*` pergunta quanto o Drive já recebeu. */
export const rangeDoEnvio = (t: Trecho | null, total: number) => t ? `bytes ${t.ini}-${t.fim}/${total}` : `bytes */${total}`
/** Resposta 308 do Drive: "Range: bytes=0-N" quer dizer que N+1 bytes já chegaram (sem cabeçalho: nada chegou). */
export function recebido(range: string | null | undefined) {
  const m = /bytes=0-(\d+)/.exec(range ?? '')
  return m ? Number(m[1]) + 1 : 0
}

/** Picos da onda: o maior valor absoluto de cada janela, de 0 a 100, normalizado pelo maior da fita. */
export function picos(dados: ArrayLike<number>, n = N_PICOS): number[] {
  const len = dados.length
  if (!len) return []
  const k = Math.min(n, len), janela = len / k, brutos: number[] = []
  let maior = 0
  for (let i = 0; i < k; i++) {
    let p = 0
    const de = Math.floor(i * janela), ate = Math.max(de + 1, Math.floor((i + 1) * janela))
    for (let j = de; j < ate; j++) { const v = Math.abs(dados[j]); if (v > p) p = v }
    brutos.push(p); if (p > maior) maior = p
  }
  return brutos.map(p => maior ? Math.round(p / maior * 100) : 0)
}

const EXT: [RegExp, string][] = [[/mp4|m4a|aac/, 'm4a'], [/webm/, 'webm'], [/ogg|opus/, 'ogg'], [/mpeg|mp3/, 'mp3'], [/wav/, 'wav']]
export const extensao = (mime: string) => EXT.find(([r]) => r.test(mime))?.[1] ?? 'audio'
/** Tipo que o Drive e o player entendem (o Safari grava "audio/mp4"; tiramos o ";codecs=..."). */
export const mimeLimpo = (mime: string) => (mime.split(';')[0].trim().toLowerCase() || 'audio/mp4').slice(0, 80)

/** O primeiro formato que o aparelho grava: AAC (iPhone e Chrome novo) antes de Opus em WebM. */
export function escolherFormato(suporta: (t: string) => boolean) {
  return ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => { try { return suporta(t) } catch { return false } }) ?? ''
}

/** "3:07" ou "1:02:03". */
export function duracaoTexto(s: number | null | undefined) {
  if (s == null || !isFinite(s)) return ''
  const t = Math.max(0, Math.round(s)), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), ss = String(t % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** Título que a fita ganha ao nascer: "Ideia 18/12 21:40" (hora de São Paulo). */
export function tituloPadrao(d: Date) {
  const p = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d)
  const v = (t: string) => p.find(x => x.type === t)?.value ?? ''
  return `Ideia ${v('day')}/${v('month')} ${v('hour')}:${v('minute')}`
}

/** Nome do arquivo no Drive: legível, sem caracteres que atrapalham, com o começo do id para não repetir. */
export function nomeNoDrive(id: string, titulo: string, mime: string) {
  const base = titulo.replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Ideia'
  return `${base} · ${id.slice(0, 8)}.${extensao(mime)}`
}

// ---------- importar arquivos (S7) ----------
const MIME_EXT: Record<string, string> = { opus: 'audio/ogg', ogg: 'audio/ogg', oga: 'audio/ogg', m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', wav: 'audio/wav', webm: 'audio/webm', caf: 'audio/x-caf' }
const extDe = (nome: string) => /\.([a-z0-9]{2,5})$/i.exec(nome)?.[1].toLowerCase() ?? ''
/** O tipo do arquivo: o que o navegador disse, ou pela extensão (o iPhone costuma mandar .opus sem tipo). */
export function mimeDoArquivo(nome: string, tipo: string) {
  const t = tipo.split(';')[0].trim().toLowerCase()
  if (t.startsWith('audio/') && t !== 'audio/x-opus+ogg') return mimeLimpo(t)
  return MIME_EXT[extDe(nome)] ?? (t.startsWith('video/') ? t.replace('video/', 'audio/') : 'audio/mp4')
}
/** Áudio do WhatsApp: .opus, ou os nomes que ele dá (PTT-2026..., AUD-2026..., "WhatsApp Audio ..."). */
export const origemDoArquivo = (nome: string): 'whats' | 'importada' =>
  extDe(nome) === 'opus' || /^(PTT|AUD)-\d{8}|whats\s?app/i.test(nome) ? 'whats' : 'importada'
/** Título a partir do nome do arquivo, sem a extensão nem sublinhados. O nome que o WhatsApp dá vira "WhatsApp · dd/mm hh:mm". */
export function tituloDoArquivo(nome: string, quando: Date = new Date()) {
  if (/^(PTT|AUD)-\d{8}/i.test(nome)) return `WhatsApp · ${tituloPadrao(quando).replace(/^Ideia /, '')}`
  const t = nome.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim()
  return (t || 'Áudio importado').slice(0, 120)
}
