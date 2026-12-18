// Estudos · a ponte do PC (E5). Puro (sem rede), para testar com node.
// A ponte roda no PC do usuário, atrás do Tailscale (https://<pc>.<rede>.ts.net). O Nucleus guarda o endereço e a chave
// ("código de ligação") e monta os links dos vídeos do Telegram e dos arquivos da pasta de materiais.
// Também transforma as mensagens de um canal em curso, lendo as legendas por um "padrão" (vindo do app Trilhas).
import type { CursoImp, FonteImp } from './estudos-importar.ts'

export type Ponte = { base: string; chave: string }

/** "https://pc.rede.ts.net#chave" → endereço e chave. Só https (ou http no próprio PC, para teste). */
export function lerCodigo(s: unknown): Ponte | null {
  if (typeof s !== 'string') return null
  const m = /^\s*(https:\/\/[a-z0-9.-]+(?::\d{2,5})?|http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{2,5})?)\/?#([A-Za-z0-9_-]{16,128})\s*$/i.exec(s)
  return m ? { base: m[1].toLowerCase(), chave: m[2] } : null
}
export const codigoDe = (p: Ponte) => `${p.base}#${p.chave}`

const comChave = (p: Ponte, caminho: string, q: Record<string, string> = {}) => `${p.base}${caminho}?${new URLSearchParams({ ...q, k: p.chave })}`
export const urlSaude = (p: Ponte) => comChave(p, '/saude')
export const urlCanais = (p: Ponte) => comChave(p, '/canais')
export const urlMensagens = (p: Ponte, canal: string, max?: number) => comChave(p, '/mensagens', { canal, ...(max ? { max: String(max) } : {}) })

/** "-1002006365702/190" (como o Trilhas guardava) ou um link t.me/c/2006365702/190 → canal e mensagem. */
export function refTelegram(ref: string | null, url?: string | null): { canal: string; msg: string } | null {
  const r = /^(-?\d{1,20})\/(\d{1,12})$/.exec(ref ?? '')
  if (r) return { canal: r[1], msg: r[2] }
  const u = /^https?:\/\/(?:t|telegram)\.me\/c\/(\d{1,20})\/(\d{1,12})/i.exec(url ?? '')
  return u ? { canal: `-100${u[1]}`, msg: u[2] } : null
}

type FonteMin = { tipo: string; url: string | null; ref: string | null; arquivo?: string | null }
export type NaPonte = { tipo: 'video' | 'pdf' | 'audio'; url: string }
/** A fonte que a ponte sabe servir: vídeo do Telegram, ou PDF/áudio da pasta de materiais (ou anexado no canal). */
export function naPonte(p: Ponte, f: FonteMin): NaPonte | null {
  if (f.tipo === 'telegram') {
    const t = refTelegram(f.ref, f.url)
    return t ? { tipo: 'video', url: comChave(p, `/tg/${t.canal}/${t.msg}`) } : null
  }
  if (f.tipo !== 'pdf' && f.tipo !== 'audio') return null
  const tipo = f.tipo === 'pdf' ? 'pdf' : 'audio'
  const t = refTelegram(null, f.url)
  if (t) return { tipo, url: comChave(p, `/tg/${t.canal}/${t.msg}`) }
  if (!f.url && f.ref && !f.ref.startsWith('repo:') && !/^[a-z]+:\/\//i.test(f.ref)) return { tipo, url: comChave(p, '/arq', { c: f.ref }) }
  return null
}

// ---------- Canal → curso ----------
export type Mensagem = { id: number; leg: string; foto: boolean; video: boolean; arquivo: string; mime: string; dur: number | null; tam?: number | null }
export const PADROES = {
  simples: 'Um vídeo por aula, com a legenda como título (serve para quase tudo)',
  medcel: '"#F0001 Aula =Cardiologia ==Angina" (matéria depois de =, aula depois de ==)',
  pasta: '"#F001 Aula 01 - Conceitos -Módulo 1" (a matéria vem depois do último " -")',
  partes: '"1. Aula 5. Perfil glicídico =1. Glicemia" (partes do mesmo tema viram uma aula)',
  pf: '"Tema Curso =Aula_01_-_Prof_X" (matéria depois de " =", com _ no lugar de espaço)',
  arquivo: 'O nome do arquivo diz o módulo: "2_Direito_Penal.mp4"',
  blocos: '"#Bloco001 Nome 00:00:00 01.001 Capítulo" (cada vídeo é um bloco com capítulos)',
  vitrine: 'Uma foto de capa com "Categoria:" abre cada minicurso',
  secoes: 'Uma mensagem de texto "MÓDULO ..." abre cada módulo',
} as const
export type Padrao = keyof typeof PADROES
export const ehPadrao = (p: unknown): p is Padrao => typeof p === 'string' && Object.hasOwn(PADROES, p)

const semTag = (s: string) => s.replace(/^#\S+\s+/, '').trim()
/** "00:00:00 01.001 Boas-vindas 00:05:43 01.003 Liberação" → capítulos, um por linha. */
export const capitulos = (s: string) => [...s.matchAll(/(\d{2}:\d{2}:\d{2})\s+(.+?)(?=\s+\d{2}:\d{2}:\d{2}\s|$)/gs)].map(m => `${m[1]} ${m[2].trim()}`)

type Lido = { materia: string; aula: string; tipo?: string; junta?: boolean; markdown?: string }
/** Lê a legenda de um vídeo pelo padrão do canal (o mesmo código do app Trilhas). junta = vídeos seguidos com o mesmo título viram uma aula. */
export function lerVideo(padrao: Padrao, leg: string, arquivo: string, materiaAtual?: string): Lido {
  const s = semTag(leg)
  if (padrao === 'medcel') {
    const p = /^(.*?)\s*=([^=]+?)\s*==(.+)$/s.exec(s)
    const [tipo, secao] = (p?.[1] ?? s.split(/\n=/)[0]).split(/\n+/).map(x => x.trim())
    if (p) return { tipo, materia: p[2].trim().replace(/\s+\d+$/, ''), aula: p[3].trim(), junta: true }
    const q = /\n=\s*(?:\d+\.\s*)?(.+)$/s.exec(s)
    if (q && secao) {
      const [, esp, tema] = /^(\S+?[a-zà-ú])([A-ZÀ-Ú].*)$/s.exec(q[1].trim()) ?? [, '', q[1].trim()]
      return { tipo, materia: secao.replace(/^\d+-/, ''), aula: esp ? `${esp}: ${tema}` : tema, junta: true }
    }
  }
  if (padrao === 'pasta') {
    const t = s.replace(/\s+/g, ' ')
    const partes = t.split(/ -(?=\S)/).map(x => x.replace(/\s*(?:Be\s+)?@\w+$/, '').trim())
    if (partes.length >= 3 && /^Aula\b/.test(partes.at(-1)!)) return { materia: partes.at(-2)!, aula: partes.at(-1)! }
    if (partes.length >= 2) return { materia: partes.at(-1)!, aula: partes.slice(0, -1).join(' -') }
  }
  if (padrao === 'partes') {
    const p = /^(\d+\.\s*Aula)\s+(.+?)\s*=(.+)$/s.exec(s)
    if (p) return { tipo: p[1], materia: 'Aulas', aula: `${p[2].trim()}: ${p[3].replace(/^\d+\.\s*/, '').trim()}`, junta: true }
  }
  if (padrao === 'pf') {
    const [esq, dir] = s.split(/\s=/)
    if (dir) return { materia: dir.replace(/_/g, ' ').replace(/\s+/g, ' ').trim(), aula: esq.split(/\s/)[0].replace(/_/g, ' ').trim() }
  }
  if (padrao === 'arquivo') {
    const [, n, nome] = /^(\d+)_(.+)$/.exec(arquivo.split('/').at(-1)!.replace(/\.\w+$/, '')) ?? []
    if (n) return { materia: `Módulo ${n}: ${nome.replace(/_/g, ' ')}`, aula: s.replace(/\.mp4$/i, '') }
  }
  if (padrao === 'blocos') {
    const n = Number(/^#Bloco0*(\d+)/.exec(leg)?.[1])
    const primeiro = /\d{2}:\d{2}:\d{2}\s+(?:\d+\.\d+\s+)?(.+?)(?=\s+\d{2}:\d{2}:\d{2}|$)/s.exec(s)?.[1]
    if (n) return { materia: 'Aulas', aula: `Bloco ${n}${primeiro ? `: ${primeiro.trim()}` : ''}`, markdown: capitulos(s).join('\n') }
  }
  return { materia: materiaAtual ?? 'Aulas', aula: s.split('\n')[0].trim() || arquivo.replace(/\.\w+$/, '') || 'Aula' }
}

const tipoDoAnexo = (m: Mensagem): FonteImp['tipo'] => /pdf/i.test(m.mime) || /\.pdf$/i.test(m.arquivo) ? 'pdf' : /^audio\//i.test(m.mime) ? 'audio' : 'link'
const linkDe = (canal: string, id: number) => `https://t.me/c/${canal.replace(/^-100/, '')}/${id}`

/** Mensagens do canal (em ordem) → curso: matérias viram módulos, vídeos viram aulas (ou partes de uma aula), arquivos vão para a aula anterior. */
export function montarCurso(o: { canal: string; titulo: string; padrao: Padrao; matiz: number }, msgs: Mensagem[]): CursoImp {
  type A = { titulo: string; texto: string; fontes: FonteImp[] }
  const materias = new Map<string, A[]>()
  const materia = (nome: string) => { if (!materias.has(nome)) materias.set(nome, []); return materias.get(nome)! }
  let ultima: A | null = null, atual: string | undefined
  for (const m of msgs) {
    const leg = m.leg ?? ''
    if (o.padrao === 'vitrine' && m.foto && /Categoria:/.test(leg)) { atual = leg.split(/\s*Categoria:/)[0].replace(/\s+/g, ' ').trim().slice(0, 200); materia(atual); continue }
    if (o.padrao === 'secoes' && !m.arquivo && !m.video && /^M[ÓO]DULO\b/i.test(leg.trim())) { atual = leg.trim().split('\n')[0].slice(0, 200); continue }
    if (!m.video) {
      if ((m.arquivo || m.mime) && ultima) ultima.fontes.push({ tipo: tipoDoAnexo(m), professor: null, titulo: (m.arquivo || semTag(leg).split('\n')[0] || 'Arquivo').slice(0, 300), url: linkDe(o.canal, m.id), ref: null, duracao: null, paginas: null })
      else if (leg && o.padrao === 'blocos' && ultima) ultima.texto += (ultima.texto ? '\n' : '') + capitulos(leg).join('\n')
      continue
    }
    const p = lerVideo(o.padrao, leg, m.arquivo, atual)
    const lista = materia(p.materia.slice(0, 200))
    let aula = lista.at(-1)
    if (!p.junta || aula?.titulo !== p.aula.slice(0, 200)) lista.push(aula = { titulo: p.aula.slice(0, 200), texto: p.markdown ?? '', fontes: [] })
    aula!.fontes.push({ tipo: 'telegram', professor: null, titulo: (p.tipo || (aula!.fontes.length ? `Parte ${aula!.fontes.length + 1}` : null))?.slice(0, 300) ?? null, url: linkDe(o.canal, m.id), ref: `${o.canal}/${m.id}`, duracao: m.dur && m.dur > 0 ? Math.round(m.dur) : null, paginas: null })
    ultima = aula!
  }
  const cheias = [...materias.entries()].filter(([, as]) => as.length)
  const umaSo = cheias.length === 1 && cheias[0][0] === 'Aulas'
  return {
    origem: `telegram:${o.canal}`, titulo: o.titulo.slice(0, 200), descricao: null, matiz: o.matiz, fases: [],
    modulos: umaSo ? [] : cheias.map(([nome], i) => ({ chave: `m${i}`, titulo: nome, fase: null })),
    aulas: cheias.flatMap(([, as], i) => as.map((a, k) => ({ chave: `m${i}/${k}`, modulo: umaSo ? null : `m${i}`, titulo: a.titulo, texto: a.texto || null, fontes: a.fontes }))),
  }
}

/** Amostra de legendas para o Gemini sugerir o padrão (só legendas de vídeos e capas; nada da conta). */
export function amostraDeLegendas(msgs: Mensagem[], n = 25) {
  return msgs.filter(m => (m.video || m.foto) && m.leg.trim()).slice(0, n).map(m => `${m.video ? 'VÍDEO' : 'FOTO'}${m.arquivo ? ` [arquivo: ${m.arquivo}]` : ''}: ${m.leg.replace(/\s+/g, ' ').slice(0, 300)}`)
}
export function pedidoPadrao(amostra: string[]) {
  if (!amostra.length) throw new Error('O canal não tem vídeos com legenda para analisar.')
  return `Estas são as legendas das primeiras mensagens de um canal do Telegram com videoaulas. Escolha qual padrão de leitura das legendas organiza melhor o curso em módulos e aulas.
Padrões:
${Object.entries(PADROES).map(([k, v]) => `- ${k}: ${v}`).join('\n')}
Responda só um objeto JSON {"padrao": "<um dos nomes acima>", "porque": "<uma frase em português>"}.

Legendas:
${amostra.join('\n')}`
}
export function lerPadrao(r: unknown): { padrao: Padrao; porque: string } {
  const o = r as { padrao?: unknown; porque?: unknown } | null
  const padrao = typeof o?.padrao === 'string' ? o.padrao.trim().toLowerCase() : ''
  if (!ehPadrao(padrao)) throw new Error('O Gemini não escolheu um padrão conhecido. Escolha à mão.')
  return { padrao, porque: typeof o?.porque === 'string' ? o.porque.slice(0, 300) : '' }
}
