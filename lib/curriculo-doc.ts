// Currículo → folha: uma lista só de linhas, que vira Word (docx, montado à mão com fflate) e PDF (pdf-lib, texto de verdade).
// Uma coluna, sem tabela, ícone ou foto: é o formato que os sistemas de seleção leem.
import { strToU8, zipSync } from 'fflate'
import { periodo, type Base, type Certificado, type Versao } from './curriculo.ts'

export type Linha = { t: 'nome' | 'titulo' | 'contato' | 'secao' | 'texto' | 'ponto'; texto: string } | { t: 'item'; texto: string; sub: string; direita: string }
const SEC = {
  pt: { resumo: 'Resumo profissional', exp: 'Experiência profissional', form: 'Formação acadêmica', hab: 'Habilidades', cert: 'Cursos e certificados', pub: 'Publicações', idi: 'Idiomas', caro: 'Prezados(as),', fim: 'Atenciosamente,' },
  en: { resumo: 'Professional summary', exp: 'Professional experience', form: 'Education', hab: 'Skills', cert: 'Courses and certifications', pub: 'Publications', idi: 'Languages', caro: 'Dear hiring team,', fim: 'Sincerely,' },
}
export const secoes = (v: Versao) => SEC[v.idioma]
const contato = (b: Base) => [b.perfil.telefone, b.perfil.email, b.perfil.cidade, b.perfil.linkedin].filter(Boolean).join(' | ')

export function folhaCurriculo(b: Base, v: Versao, certs: Pick<Certificado, 'id' | 'data' | 'horas'>[]): Linha[] {
  const s = secoes(v), l: Linha[] = [{ t: 'nome', texto: b.perfil.nome }, { t: 'titulo', texto: v.titulo }, { t: 'contato', texto: contato(b) }]
  const parte = (nome: string, dentro: Linha[]) => { if (dentro.length) l.push({ t: 'secao', texto: nome }, ...dentro) }
  parte(s.resumo, v.resumo.texto ? [{ t: 'texto', texto: v.resumo.texto }] : [])
  parte(s.exp, v.experiencias.flatMap((e): Linha[] => { const d = b.experiencias.find(x => x.id === e.id)
    return [{ t: 'item', texto: e.cargo, sub: e.empresa, direita: d ? periodo(d.inicio, d.fim, v.idioma) : '' }, ...e.pontos.map((p): Linha => ({ t: 'ponto', texto: p.texto }))] }))
  parte(s.form, v.formacao.map(f => { const d = b.formacao.find(x => x.id === f.id); return { t: 'item', texto: f.curso, sub: f.instituicao, direita: d ? periodo(d.inicio, d.fim, v.idioma, false) : '' } }))
  parte(s.hab, v.habilidades.length ? [{ t: 'texto', texto: v.habilidades.map(h => h.texto).join(', ') }] : [])
  parte(s.cert, v.certificados.map(c => { const d = certs.find(x => x.id === c.id); return { t: 'ponto', texto: [c.titulo, c.instituicao, d?.horas ? `${d.horas}h` : '', d?.data?.slice(0, 4) ?? ''].filter(Boolean).join(', ') } }))
  parte(s.pub, v.publicacoes.map(p => ({ t: 'ponto', texto: p.texto })))
  parte(s.idi, v.idiomas.length ? [{ t: 'texto', texto: v.idiomas.map(i => i.texto).join(' | ') }] : [])
  return l.filter(x => x.texto || (x.t === 'item' && x.sub))
}
export function folhaCarta(b: Base, v: Versao, data: string): Linha[] {
  const s = secoes(v), dia = new Date(`${data}T12:00:00Z`).toLocaleDateString(v.idioma === 'en' ? 'en-US' : 'pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  return ([{ t: 'nome', texto: b.perfil.nome }, { t: 'contato', texto: contato(b) }, { t: 'texto', texto: dia }, { t: 'texto', texto: s.caro }, ...v.carta.map((p): Linha => ({ t: 'texto', texto: p.texto })), { t: 'texto', texto: s.fim }, { t: 'texto', texto: b.perfil.nome }] as Linha[]).filter(x => x.texto)
}

const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export function docx(linhas: Linha[]): Uint8Array {
  const r = (s: string, pr = '') => s ? `<w:r><w:rPr>${pr}</w:rPr><w:t xml:space="preserve">${xml(s)}</w:t></w:r>` : ''
  const p = (estilo: string, dentro: string) => `<w:p><w:pPr><w:pStyle w:val="${estilo}"/></w:pPr>${dentro}</w:p>`
  const corpo = linhas.map(l => l.t === 'item' ? p('Item', r(l.texto, '<w:b/>') + r(l.sub && `${l.texto ? ', ' : ''}${l.sub}`) + (l.direita ? `<w:r><w:tab/><w:t>${xml(l.direita)}</w:t></w:r>` : ''))
    : p({ nome: 'Title', titulo: 'Subtitle', contato: 'Contato', secao: 'Heading1', texto: 'Normal', ponto: 'Ponto' }[l.t], r(l.texto))).join('')
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  const est = (id: string, nome: string, ppr: string, rpr: string) => `<w:style w:type="paragraph" ${id === 'Normal' ? 'w:default="1" ' : ''}w:styleId="${id}"><w:name w:val="${nome}"/>${id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>'}<w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`
  const tam = (n: number) => `<w:sz w:val="${n}"/>`
  return zipSync(Object.fromEntries(Object.entries({
    '[Content_Types].xml': `${CAB}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`,
    '_rels/.rels': `${CAB}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `${CAB}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>`,
    'word/numbering.xml': `${CAB}<w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="284" w:hanging="227"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
    'word/styles.xml': `${CAB}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${tam(20)}</w:rPr></w:rPrDefault></w:docDefaults>`
      + est('Normal', 'Normal', '<w:spacing w:after="80" w:line="264" w:lineRule="auto"/>', '') + est('Title', 'Title', '<w:spacing w:after="20"/>', `<w:b/>${tam(36)}`) + est('Subtitle', 'Subtitle', '<w:spacing w:after="40"/>', tam(23)) + est('Contato', 'Contato', '<w:spacing w:after="120"/>', `<w:color w:val="444444"/>${tam(18)}`)
      + est('Heading1', 'heading 1', '<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="999999"/></w:pBdr><w:spacing w:before="200" w:after="90"/><w:outlineLvl w:val="0"/>', `<w:b/>${tam(23)}`)
      + est('Item', 'Item', '<w:keepNext/><w:tabs><w:tab w:val="right" w:pos="9922"/></w:tabs><w:spacing w:before="80" w:after="40"/>', '') + est('Ponto', 'Ponto', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:after="40"/>', '') + '</w:styles>',
    'word/document.xml': `${CAB}<w:document ${NS}><w:body>${corpo}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="964" w:right="992" w:bottom="964" w:left="992" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  }).map(([k, v]) => [k, strToU8(v)])))
}

export async function pdf(linhas: Linha[], titulo: string): Promise<{ dados: Uint8Array; paginas: number }> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  doc.setTitle(titulo)
  const normal = await doc.embedFont(StandardFonts.Helvetica), forte = await doc.embedFont(StandardFonts.HelveticaBold)
  // A fonte padrão do PDF só tem o alfabeto ocidental: o resto (seta, emoji) sai, em vez de derrubar o arquivo.
  const tem = new Set(normal.getCharacterSet()), limpo = (s: string) => [...s.normalize('NFC').replace(/[\u2010\u2011\u2212]/g, '-').replace(/\s/g, ' ')].filter(c => tem.has(c.codePointAt(0)!)).join('')
  const L = 595.28, A = 841.89, MX = 49.6, MY = 48, util = L - 2 * MX, cinza = rgb(.27, .27, .27), preto = rgb(0, 0, 0)
  let pg = doc.addPage([L, A]), y = A - MY
  const espaco = (h: number) => { if (y - h < MY) { pg = doc.addPage([L, A]); y = A - MY } }
  type Pedaco = { s: string; f: typeof normal }
  /** Quebra por palavra; cada pedaço tem a sua fonte (o cargo em negrito, a empresa não). */
  const quebrar = (ps: Pedaco[], tam: number, larg: number) => {
    const ls: Pedaco[][] = [[]]; let w = 0
    for (const { s, f } of ps) for (const palavra of limpo(s).split(/(?<= )/)) {
      const lw = f.widthOfTextAtSize(palavra.trimEnd(), tam)
      if (w && w + lw > larg) { ls.push([]); w = 0 }
      const ult = ls[ls.length - 1], fim = ult[ult.length - 1]
      if (fim?.f === f) fim.s += palavra; else ult.push({ s: palavra, f })
      w += f.widthOfTextAtSize(palavra, tam)
    }
    return ls
  }
  const escrever = (ps: Pedaco[], tam: number, o: { x?: number; larg?: number; cor?: typeof preto; antes?: number; depois?: number; junto?: number; direita?: string; marca?: boolean } = {}) => {
    const x = MX + (o.x ?? 0), alt = tam * 1.36, dw = o.direita ? normal.widthOfTextAtSize(limpo(o.direita), tam) : 0
    const ls = quebrar(ps, tam, (o.larg ?? util - (o.x ?? 0)) - (dw ? dw + 12 : 0))
    y -= o.antes ?? 0; espaco(alt + (o.junto ?? 0))
    ls.forEach((linha, i) => {
      espaco(alt); let cx = x
      if (!i && o.marca) pg.drawText('•', { x: x - 10, y: y - tam, size: tam, font: normal })
      for (const p of linha) { pg.drawText(p.s, { x: cx, y: y - tam, size: tam, font: p.f, color: o.cor ?? preto }); cx += p.f.widthOfTextAtSize(p.s, tam) }
      if (!i && dw) pg.drawText(limpo(o.direita!), { x: L - MX - dw, y: y - tam, size: tam, font: normal, color: cinza })
      y -= alt
    })
    y -= o.depois ?? 0
  }
  for (const l of linhas) {
    if (l.t === 'nome') escrever([{ s: l.texto, f: forte }], 18, { depois: 1 })
    else if (l.t === 'titulo') escrever([{ s: l.texto, f: normal }], 11.5, { depois: 2 })
    else if (l.t === 'contato') escrever([{ s: l.texto, f: normal }], 9, { cor: cinza, depois: 6 })
    else if (l.t === 'secao') { escrever([{ s: l.texto, f: forte }], 11.5, { antes: 9, junto: 40 }); pg.drawLine({ start: { x: MX, y: y - 1 }, end: { x: L - MX, y: y - 1 }, thickness: .6, color: rgb(.6, .6, .6) }); y -= 6 }
    else if (l.t === 'item') escrever([{ s: l.texto, f: forte }, { s: l.sub && `${l.texto ? ', ' : ''}${l.sub}`, f: normal }], 10, { antes: 3, junto: 42, depois: 1.5, direita: l.direita })
    else if (l.t === 'ponto') escrever([{ s: l.texto, f: normal }], 10, { x: 14, marca: true, depois: 1.5 })
    else escrever([{ s: l.texto, f: normal }], 10, { depois: 5 })
  }
  return { dados: await doc.save(), paginas: doc.getPageCount() }
}
/** "CV Ana Souza, Coordenador de Projetos, Einstein" sem o que o Windows recusa. */
export const nomeDoArquivo = (partes: string[], ext: string) => `${partes.filter(Boolean).join(' - ').replace(/[\\/:*?"<>|\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140) || 'Curriculo'}.${ext}`
/** Texto de um .docx: um parágrafo por linha. */
export function textoDoDocx(documento: string) {
  return documento.replace(/<w:tab\/>/g, ' ').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
}
