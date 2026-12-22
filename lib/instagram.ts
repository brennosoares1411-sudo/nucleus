// Endereço do vídeo de um post público do Instagram, a partir da página de incorporar (embed). Puro (testa em node).

/** "/reel/ABC/", "/fulana/p/ABC/" → "ABC". */
export const codigoDoPost = (caminho: string) => caminho.match(/\/(?:p|reels?|tv)\/([\w-]+)/)?.[1] ?? null

/** O embed traz o vídeo num JSON escapado ("video_url\":\"https:\\\/\\\/…"). Só aceita os servidores de mídia do Instagram. */
export function videoDoEmbed(html: string): string | null {
  const bruto = html.match(/video_url\\*":\s*\\*"(https:[^"]+?)\\*"/)?.[1]
  if (!bruto) return null
  try {
    const u = new URL(bruto.replace(/\\+u0026/g, '&').replace(/\\/g, '').replace(/&amp;/g, '&'))
    return u.protocol === 'https:' && /\.(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname) ? u.href : null
  } catch { return null }
}
