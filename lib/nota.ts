// Nota fiscal (NFC-e) sem banco e sem tela: o endereço do QR code, a página da Fazenda e o texto colado viram itens (nome e quantidade).
// O valor unitário de cada item é lido (alimenta o histórico de preço por item); loja e CPF continuam ignorados. Sem imports com alias: o teste roda com `node lib/nota.check.ts`.

export type ItemNota = { bruto: string; quantidade: number; unidade: string; preco?: number; precoUn?: string }

/** O QR da NFC-e é um endereço da Fazenda (sempre .UF.gov.br). Qualquer outra coisa é recusada (o servidor só busca na Fazenda). */
export function urlDaNota(texto: string): string | null {
  const t = texto.trim()
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`)
    if (!/^https?:$/.test(u.protocol) || !/\.[a-z]{2}\.gov\.br$/i.test(u.hostname)) return null
    if (!u.search && !/qrcode|nfce/i.test(u.pathname)) return null
    return u.toString()
  } catch { return null }
}

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
export const semHtml = (s: string) => s.replace(/<[^>]*>/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTIDADES[n.toLowerCase()] ?? m).replace(/\s+/g, ' ').trim()

const numero = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'))
/** Unidade da nota → unidade do estoque. Peso em kg vira gramas (o estoque conta em g). */
function unidade(un: string, q: number): [number, string] {
  const u = un.trim().toLowerCase()
  if (u === 'kg') return [Math.round(q * 1000), 'g']
  if (u === 'g' || u === 'gr') return [q, 'g']
  if (u === 'l' || u === 'lt') return [Math.round(q * 1000), 'ml']
  if (u === 'ml') return [q, 'ml']
  if (/^(pc|pct|pac)$/.test(u)) return [q, 'pct']
  if (/^(cx)$/.test(u)) return [q, 'cx']
  return [q, 'un']
}

/** Junta itens repetidos (a nota lista cada leitura do caixa). */
function juntar(itens: ItemNota[]) {
  const m = new Map<string, ItemNota>()
  for (const i of itens) {
    if (!i.bruto || !(i.quantidade > 0)) continue
    const k = `${i.bruto.toLowerCase()}|${i.unidade}`
    const ja = m.get(k)
    if (ja) ja.quantidade = Math.round((ja.quantidade + i.quantidade) * 1000) / 1000
    else m.set(k, { ...i })
  }
  return [...m.values()]
}

/** Página de consulta da NFC-e (layout nacional: tabela tabResult com txtTit, Rqtd e RUN). */
export function lerHtmlNota(html: string): ItemNota[] {
  const linhas = html.split(/<tr\b/i).slice(1)
  const itens: ItemNota[] = []
  for (const l of linhas) {
    const nome = l.match(/class="txtTit[^"]*"[^>]*>([\s\S]*?)<\/span>/i)?.[1]
    const qtd = l.match(/class="Rqtd"[^>]*>([\s\S]*?)<\/span>/i)?.[1]
    if (!nome || !qtd) continue
    const un = l.match(/class="RUN"[^>]*>([\s\S]*?)<\/span>/i)?.[1] ?? 'UN'
    const q = numero(semHtml(qtd).replace(/^.*?:\s*/, ''))
    const [quantidade, u] = unidade(semHtml(un).replace(/^.*?:\s*/, ''), q)
    const unit = l.match(/class="RvlUnit"[^>]*>([\s\S]*?)<\/span>/i)?.[1]
    const preco = unit ? numero(semHtml(unit).replace(/^.*?:\s*/, '')) : NaN
    itens.push({ bruto: semHtml(nome), quantidade, unidade: u, ...(preco > 0 ? { preco, precoUn: semHtml(un).replace(/^.*?:\s*/, '').trim().toLowerCase() || 'un' } : {}) })
  }
  return juntar(itens)
}

/** Texto copiado da página da nota ("Selecionar tudo" + copiar) colado no Nucleus. */
export function lerTextoNota(texto: string): ItemNota[] {
  const linhas = texto.replace(/\r/g, '').split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const itens: ItemNota[] = []
  for (let i = 0; i < linhas.length; i++) {
    const m = linhas[i].match(/^(.*?)\s*\(\s*C[óo]d(?:igo)?\.?:?[^)]*\)(.*)$/i)
    if (!m) continue
    const nome = m[1].trim() || linhas[i - 1] || ''
    let resto = m[2]
    for (let j = i + 1; j < linhas.length && !/\(\s*C[óo]d(?:igo)?\.?:?/i.test(linhas[j]); j++) resto += ` ${linhas[j]}`
    const q = resto.match(/Qtde\.?:?\s*([\d.,]+)/i)?.[1]
    if (!q) continue
    const un = resto.match(/UN:?\s*([A-Za-z]+)/)?.[1] ?? 'UN'
    const [quantidade, u] = unidade(un, numero(q))
    const pu = resto.match(/Vl\.?\s*Unit\.?:?\s*([\d.,]+)/i)?.[1]
    const preco = pu ? numero(pu) : NaN
    itens.push({ bruto: nome, quantidade, unidade: u, ...(preco > 0 ? { preco, precoUn: un.trim().toLowerCase() } : {}) })
  }
  return juntar(itens)
}
