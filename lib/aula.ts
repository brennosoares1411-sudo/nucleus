// Teclado · a aula: o que se pede ao Gemini, como a resposta vira batidas e notas, e o que cada passo toca.
// Vai para a IA só o link público do vídeo, título, artista, acordes e a pergunta que você escreve. Puro: node lib/aula.check.ts
import { tomValido } from './estudio.ts'
import { acordeEm, facil as acordeFacil, lerCifra, melodiaValida, toques, type Evento, type Nota, type Toque, type Trecho } from './teclado.ts'
import { escreverAcorde, lerAcorde, NOTA_PT, nomeDe, notasDe } from './teoria.ts'

export type Passo = 0 | 1 | 2
export const PASSOS = ['Acordes', 'Melodia', 'Juntas'] as const
const CHAVES = ['acordes', 'melodia', 'juntas'] as const
export type Explica = { titulo: string; ritmo: string; dedos: string; trava: string }
/** `batidas` 0 = ainda não lida. `tempos`: o segundo do vídeo em que entra cada acorde da parte. */
export type ParteAula = { nome: string; t0: number; t1: number; bpm: number | null; batidas: number; tempos: number[]; exato: boolean; textos: Partial<Record<typeof CHAVES[number], Explica>> }
export type Fonte = 'tutorial' | 'acompanhamento' | 'original' | 'cifra'
export type Aula = { versao: 1; fonte: Fonte; video: string | null; partes: ParteAula[] }

const num = (v: unknown) => typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.replace(',', '.')) : NaN
const frase = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
const bpmBom = (v: unknown) => { const b = num(v); return b >= 40 && b <= 220 ? Math.round(b) : null }
const nomeLimpo = (v: unknown) => frase(v, 40).replace(/[#[\]]/g, '').trim()

function explica(v: unknown): Explica | null {
  const o = v as Record<string, unknown> | null
  if (!o || typeof o !== 'object') return null
  const e = { titulo: frase(o.titulo, 120), ritmo: frase(o.ritmo, 500), dedos: frase(o.dedos, 500), trava: frase(o.trava, 500) }
  return e.ritmo || e.dedos || e.trava ? e : null
}
const lerTextos = (v: unknown) => Object.fromEntries(CHAVES.flatMap(k => { const e = explica((v as Record<string, unknown> | null)?.[k]); return e ? [[k, e]] : [] })) as ParteAula['textos']

/** A aula como está no banco, limpa. */
export function aulaValida(v: unknown): Aula | null {
  const o = v as { fonte?: unknown; video?: unknown; partes?: unknown } | null
  if (!o || typeof o !== 'object' || !Array.isArray(o.partes)) return null
  const partes = (o.partes as Record<string, unknown>[]).slice(0, 40).flatMap((p): ParteAula[] => {
    const nome = nomeLimpo(p?.nome), t0 = num(p?.t0), t1 = num(p?.t1)
    if (!nome) return []
    return [{ nome, t0: t0 >= 0 ? t0 : 0, t1: t1 >= 0 ? t1 : 0, bpm: bpmBom(p.bpm), batidas: num(p.batidas) > 0 ? num(p.batidas) : 0, tempos: Array.isArray(p.tempos) ? p.tempos.map(num).filter(Number.isFinite) : [], exato: p.exato === true, textos: lerTextos(p.textos) }]
  })
  const fonte = (['tutorial', 'acompanhamento', 'original', 'cifra'] as const).find(f => f === o.fonte) ?? 'cifra'
  return { versao: 1, fonte, video: typeof o.video === 'string' && /^[\w-]{6,20}$/.test(o.video) ? o.video : null, partes }
}
/** "1:30" → 90, "1:02:03.5" → 3723.5; número solto já são segundos. */
export function segundos(v: unknown): number {
  const m = typeof v === 'string' ? v.trim().replace(',', '.').match(/^(?:(\d+):)?(\d{1,3}):(\d{1,2}(?:\.\d+)?)$/) : null
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : num(v)
}
const relogio = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
export const textoDe = (p: ParteAula | undefined, passo: Passo) => p?.textos[CHAVES[passo]] ?? null

// ---------- pedidos ----------
export function pedidoEstrutura(titulo: string, duracao: number | null) {
  return `Assista a este vídeo do YouTube ("${titulo.slice(0, 160)}"${duracao ? `, duração ${relogio(duracao)}` : ''}). Ele vai virar uma aula de teclado para iniciante.
1. Diga a música e o artista original dela (não o canal).
2. "tipo": "tutorial" se alguém ensina a tocar no piano ou teclado; "acompanhamento" se só mostra piano, cifra ou partitura; "original" se é a gravação da música.
3. Tom (cifra americana), BPM e tempos por compasso.
4. Divida em até 8 partes na ordem da música, sem repetir a que volta igual. Para cada uma, o momento do vídeo, em minutos e segundos ("1:05"), em que ela COMEÇA e TERMINA de ser tocada sem parar (num tutorial, escolha a vez em que a pessoa toca a parte inteira, não a hora em que só fala). Cada parte tem de 5 a 80 segundos e fica dentro da duração do vídeo.
Responda só JSON: {"titulo":"","artista":"","tipo":"tutorial","tom":"C","bpm":90,"compasso":4,"duracao":"3:45","partes":[{"nome":"Verso","inicio":"0:12","fim":"0:40"}]}`
}
export type Estrutura = { titulo: string; artista: string; fonte: Fonte; tom: string | null; bpm: number; compasso: number; partes: ParteAula[] }
/** Nomes sem repetir: Verso, Refrão, Refrão 2. */
export function nomesUnicos(ns: string[]): string[] {
  const usados = new Set<string>()
  return ns.map(n => { let x = n, k = 2; while (usados.has(x.toLowerCase())) x = `${n} ${k++}`; usados.add(x.toLowerCase()); return x })
}
export function lerEstrutura(r: unknown, tituloVideo: string, duracao: number | null = null): Estrutura | null {
  const o = r as Record<string, unknown> | null
  if (!o || !Array.isArray(o.partes)) return null
  const dita = segundos(o.duracao), fimVideo = duracao ?? (dita > 0 ? dita : Infinity) // um trecho que começa depois do fim faz o Gemini recusar o pedido
  const ps = (o.partes as Record<string, unknown>[]).slice(0, 8).flatMap(p => {
    const t0 = segundos(p?.inicio), t1 = Math.min(segundos(p?.fim), fimVideo)
    return t0 >= 0 && t1 - t0 >= 3 && t1 < 4 * 3600 ? [{ nome: nomeLimpo(p.nome) || 'Parte', t0: Math.round(t0 * 10) / 10, t1: Math.round(Math.min(t1, t0 + 90) * 10) / 10 }] : []
  })
  if (!ps.length) return null
  const nomes = nomesUnicos(ps.map(p => p.nome)), c = num(o.compasso)
  return {
    titulo: frase(o.titulo, 120) || frase(tituloVideo, 120) || 'Música', artista: frase(o.artista, 120), fonte: (['tutorial', 'acompanhamento', 'original'] as const).find(f => f === o.tipo) ?? 'tutorial',
    tom: tomValido(o.tom), bpm: bpmBom(o.bpm) ?? 90, compasso: [2, 3, 4, 6].includes(c) ? c : 4,
    partes: ps.map((p, i) => ({ ...p, nome: nomes[i], bpm: null, batidas: 0, tempos: [], exato: false, textos: {} })),
  }
}

const TEXTOS = `"textos": três explicações para quem está começando, em português do Brasil, simples e concretas, falando DESTA parte: "acordes" (mão esquerda), "melodia" (mão direita) e "juntas". Em cada uma: "titulo" (uma frase curta do que fazer), "ritmo" (quando tocar, contado em 1 2 3 4), "dedos" (onde pôr a mão e que dedo em que tecla, com nomes Dó Ré Mi) e "trava" (o erro mais comum aqui e o truque para passar). Até 3 frases em cada campo. Não explique teoria. Não escreva a letra da música.`
export function pedidoParte(m: { titulo: string; artista: string | null; tom: string | null; bpm: number; compasso: number; fonte: Fonte }, p: { nome: string; t0: number; t1: number }, inteiro = false) {
  return `${inteiro ? `Deste vídeo, olhe SÓ o trecho de ${relogio(p.t0)} a ${relogio(p.t1)} (${p.nome}); ignore o resto. A` : `Este é um trecho (${p.nome}) de um vídeo da`} música "${m.titulo.slice(0, 120)}"${m.artista ? ` de ${m.artista.slice(0, 120)}` : ''}. O trecho tem ${Math.round((p.t1 - p.t0) * 10) / 10} segundos. Tom ${m.tom ?? 'desconhecido'}, cerca de ${Math.round(m.bpm)} BPM, ${m.compasso} tempos por compasso.
Olhe as mãos, as teclas ou a tela e ouça o som para transcrever. Todos os tempos "t" são em segundos contados do COMEÇO DESTE TRECHO (${inteiro ? `${relogio(p.t0)} do vídeo` : 'o começo'} é 0).
"bpm": o andamento em que ele é tocado aqui.
"acordes": cada troca de acorde, na ordem, em cifra americana simples (C, Am, F7M, G/B).
"melodia": ${m.fonte === 'original' ? 'a linha da voz, para tocar com a mão direita' : 'as notas da melodia (mão direita)'}, uma de cada vez: "t" início, "d" duração em segundos, "n" número MIDI (60 = Dó central).
"esquerda": ${m.fonte === 'original' ? 'deixe []' : 'as notas da mão esquerda, no mesmo formato; [] se ela não toca ou não dá para ver'}.
Não invente: se não der para ouvir a melodia, devolva [].
${TEXTOS}
Responda só JSON: {"bpm":90,"acordes":[{"t":0,"acorde":"C"}],"melodia":[{"t":0,"d":0.5,"n":67}],"esquerda":[],"textos":{"acordes":{"titulo":"","ritmo":"","dedos":"","trava":""},"melodia":{"titulo":"","ritmo":"","dedos":"","trava":""},"juntas":{"titulo":"","ritmo":"","dedos":"","trava":""}}}`
}
const notasTexto = (ns: Nota[]) => ns.slice(0, 60).map(n => `${NOTA_PT[n.n % 12]}${n.d >= 1.5 ? ' (longa)' : ''}`).join(' ')
export type Contexto = { titulo: string; artista: string | null; tom: string | null; compasso: number; nome: string; acordes: { acorde: string; d: number }[]; melodia: Nota[] }
const contexto = (c: Contexto) => `Música "${c.titulo.slice(0, 120)}"${c.artista ? ` de ${c.artista.slice(0, 120)}` : ''}, tom ${c.tom ?? 'desconhecido'}, ${c.compasso} tempos por compasso. Parte: ${c.nome}.
Acordes e quantos tempos dura cada um: ${c.acordes.slice(0, 48).map(a => `${a.acorde} (${a.d})`).join(', ')}.
${c.melodia.length ? `Melodia: ${notasTexto(c.melodia)}.` : 'Ainda não há melodia.'}`
export const pedidoExplicar = (c: Contexto) => `Você ensina teclado a um iniciante brasileiro.\n${contexto(c)}\nEscreva ${TEXTOS}\nResponda só JSON: {"textos":{"acordes":{"titulo":"","ritmo":"","dedos":"","trava":""},"melodia":{...},"juntas":{...}}}`
export const lerExplicar = (r: unknown) => lerTextos((r as { textos?: unknown } | null)?.textos)
export const pedidoPergunta = (c: Contexto, passo: Passo, pergunta: string) => `Você ensina teclado a um iniciante brasileiro. Ele está praticando: ${PASSOS[passo].toLowerCase()}.
${contexto(c)}
Pergunta dele: "${pergunta.slice(0, 500)}"
Responda em até 4 frases simples e concretas, com nomes Dó Ré Mi. Se ajudar ver no teclado, dê em "teclas" os números MIDI (48 a 84, até 8).
Responda só JSON: {"resposta":"","teclas":[]}`
export function lerResposta(r: unknown): { resposta: string; teclas: number[] } | null {
  const o = r as { resposta?: unknown; teclas?: unknown } | null, resposta = frase(o?.resposta, 1200)
  return resposta ? { resposta, teclas: (Array.isArray(o?.teclas) ? o.teclas : []).map(num).filter(n => Number.isInteger(n) && n >= 24 && n <= 96).slice(0, 8) } : null
}

// ---------- segundos do vídeo e batidas ----------
/** Pontos (batida, segundo) de uma parte: um por acorde e o fim. */
export function marcasDe(p: Pick<ParteAula, 't0' | 't1' | 'tempos'>, ev: Evento[], tr: { ini: number; fim: number }): [number, number][] {
  const da = ev.filter(e => e.b >= tr.ini && e.b < tr.fim)
  const pts: [number, number][] = da.length === p.tempos.length && da.length ? da.map((e, i) => [e.b, p.tempos[i]]) : [[tr.ini, p.t0]]
  const [bu, tu] = pts[pts.length - 1]
  return [...pts, [tr.fim, Math.max(tu + (tr.fim - bu) * .2, p.t1)]]
}
const entre = (m: [number, number][], x: number, de: 0 | 1) => {
  const para = 1 - de as 0 | 1
  if (m.length < 2) return m[0]?.[para] ?? 0
  let i = 0
  while (i < m.length - 2 && m[i + 1][de] <= x) i++
  const a = m[i], b = m[i + 1], v = b[de] - a[de]
  return v > 0 ? a[para] + (x - a[de]) / v * (b[para] - a[para]) : a[para]
}
export const segundoEm = (m: [number, number][], b: number) => entre(m, b, 0)
export const batidaEm = (m: [number, number][], t: number) => entre(m, t, 1)

type Crua = { t: number; d: number; n: number }
const cruas = (v: unknown, desloca: number, dur: number): Crua[] => (Array.isArray(v) ? v : []).slice(0, 900).flatMap(x => {
  const t = num(x?.t) - desloca, d = num(x?.d), n = Math.round(num(x?.n))
  return t >= -.05 && t < dur && d > 0 && d < 30 && n >= 24 && n <= 96 ? [{ t: Math.max(0, t), d, n }] : []
}).sort((a, b) => a.t - b.t || a.n - b.n)
const meio = (x: number) => { const r = Math.round(x); return Math.abs(x - r) <= .3 && r > 0 ? r : Math.max(.5, Math.round(x * 2) / 2) }
const emBatidas = (ns: Crua[], m: [number, number][], t0: number) => melodiaValida(ns.map(x => { const b = batidaEm(m, t0 + x.t); return { b: Math.max(0, b), d: Math.max(.25, batidaEm(m, t0 + x.t + x.d) - b), n: x.n } }))
/** Uma nota por vez: a mais aguda de cada começo, sem passar por cima da próxima. */
export function umaPorVez(ns: Nota[]): Nota[] {
  const por = new Map<number, Nota>()
  for (const n of ns) if ((por.get(n.b)?.n ?? 0) < n.n) por.set(n.b, n)
  const l = [...por.values()].sort((a, b) => a.b - b.b)
  return l.map((n, i) => ({ ...n, d: Math.max(.25, Math.min(n.d, (l[i + 1]?.b ?? Infinity) - n.b)) }))
}

export type ParteLida = { acordes: string[]; duracoes: number[]; tempos: number[]; melodia: Nota[]; esquerda: Nota[]; batidas: number; bpm: number; textos: ParteAula['textos'] }
/** Resposta da leitura de uma parte → acordes com duração, notas em batidas (do começo da parte) e textos. */
export function lerParteIA(r: unknown, p: { t0: number; t1: number }, bpmMusica: number, compasso: number): ParteLida | null {
  const o = r as Record<string, unknown> | null
  if (!o || !Array.isArray(o.acordes)) return null
  const dur = p.t1 - p.t0, bpm = bpmBom(o.bpm) ?? bpmMusica
  const todos = (o.acordes as { t?: unknown; acorde?: unknown }[]).slice(0, 120).flatMap(a => { const c = lerAcorde(String(a?.acorde ?? '').trim()), t = num(a?.t); return c && t >= 0 ? [{ t, c: escreverAcorde(c) }] : [] }).sort((a, b) => a.t - b.t)
  if (!todos.length) return null
  // às vezes a IA conta do começo do vídeo, não do trecho
  const desloca = p.t0 > 2 && todos[0].t >= p.t0 - 2 && todos[todos.length - 1].t > dur ? p.t0 : 0
  const ac = todos.map(a => ({ ...a, t: Math.max(0, a.t - desloca) })).filter((a, i, l) => a.t < dur && (!i || a.c !== l[i - 1].c && a.t - l[i - 1].t > .2))
  if (!ac.length) return null
  const s = 60 / bpm, duracoes = ac.map((a, i) => i + 1 < ac.length ? Math.min(32, meio((ac[i + 1].t - a.t) / s)) : Math.max(compasso, Math.min(compasso * 2, meio((dur - a.t) / s))))
  const tempos = ac.map(a => p.t0 + a.t), mel = cruas(o.melodia, desloca, dur), esq = cruas(o.esquerda, desloca, dur)
  // notas antes do primeiro acorde (a entrada): ele começa um compasso antes para elas caberem
  const antes = mel.length && mel[0].t < ac[0].t - s * .4 ? Math.min(compasso, Math.ceil((ac[0].t - mel[0].t) / s / compasso) * compasso) : 0
  if (antes) { duracoes[0] += antes; tempos[0] = Math.max(0, tempos[0] - antes * s) }
  let b = 0
  const ev = ac.map((a, k) => { const e = { b, d: duracoes[k], acorde: a.c, k }; b += duracoes[k]; return e })
  const m = marcasDe({ t0: p.t0, t1: tempos[tempos.length - 1] + duracoes[duracoes.length - 1] * s, tempos }, ev, { ini: 0, fim: b })
  const dentro = (n: Nota) => n.b < b
  return { acordes: ac.map(a => a.c), duracoes, tempos: tempos.map(t => Math.round(t * 100) / 100), melodia: umaPorVez(emBatidas(mel, m, p.t0)).filter(dentro), esquerda: emBatidas(esq, m, p.t0).filter(dentro), batidas: b, bpm, textos: lerTextos(o.textos) }
}

type Banco = { letra: string; duracoes: number[]; melodia: Nota[]; esquerda: Nota[] }
/** Põe (ou troca) uma parte lida no lugar certo da cifra e empurra as notas do que vem depois. */
export function encaixarParte(m: Banco, nomes: string[], i: number, l: Pick<ParteLida, 'acordes' | 'duracoes' | 'melodia' | 'esquerda' | 'batidas'>): Banco {
  let k = 0, b = 0
  const blocos = m.letra.split(/^(?=#\s)/m).filter(x => x.trim()).map(texto => {
    const n = lerCifra(texto).acordes.length, dur = m.duracoes.slice(k, k + n), ini = b
    k += n; b += dur.reduce((s, d) => s + d, 0)
    return { nome: texto.match(/^#\s*(.+)/)?.[1].trim() ?? '', texto: texto.trim(), dur, ini, fim: b }
  })
  const linhas: string[] = []
  for (let x = 0; x < l.acordes.length; x += 4) linhas.push(l.acordes.slice(x, x + 4).map(a => `[${a}]`).join('  '))
  const novo = { nome: nomes[i], texto: `# ${nomes[i]}\n${linhas.join('\n')}`, dur: l.duracoes }
  let onde = blocos.findIndex(x => x.nome === nomes[i])
  const troca = onde >= 0
  if (!troca) { onde = blocos.findIndex(x => nomes.indexOf(x.nome) > i); if (onde < 0) onde = blocos.length }
  const ini = troca ? blocos[onde].ini : blocos[onde]?.ini ?? b, fim = troca ? blocos[onde].fim : ini, salto = l.batidas - (fim - ini)
  const notas = (v: Nota[], da: Nota[]) => melodiaValida([...v.filter(n => n.b < ini), ...da.map(n => ({ ...n, b: n.b + ini })), ...v.filter(n => n.b >= fim).map(n => ({ ...n, b: n.b + salto }))])
  const todos = [...blocos.slice(0, onde), novo, ...blocos.slice(onde + (troca ? 1 : 0))]
  return { letra: todos.map(x => x.texto).join('\n\n'), duracoes: todos.flatMap(x => x.dur), melodia: notas(m.melodia, l.melodia), esquerda: notas(m.esquerda, l.esquerda) }
}

/** Troca só o k-ésimo acorde da cifra. */
export function trocarAcordeNaLetra(letra: string, k: number, novo: string): string {
  let i = -1
  return letra.split('\n').map(l => /^\s*#/.test(l) ? l : l.replace(/\[([^\]]+)\]/g, (tudo, a: string) => lerAcorde(a) && ++i === k ? `[${novo}]` : tudo)).join('\n')
}

// ---------- o que toca em cada passo ----------
/** Versão fácil da melodia: uma nota por tempo. */
export function melodiaFacil(mel: Nota[]): Nota[] {
  const por = new Map<number, Nota[]>()
  for (const n of mel) por.set(Math.floor(n.b), [...(por.get(Math.floor(n.b)) ?? []), n])
  const l = [...por.values()].map(g => g.find(n => Number.isInteger(n.b)) ?? g.reduce((a, b) => b.d > a.d ? b : a))
  return l.map((n, i) => ({ ...n, d: Math.max(n.d, Math.min(1, (l[i + 1]?.b ?? n.b + 1) - n.b)) }))
}
const BRANCAS = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]
const casa = (n: number) => Math.floor(n / 12) * 7 + BRANCAS[n % 12]
/** Dedos da mão direita: cinco teclas brancas por posição; a mão só anda quando a nota sai dela. */
export function dedosDaMelodia(ns: Nota[]): number[] {
  let base: number | null = null
  return ns.map((n, i) => {
    const c = casa(n.n)
    if (base == null || c < base || c > base + 4) {
      let lo = c, hi = c
      for (const x of ns.slice(i + 1)) { const y = casa(x.n), a = Math.min(lo, y), z = Math.max(hi, y); if (z - a > 4) break; lo = a; hi = z }
      base = lo
    }
    return n.dedo ?? c - base + 1
  })
}
export type Musica = { ev: Evento[]; melodia: Nota[]; esquerda: Nota[]; compasso: number }
export function notasDoPasso(m: Musica, tr: Trecho, passo: Passo, facil: boolean, transp: number): Toque[] {
  const na = (b: number) => b >= tr.ini && b < tr.fim, o = { arpejo: false, comAcordes: true, transp, facil, porCompasso: m.compasso } as const
  if (!m.melodia.length && !m.esquerda.length) return toques(m.ev, [], { ...o, modo: 'acordes', nivel: facil ? 1 : 2 }).filter(t => na(t.b))
  const out: Toque[] = [], esq = facil ? [] : m.esquerda.filter(n => na(n.b))
  if (passo !== 1) out.push(...(esq.length ? esq.map(n => ({ b: n.b, d: n.d, n: n.n + transp, mao: 'e' as const, v: .5 })) : toques(m.ev, [], { ...o, modo: 'melodia', nivel: 1 }).filter(t => na(t.b))))
  if (passo !== 0) { const mel = m.melodia.filter(n => na(n.b)), ns = facil ? melodiaFacil(mel) : mel, d = dedosDaMelodia(ns); out.push(...ns.map((n, i) => ({ b: n.b, d: Math.min(n.d, tr.fim - n.b), n: n.n + transp, mao: 'd' as const, v: .75, dedo: d[i] }))) }
  return out.sort((a, b) => a.b - b.b || a.n - b.n)
}
/** "Conte assim": os tempos do compasso de agora e em quais cada mão entra. */
export function contagem(ts: Toque[], ini: number, agora: number, compasso: number): { r: string; e: boolean; d: boolean }[] {
  const c = ini + Math.floor((agora - ini) / compasso + 1e-6) * compasso, ns = ts.filter(t => t.b >= c && t.b < c + compasso), meia = ns.some(t => t.b % 1 !== 0)
  return Array.from({ length: compasso * (meia ? 2 : 1) }, (_, i) => { const p = meia ? .5 : 1, q = i * p, tem = (m: 'd' | 'e') => ns.some(t => t.mao === m && t.b >= c + q && t.b < c + q + p); return { r: q % 1 ? 'e' : String(q + 1), e: tem('e'), d: tem('d') } })
}

const lista = (ns: string[]) => ns.length < 2 ? ns.join('') : `${ns.slice(0, -1).join(', ')} e ${ns[ns.length - 1]}`
/** Explicação feita sem IA, das próprias notas. */
export function explicacaoBase(passo: Passo, nome: string, ev: Evento[], ts: Toque[], temMelodia: boolean): Explica {
  const prim = ts.filter(t => t.b === ts[0]?.b && t.mao === (passo === 1 ? 'd' : ts[0].mao)), d = [...new Set(ev.map(e => e.d))]
  const pos = prim.length ? `Comece com ${lista(prim.map(t => `${t.dedo ? `dedo ${t.dedo} no ` : ''}${NOTA_PT[t.n % 12]}`))}.` : ''
  const ritmo = d.length === 1 ? `Cada acorde dura ${d[0]} tempos. Toque no 1 e segure até trocar.` : `Os acordes duram de ${Math.min(...d)} a ${Math.max(...d)} tempos. Toque na entrada de cada um e segure até o próximo.`
  let pior = 0, par = ''
  for (let i = 1; i < ev.length; i++) { const a = lerAcorde(ev[i - 1].acorde), b = lerAcorde(ev[i].acorde); if (!a || !b) continue; const x = notasDe(a), novas = notasDe(b).filter(n => !x.includes(n)).length; if (novas > pior) { pior = novas; par = `${ev[i - 1].acorde} para ${ev[i].acorde}` } }
  if (passo === 1) return { titulo: `A melodia: ${nome}`, ritmo: 'Conte junto com os números acima. A tecla mais fraca é a próxima.', dedos: `${pos} Deixe os outros dedos caírem nas teclas vizinhas.`, trava: 'Não corra nas notas longas: conte o tempo inteiro antes de sair delas.' }
  if (passo === 2) return { titulo: 'As duas mãos', ritmo: 'O acorde entra junto com a nota que cai no mesmo número. O resto a direita faz sozinha.', dedos: 'Ponha a esquerda no acorde antes de pensar na melodia.', trava: 'Se embolar, pare no ponto em que as mãos se encontram e repita só ele, devagar.' }
  return { titulo: `Os acordes: ${nome}`, ritmo, dedos: `${pos}${temMelodia ? ' É a mão esquerda.' : ''}`, trava: par ? `A troca de ${par} é a que mais mexe a mão. Treine só ela algumas vezes.` : 'O acorde é o mesmo o tempo todo: cuide só do ritmo.' }
}

// ---------- ouvir com precisão (Basic Pitch) ----------
export type NotaOuvida = { t: number; d: number; n: number; v: number }
/** Notas ouvidas (segundos do vídeo) → as duas mãos em batidas e os acordes que não batem com o som. */
export function corrigirPeloSom(ouvidas: NotaOuvida[], marcas: [number, number][], ev: Evento[], tr: { ini: number; fim: number }): { melodia: Nota[]; esquerda: Nota[]; acordes: { k: number; acorde: string }[] } {
  const forte = Math.max(...ouvidas.map(o => o.v), 0) * .3, bons = ouvidas.filter(o => o.v >= forte && o.d >= .06 && o.n >= 28 && o.n <= 96)
  const ns = melodiaValida(bons.map(o => { const b = batidaEm(marcas, o.t); return { b: Math.max(tr.ini, b), d: Math.max(.25, batidaEm(marcas, o.t + o.d) - b), n: o.n } })).filter(n => n.b >= tr.ini && n.b < tr.fim)
  const m = [...new Map(ns.map(n => [`${n.b}:${n.n}`, n])).values()]
  // onde acaba a esquerda e começa a direita: duas médias, sem sair do meio do teclado
  let corte = 60
  for (let i = 0; i < 8; i++) { const g = m.filter(n => n.n < corte), a = m.filter(n => n.n >= corte); if (!g.length || !a.length) break; const md = (l: Nota[]) => l.reduce((s, n) => s + n.n, 0) / l.length; corte = Math.min(65, Math.max(54, (md(g) + md(a)) / 2)) }
  const acordes = ev.filter(e => e.b >= tr.ini && e.b < tr.fim).flatMap(e => {
    const peso = Array(12).fill(0) as number[], da = m.filter(n => n.b < e.b + e.d && n.b + n.d > e.b)
    for (const n of da) peso[n.n % 12] += Math.min(n.b + n.d, e.b + e.d) - Math.max(n.b, e.b)
    const total = peso.reduce((a, b) => a + b, 0), atual = lerAcorde(e.acorde)
    if (total < 1 || !atual) return []
    const baixo = da.reduce((a, n) => Math.min(a, n.n), 999) % 12, nota = (pcs: number[], raiz: number) => pcs.reduce((s, p) => s + peso[p % 12], 0) / total - pcs.filter(p => !peso[p % 12]).length * .15 + (raiz % 12 === baixo ? .12 : 0)
    const eu = nota(notasDe(lerAcorde(acordeFacil(e.acorde))!), atual.raiz)
    let melhor = { v: -9, acorde: '' }
    for (let r = 0; r < 12; r++) for (const menor of [false, true]) { const v = nota([r, r + (menor ? 3 : 4), r + 7], r); if (v > melhor.v) melhor = { v, acorde: nomeDe(r, atual.bemol) + (menor ? 'm' : '') } }
    return melhor.v > eu + .25 ? [{ k: e.k, acorde: melhor.acorde }] : []
  })
  return { melodia: umaPorVez(m.filter(n => n.n >= corte)), esquerda: m.filter(n => n.n < corte), acordes }
}
export const acordeNa = (ev: Evento[], b: number) => ev[Math.max(0, acordeEm(ev, b))] as Evento | undefined
