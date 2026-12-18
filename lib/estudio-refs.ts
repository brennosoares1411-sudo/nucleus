// Estúdio · S9: referências do Spotify e do YouTube, com o ponto (tempo) de onde ouvir.

export type LinkRef = { fonte: 'spotify' | 'youtube'; externo: string; tempo: number }

/** "1:23", "01:02:03", "83", "1m23s", "83s" → segundos. Fora disso, null. */
export function lerTempo(t: string | null | undefined): number | null {
  const s = (t ?? '').trim().toLowerCase()
  if (!s) return null
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s)
  const hms = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(s)
  if (hms && (hms[1] || hms[2] || hms[3])) return Number(hms[1] ?? 0) * 3600 + Number(hms[2] ?? 0) * 60 + Number(hms[3] ?? 0)
  const p = s.split(':')
  if (p.length >= 2 && p.length <= 3 && p.every(x => /^\d{1,2}$/.test(x) || /^\d+$/.test(p[0]))) return p.reduce((acc, x) => acc * 60 + Number(x), 0)
  return null
}

/** Segundos → "1:23" (ou "1:02:03"). */
export function formatarTempo(s: number) {
  const n = Math.max(0, Math.floor(s || 0)), h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60), seg = String(n % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${seg}` : `${m}:${seg}`
}

/** Link (ou URI) do Spotify ou do YouTube → fonte, id e tempo (t=, start=, #1:23). */
export function lerLinkRef(bruto: string): LinkRef | null {
  const txt = (bruto ?? '').trim()
  const uri = /^spotify:track:([A-Za-z0-9]{22})$/.exec(txt)
  if (uri) return { fonte: 'spotify', externo: uri[1], tempo: 0 }
  let u: URL
  try { u = new URL(/^https?:\/\//i.test(txt) ? txt : `https://${txt}`) } catch { return null }
  const host = u.hostname.replace(/^(www|m|music)\./, '')
  const tempoQ = lerTempo(u.searchParams.get('t') ?? u.searchParams.get('start') ?? u.hash.replace(/^#(t=)?/, '')) ?? 0
  if (host === 'open.spotify.com') {
    const m = /\/track\/([A-Za-z0-9]{22})/.exec(u.pathname)
    return m ? { fonte: 'spotify', externo: m[1], tempo: tempoQ } : null
  }
  let yt: string | null = null
  if (host === 'youtu.be') yt = u.pathname.slice(1).split('/')[0]
  else if (host === 'youtube.com') yt = u.searchParams.get('v') ?? /^\/(shorts|live|embed)\/([^/]+)/.exec(u.pathname)?.[2] ?? null
  return yt && /^[A-Za-z0-9_-]{6,20}$/.test(yt) ? { fonte: 'youtube', externo: yt, tempo: tempoQ } : null
}

/** Endereço para abrir no ponto: no YouTube com &t=, no Spotify o app abre a faixa (o ponto vai pelo player do Nucleus no PC). */
export function linkNoPonto(r: { fonte: 'spotify' | 'youtube'; externo: string; tempo: number }) {
  return r.fonte === 'youtube'
    ? `https://www.youtube.com/watch?v=${r.externo}${r.tempo ? `&t=${Math.floor(r.tempo)}s` : ''}`
    : `https://open.spotify.com/track/${r.externo}`
}

export const ETIQUETAS = ['baixo', 'bateria', 'voz', 'mix', 'harmonia', 'melodia', 'letra', 'arranjo', 'clima'] as const
