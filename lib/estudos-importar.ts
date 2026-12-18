// Estudos: converte os arquivos do app Trilhas (saude.json, telegram.json, curriculo.json, progresso.json) em cursos do Nucleus.
// Puro (sem rede nem banco), para testar com node. A tela Importar lê os arquivos no aparelho e manda o resultado em partes.
import type { TipoFonte } from './estudos.ts'

// Formato do Trilhas (src/data.ts e src/progresso.ts de lá)
type TVideo = { n?: number; subtema?: string; titulo?: string; url?: string; id?: string; duracao?: string; src?: string; fonte?: string }
type TMaterial = { nome?: string; tipo?: string; caminho?: string }
type TAula = { n: number; titulo?: string; markdown?: string; videos?: TVideo[]; anexos?: { nome?: string; url?: string }[]; materiais?: TMaterial[]; grupo?: string; outros?: string[] }
type TMateria = { slug: string; titulo?: string; tipo?: string; ordem?: number; slides?: string | null; guiaMarkdown?: string | null; videosGerais?: TVideo[]; aulas?: TAula[]; matiz?: number; fase?: string; porque?: string; materiaisGerais?: { titulo?: string; materiais?: TMaterial[] }[] }
type TCurso = { id: string; titulo?: string; matiz?: number; materias?: TMateria[]; oculto?: boolean; fases?: { id: string; titulo?: string; porque?: string }[] }
type TProgresso = { feitas?: string[]; dias?: string[]; notas?: Record<string, string>; marcas?: { onde?: string; video?: string; t?: number; texto?: string }[]; palavras?: { onde?: string; palavra?: string; como?: string; video?: string; t?: number }[]; grifos?: unknown[]; ultimo?: string }

export type FonteImp = { tipo: TipoFonte; professor: string | null; titulo: string | null; url: string | null; ref: string | null; duracao: number | null; paginas: null }
export type AulaImp = { chave: string; modulo: string | null; titulo: string; texto: string | null; fontes: FonteImp[] }
export type CursoImp = { origem: string; titulo: string; descricao: string | null; matiz: number; fases: { chave: string; titulo: string; porque: string | null }[]; modulos: { chave: string; titulo: string; fase: string | null }[]; aulas: AulaImp[] }
export type ProgressoImp = {
  feitas: string[]; diaFeitas: string | null; ultimo: string | null; grifos: number
  notas: { chave: string; texto: string }[]
  marcas: { chave: string; ref: string | null; segundo: number; texto: string }[]
  palavras: { chave: string; palavra: string; significado: string | null; ref: string | null; segundo: number | null }[]
}
export type Leitura = { cursos: CursoImp[]; progresso: ProgressoImp | null; avisos: string[] }

const txt = (s: unknown, max: number) => typeof s === 'string' && s.trim() ? s.trim().slice(0, max) : null

/** "1:06:53", "12:05" ou "45" → segundos. */
export function segundosDe(d: unknown): number | null {
  if (typeof d !== 'string' || !/^\d+(:\d{1,2}){0,2}$/.test(d.trim())) return null
  const s = d.trim().split(':').map(Number).reduce((t, x) => t * 60 + x, 0)
  return s > 0 ? s : null
}
const matiz = (m: unknown, padrao: number) => typeof m === 'number' && Number.isFinite(m) ? ((Math.round(m) % 360) + 360) % 360 : padrao

// Matérias de Ciência de Dados: nome curto e cor do app antigo.
export const META_DADOS: Record<string, string> = {
  'fundamentos-de-ciencia-de-dados': 'Fundamentos', 'visualizacao-e-exploracao-de-dados': 'Visualização', 'estatistica-e-inferencia': 'Estatística e Inferência',
  'modelos-de-regressao': 'Modelos de Regressão', 'gestao-da-qualidade': 'Gestão da Qualidade', 'estatistica-e-otimizacao-cdpo': 'Estatística e Otimização',
  'analise-multivariada': 'Análise Multivariada', 'machine-learning': 'Machine Learning',
}
const CREDITO_DADOS = 'Trilha de estudos montada sobre o repositório público do curso da Profa. Cibele Russo (ICMC/USP). Textos e slides sob licença CC BY-NC-SA 4.0; os vídeos são dela e ficam só como links, para uso pessoal.'

function fonteDoVideo(v: TVideo, partes: number): FonteImp | null {
  const url = txt(v.url, 1000)
  if (!url) return null
  const tg = /^https?:\/\/(t\.me|telegram\.me)\//i.test(url) || Boolean(v.src?.startsWith('/tg/'))
  const titulo = txt(v.subtema, 300) ?? (partes > 1 ? txt(v.titulo, 300) : null)
  return { tipo: tg ? 'telegram' : 'youtube', professor: txt(v.fonte, 120), titulo: tg ? titulo : txt(v.titulo, 300), url, ref: txt(v.id, 1000), duracao: segundosDe(v.duracao), paginas: null }
}
function fonteDoMaterial(m: TMaterial): FonteImp | null {
  const caminho = txt(m.caminho, 1000)
  if (!caminho) return null
  return { tipo: m.tipo === 'audio' ? 'audio' : 'pdf', professor: null, titulo: txt(m.nome, 300) ?? caminho.split('/').pop()!.slice(0, 300), url: null, ref: caminho, duracao: null, paginas: null }
}
function fonteDoAnexo(a: { nome?: string; url?: string }): FonteImp | null {
  const url = txt(a.url, 1000)
  if (!url || !/^https?:\/\//i.test(url)) return null
  return { tipo: /\.pdf(\?|#|$)/i.test(url) ? 'pdf' : 'link', professor: null, titulo: txt(a.nome, 300), url, ref: null, duracao: null, paginas: null }
}
const soFontes = (xs: (FonteImp | null)[]) => xs.filter((x): x is FonteImp => x !== null)

/** Uma matéria do Trilhas vira um módulo; cada aula vira uma aula; extras (slides, guia, vídeos e materiais gerais) viram aulas próprias. */
function aulasDaMateria(m: TMateria): AulaImp[] {
  const mod = m.slug, out: AulaImp[] = []
  const nome = txt(m.titulo, 200) ?? m.slug
  if (m.guiaMarkdown) out.push({ chave: `${mod}/guia`, modulo: mod, titulo: `Guia: ${nome}`.slice(0, 200), texto: txt(m.guiaMarkdown, 100000), fontes: [] })
  if (m.slides) out.push({ chave: `${mod}/slides`, modulo: mod, titulo: `Slides: ${nome}`.slice(0, 200), texto: null, fontes: [{ tipo: 'pdf', professor: null, titulo: `Slides de ${nome}`.slice(0, 300), url: null, ref: `repo:${m.slides}`.slice(0, 1000), duracao: null, paginas: null }] })
  for (const a of m.aulas ?? []) {
    const vs = a.videos ?? []
    const texto = [txt(a.markdown, 100000), a.grupo ? `Bloco: ${a.grupo}` : null, a.outros?.length ? `Também cobre: ${a.outros.join('; ')}` : null].filter(Boolean).join('\n\n')
    out.push({
      chave: `${mod}/${a.n}`, modulo: mod, titulo: txt(a.titulo, 200) ?? `Aula ${a.n}`, texto: texto ? texto.slice(0, 100000) : null,
      fontes: soFontes([...vs.map(v => fonteDoVideo(v, vs.filter(x => x.fonte === v.fonte).length)), ...(a.materiais ?? []).map(fonteDoMaterial), ...(a.anexos ?? []).map(fonteDoAnexo)]),
    })
  }
  if (m.videosGerais?.length) out.push({ chave: `${mod}/gerais`, modulo: mod, titulo: `Vídeos gerais: ${nome}`.slice(0, 200), texto: null, fontes: soFontes(m.videosGerais.map(v => fonteDoVideo(v, 2))) })
  ;(m.materiaisGerais ?? []).forEach((g, i) => {
    const fs = soFontes((g.materiais ?? []).map(fonteDoMaterial))
    if (fs.length) out.push({ chave: `${mod}/mat-${i}`, modulo: mod, titulo: `Materiais: ${txt(g.titulo, 180) ?? nome}`, texto: null, fontes: fs })
  })
  return out
}

function cursoDoTrilhas(c: TCurso): CursoImp {
  const materias = [...(c.materias ?? [])].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
  const fases = (c.fases ?? []).map(f => ({ chave: f.id, titulo: txt(f.titulo, 200) ?? f.id, porque: txt(f.porque, 2000) }))
  return {
    origem: `trilhas:${c.id}`, titulo: txt(c.titulo, 200) ?? c.id, descricao: null, matiz: matiz(c.matiz, 185), fases,
    modulos: materias.map(m => ({ chave: m.slug, titulo: txt(m.titulo, 200) ?? m.slug, fase: m.fase && fases.some(f => f.chave === m.fase) ? m.fase : null })),
    aulas: materias.flatMap(aulasDaMateria),
  }
}

function cursoDados(materias: TMateria[]): CursoImp {
  const ms = [...materias].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
  return {
    origem: 'trilhas:dados', titulo: 'Ciência de Dados', descricao: CREDITO_DADOS, matiz: 145, fases: [],
    modulos: ms.map(m => ({ chave: m.slug, titulo: META_DADOS[m.slug] ?? txt(m.titulo, 200) ?? m.slug, fase: null })),
    aulas: ms.flatMap(aulasDaMateria),
  }
}

function lerProgresso(p: TProgresso): ProgressoImp {
  const chave = (s: unknown) => typeof s === 'string' && s.includes('/') ? s : null
  const dias = (p.dias ?? []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()
  return {
    feitas: (p.feitas ?? []).filter(k => chave(k)), diaFeitas: dias.at(-1) ?? null, ultimo: chave(p.ultimo), grifos: p.grifos?.length ?? 0,
    notas: Object.entries(p.notas ?? {}).filter(([k, t]) => chave(k) && txt(t, 5000)).map(([k, t]) => ({ chave: k, texto: txt(t, 5000)! })),
    marcas: (p.marcas ?? []).filter(m => chave(m.onde) && txt(m.texto, 5000) && typeof m.t === 'number').map(m => ({ chave: m.onde!, ref: txt(m.video, 1000), segundo: Math.max(0, Math.floor(m.t!)), texto: txt(m.texto, 5000)! })),
    palavras: (p.palavras ?? []).filter(w => chave(w.onde) && txt(w.palavra, 200)).map(w => ({ chave: w.onde!, palavra: txt(w.palavra, 200)!, significado: txt(w.como, 1000), ref: txt(w.video, 1000), segundo: typeof w.t === 'number' ? Math.max(0, Math.floor(w.t)) : null })),
  }
}

/** Lê os arquivos escolhidos (já em JSON) e reconhece cada um pelo formato. */
export function lerArquivos(arquivos: { nome: string; json: unknown }[]): Leitura {
  const cursos: CursoImp[] = [], avisos: string[] = []
  let progresso: ProgressoImp | null = null
  for (const { nome, json } of arquivos) {
    const o = json as { cursos?: TCurso[]; materias?: TMateria[]; feitas?: unknown } | null
    if (o && Array.isArray(o.cursos)) {
      const vis = o.cursos.filter(c => c && typeof c.id === 'string' && !c.oculto)
      if (!vis.length) avisos.push(`${nome}: nenhum curso.`)
      cursos.push(...vis.map(cursoDoTrilhas))
    } else if (o && Array.isArray(o.materias)) {
      if (o.materias.length) cursos.push(cursoDados(o.materias)); else avisos.push(`${nome}: Ciência de Dados está vazio (rode "npm run indexar" no Trilhas).`)
    } else if (o && Array.isArray(o.feitas)) progresso = lerProgresso(o as TProgresso)
    else avisos.push(`${nome}: não reconheci este arquivo.`)
  }
  // O mesmo curso em dois arquivos: fica o primeiro.
  const vistos = new Set<string>()
  return { cursos: cursos.filter(c => !vistos.has(c.origem) && vistos.add(c.origem)), progresso, avisos }
}

export const contar = (c: CursoImp) => ({ fases: c.fases.length, modulos: c.modulos.length, aulas: c.aulas.length, fontes: c.aulas.reduce((t, a) => t + a.fontes.length, 0) })

/** O progresso que cabe neste curso (as chaves "matéria/aula" das aulas dele). */
export function progressoDoCurso(c: CursoImp, p: ProgressoImp | null) {
  const minhas = new Set(c.aulas.map(a => a.chave))
  const dele = <T extends { chave: string }>(xs: T[]) => xs.filter(x => minhas.has(x.chave))
  return p ? { feitas: p.feitas.filter(k => minhas.has(k)), notas: dele(p.notas), marcas: dele(p.marcas), palavras: dele(p.palavras), aberto: Boolean(p.ultimo && minhas.has(p.ultimo)) }
    : { feitas: [], notas: [], marcas: [], palavras: [], aberto: false }
}

/** Parte uma lista em lotes que caibam num envio (limite em caracteres do JSON). */
export function lotes<T>(xs: T[], maxItens = 200, maxTamanho = 1_500_000): T[][] {
  const out: T[][] = []
  let atual: T[] = [], tam = 0
  for (const x of xs) {
    const t = JSON.stringify(x).length
    if (atual.length && (atual.length >= maxItens || tam + t > maxTamanho)) { out.push(atual); atual = []; tam = 0 }
    atual.push(x); tam += t
  }
  if (atual.length) out.push(atual)
  return out
}
