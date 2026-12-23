'use client'
// Leitura de arquivos no aparelho (nada do PDF vai ao Gemini) e o baixar do currículo.
import { strFromU8, unzipSync } from 'fflate'
import { textoDoDocx } from '@/lib/curriculo-doc'

type Leitor = { pdfjs: typeof import('pdfjs-dist'); worker: import('pdfjs-dist').PDFWorker }
let carregando: Promise<Leitor> | null = null
// Um worker só, passado a cada leitura: sem isso, fechar um PDF derruba os outros que estão sendo lidos.
const leitor = () => carregando ??= import('pdfjs-dist').then(pdfjs => { const port = new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), { type: 'module' }); return { pdfjs, worker: pdfjs.PDFWorker.create({ port }) } })

export async function textoDoPdf(dados: ArrayBuffer, paginas = 3) {
  const { pdfjs, worker } = await leitor()
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(dados), worker })
  try {
    const doc = await tarefa.promise; let t = ''
    for (let i = 1; i <= Math.min(paginas, doc.numPages); i++) t += (await (await doc.getPage(i)).getTextContent()).items.map(x => 'str' in x ? x.str + (x.hasEOL ? '\n' : '') : '').join('') + '\n'
    return t
  } finally { void tarefa.destroy() }
}
export async function textoDoArquivo(f: File) {
  if (/\.docx$/i.test(f.name)) {
    const z = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: x => x.name === 'word/document.xml' })
    if (!z['word/document.xml']) throw new Error('Esse Word não abriu.')
    return textoDoDocx(strFromU8(z['word/document.xml']))
  }
  return /\.pdf$/i.test(f.name) ? textoDoPdf(await f.arrayBuffer(), 10) : f.text()
}

export const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
/** No iPhone abre a folha de compartilhar (salvar em Arquivos, mandar por e-mail); no PC baixa. */
export async function entregar(dados: Uint8Array, nome: string, tipo: string) {
  const f = new File([dados as BlobPart], nome, { type: tipo })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try { return await navigator.share({ files: [f] }) } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  const url = URL.createObjectURL(f), a = document.createElement('a')
  a.href = url; a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
