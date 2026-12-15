// Regras do Diário e das Anotações: dia, humor, blocos, texto, retrospectiva e exportação (Markdown e Word).
// Sem IA e sem imports com alias: testado com `node lib/diario.check.ts`.

export const HUMORES: [string, string][] = [['Péssimo', '#4a6fd4'], ['Ruim', '#6fb7c9'], ['Normal', '#c9c2b4'], ['Bom', '#f2b53c'], ['Ótimo', '#ff6d4d']] // valor = posição + 1

export type Registro = { id: string; data: string; hora: string; texto: string; fotos: string[]; audios?: string[]; locais?: Record<string, [number, number]> }
export type Dia = { id: string; humor: number | null }
export type TipoBloco = 'p' | 'h' | 'li' | 'num' | 'todo' | 'cit' | 'div' | 'foto'
export type Bloco = { id: string; t: TipoBloco; x: string; ok?: boolean }
export type Ref = { titulo: string; autor: string; link: string }
export const ETAPAS: [string, string][] = [['ideia', 'Ideia'], ['rascunho', 'Rascunho'], ['revisao', 'Revisão'], ['finalizado', 'Finalizado']]

const SP = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
/** Dia e hora de um registro escrito agora. Até as 4h, conta no dia anterior (a hora continua a real). */
export function agoraDoDiario(agora = new Date()) {
  const p = (d: Date) => Object.fromEntries(SP.formatToParts(d).map(x => [x.type, x.value]))
  const h = p(agora), d = p(new Date(agora.getTime() - 4 * 3600_000))
  return { data: `${d.year}-${d.month}-${d.day}`, hora: `${h.hour}:${h.minute}` }
}
/** Ordem dentro do dia: 00:00 às 03:59 vêm depois da noite. */
export const ordemDaHora = (h: string) => h < '04:00' ? `x${h}` : h

export const somarDia = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
export const umAnoAntes = (d: string) => `${Number(d.slice(0, 4)) - 1}-${d.slice(5) === '02-29' ? '02-28' : d.slice(5)}`

export const semAcento = (x: string) => x.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
/** Trecho ao redor do termo, ou null se não achou. */
export function trecho(texto: string, termo: string, folga = 50) {
  const i = semAcento(texto).indexOf(semAcento(termo))
  if (i < 0 || !termo) return null
  return `${i > folga ? '…' : ''}${texto.slice(Math.max(0, i - folga), i + termo.length + folga).replace(/\s+/g, ' ')}${i + termo.length + folga < texto.length ? '…' : ''}`
}

// ---------- Texto com formatação: **negrito**, *itálico*, ~~riscado~~, ==marca-texto==, [link](https://…) e @[citação](/destino) ----------
export type Pedaco = { x: string; b?: boolean; i?: boolean; s?: boolean; m?: boolean; href?: string; url?: string }
export function pedacos(texto: string): Pedaco[] {
  const saida: Pedaco[] = []
  const re = /@\[([^\]]+)\]\((\/[^)\s]*)\)|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*([^*]+)\*\*|~~([^~]+)~~|==([^=]+)==|\*([^*\s](?:[^*]*[^*\s])?)\*/g
  let fim = 0
  for (const m of texto.matchAll(re)) {
    if (m.index > fim) saida.push({ x: texto.slice(fim, m.index) })
    saida.push(m[1] ? { x: m[1], href: m[2] } : m[3] ? { x: m[3], url: m[4] } : m[5] ? { x: m[5], b: true } : m[6] ? { x: m[6], s: true } : m[7] ? { x: m[7], m: true } : { x: m[8], i: true })
    fim = m.index + m[0].length
  }
  if (fim < texto.length) saida.push({ x: texto.slice(fim) })
  return saida
}
export const semMarcas = (texto: string) => pedacos(texto).map(p => p.x).join('')
export const textoDosBlocos = (blocos: Bloco[]) => blocos.filter(b => b.t !== 'foto' && b.t !== 'div').map(b => semMarcas(b.x)).filter(Boolean).join('\n')

export function contar(blocos: Bloco[]) {
  const t = textoDosBlocos(blocos)
  const palavras = t.split(/\s+/).filter(p => /[\p{L}\p{N}]/u.test(p)).length
  return { palavras, caracteres: t.replace(/\n/g, '').length, minutos: Math.max(palavras ? 1 : 0, Math.round(palavras / 200)) }
}

/** Atalhos ao digitar no começo do bloco: "# ", "- ", "1. ", "[] ", "> " e "---". */
export function atalhoDeBloco(x: string): { t: TipoBloco; x: string } | null {
  if (x === '---') return { t: 'div', x: '' }
  const m = /^(#{1,3}|-|1\.|\[ ?\]|>) /.exec(x)
  if (!m) return null
  const t: TipoBloco = m[1][0] === '#' ? 'h' : m[1] === '-' ? 'li' : m[1] === '1.' ? 'num' : m[1][0] === '[' ? 'todo' : 'cit'
  return { t, x: x.slice(m[0].length) }
}

// ---------- Retrospectiva: contas simples sobre o que foi escrito ----------
export function retrospectiva(ano: string, registros: Registro[], dias: Dia[]) {
  const regs = registros.filter(r => r.data.startsWith(ano))
  const humor = new Map(dias.filter(d => d.id.startsWith(ano) && d.humor).map(d => [d.id, d.humor!]))
  const comPagina = [...new Set([...regs.map(r => r.data), ...humor.keys()])].sort()
  let sequencia = 0, atual = 0
  comPagina.forEach((d, i) => { atual = i && somarDia(comPagina[i - 1], 1) === d ? atual + 1 : 1; sequencia = Math.max(sequencia, atual) })
  const contagem = [1, 2, 3, 4, 5].map(h => [...humor.values()].filter(v => v === h).length)
  // "Dias para reler": humor Ótimo com mais texto e foto.
  const peso = (d: string) => regs.filter(r => r.data === d).reduce((s, r) => s + r.texto.length + r.fotos.length * 200, 0)
  const marcantes = [...humor].filter(([d, h]) => h === 5 && peso(d) > 0).map(([d]) => d).sort((a, b) => peso(b) - peso(a)).slice(0, 5).sort()
    .map(d => ({ data: d, texto: semMarcas(regs.find(r => r.data === d && r.texto)?.texto ?? '').slice(0, 90) }))
  const fotos = regs.flatMap(r => r.fotos.map(f => ({ caminho: f, data: r.data })))
  const passo = Math.max(1, Math.floor(fotos.length / 8))
  return { dias: comPagina.length, registros: regs.length, fotos: fotos.length, sequencia, contagem, humor, marcantes, amostra: fotos.sort((a, b) => a.data.localeCompare(b.data)).filter((_, i) => i % passo === 0).slice(0, 8) }
}

// ---------- Exportação ----------
const refTexto = (r: Ref) => [r.titulo, r.autor, r.link].filter(Boolean).join('. ')

export function markdown(titulo: string, blocos: Bloco[], refs: Ref[] = []) {
  let n = 0
  const linhas = blocos.map(b => {
    n = b.t === 'num' ? n + 1 : 0
    const x = b.x.replace(/@\[([^\]]+)\]\(\/[^)]*\)/g, '$1')
    return { p: x, h: `## ${x}`, li: `- ${x}`, num: `${n}. ${x}`, todo: `- [${b.ok ? 'x' : ' '}] ${x}`, cit: `> ${x}`, div: '---', foto: '*(foto)*' }[b.t]
  })
  const corpo = linhas.reduce((s, l, i) => s + (i && ['li', 'num', 'todo'].includes(blocos[i].t) && blocos[i - 1].t === blocos[i].t ? '\n' : '\n\n') + l, '')
  const fim = refs.length ? `\n\n## Referências\n\n${refs.map((r, i) => `${i + 1}. ${refTexto(r)}`).join('\n')}` : ''
  return `# ${titulo}${corpo}${fim}\n`
}

const TABELA_CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
export function crc32(b: Uint8Array) { let c = 0xffffffff; for (const x of b) c = TABELA_CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }

/** Zip sem compressão (um .docx é um zip de XMLs; para texto, comprimir não faz falta). */
export function zip(arquivos: [string, string][]) {
  const enc = new TextEncoder(), partes: Uint8Array[] = [], indice: Uint8Array[] = []
  const bloco = (tam: number, f: (v: DataView) => void) => { const b = new Uint8Array(tam); f(new DataView(b.buffer)); return b }
  let pos = 0
  for (const [nome, texto] of arquivos) {
    const n = enc.encode(nome), d = enc.encode(texto), crc = crc32(d)
    const comum = (v: DataView, o: number) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, d.length, true); v.setUint32(o + 18, d.length, true); v.setUint16(o + 22, n.length, true) }
    partes.push(bloco(30, v => { v.setUint32(0, 0x04034b50, true); comum(v, 4) }), n, d)
    indice.push(bloco(46, v => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); comum(v, 6); v.setUint32(42, pos, true) }), n)
    pos += 30 + n.length + d.length
  }
  const tamIndice = indice.reduce((s, p) => s + p.length, 0)
  const fim = bloco(22, v => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, arquivos.length, true); v.setUint16(10, arquivos.length, true); v.setUint32(12, tamIndice, true); v.setUint32(16, pos, true) })
  const tudo = [...partes, ...indice, fim], saida = new Uint8Array(tudo.reduce((s, p) => s + p.length, 0))
  tudo.reduce((o, p) => { saida.set(p, o); return o + p.length }, 0)
  return saida
}

const xml = (x: string) => x.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const corrida = (p: Pedaco) => p.x.split('\n').map(l => `<w:r>${p.b || p.i || p.s || p.m ? `<w:rPr>${p.b ? '<w:b/>' : ''}${p.i ? '<w:i/>' : ''}${p.s ? '<w:strike/>' : ''}${p.m ? '<w:highlight w:val="yellow"/>' : ''}</w:rPr>` : ''}<w:t xml:space="preserve">${xml(l)}</w:t></w:r>`).join('<w:r><w:br/></w:r>')
const paragrafo = (texto: string, estilo = '') => `<w:p>${estilo ? `<w:pPr><w:pStyle w:val="${estilo}"/></w:pPr>` : ''}${pedacos(texto).map(corrida).join('')}</w:p>`

export function docx(titulo: string, blocos: Bloco[], refs: Ref[] = []) {
  let n = 0
  // ponytail: listas saem com marcador escrito no texto, não como lista numerada do Word (precisaria de numbering.xml).
  const corpo = blocos.map(b => {
    n = b.t === 'num' ? n + 1 : 0
    if (b.t === 'div') return paragrafo('* * *', 'Centro')
    if (b.t === 'foto') return paragrafo('(foto)')
    const marca = b.t === 'li' ? '• ' : b.t === 'num' ? `${n}. ` : b.t === 'todo' ? (b.ok ? '☒ ' : '☐ ') : ''
    return paragrafo(marca + b.x, b.t === 'h' ? 'Heading1' : b.t === 'cit' ? 'Quote' : marca ? 'Lista' : '')
  })
  const fim = refs.length ? [paragrafo('Referências', 'Heading1'), ...refs.map((r, i) => paragrafo(`${i + 1}. ${refTexto(r)}`))] : []
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
  const estilo = (id: string, nome: string, ppr: string, rpr = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nome}"/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`
  return zip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['word/styles.xml', `<?xml version="1.0" encoding="UTF-8"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>${
      estilo('Title', 'Title', '', '<w:b/><w:sz w:val="40"/>') + estilo('Heading1', 'heading 1', '<w:keepNext/><w:spacing w:before="240"/><w:outlineLvl w:val="0"/>', '<w:b/><w:sz w:val="28"/>')
      + estilo('Quote', 'Quote', '<w:ind w:left="720"/>', '<w:i/>') + estilo('Lista', 'Lista', '<w:ind w:left="360"/><w:spacing w:after="60"/>') + estilo('Centro', 'Centro', '<w:jc w:val="center"/>')}</w:styles>`],
    ['word/document.xml', `<?xml version="1.0" encoding="UTF-8"?><w:document ${W}><w:body>${paragrafo(titulo, 'Title')}${corpo.join('')}${fim.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418"/></w:sectPr></w:body></w:document>`],
  ])
}
