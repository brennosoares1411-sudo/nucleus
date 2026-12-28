// Simulado do Detran: sorteio, embaralho das alternativas, fila de erros, progresso e chance de passar.
// Puro, para testar com node. As questões ficam em public/detran/questoes.json (n = Banco Nacional, s = Detran-SP, c = criadas).
import { PLACAS } from './detran-placas.ts'

export type Modulo = 1 | 2 | 3 | 4
export type Origem = 'n' | 's' | 'c' | 'p'
/** i: id (a 1ª letra é a origem) · m: tema · d: dificuldade (F, M, D) · q: enunciado · c: certa · e: as 3 erradas · x: explicação · p: placa(s). */
export type Questao = { i: string; m: Modulo; d: string; q: string; c: string; e: string[]; x: string; p?: string }

export const TEMAS: Record<Modulo, string> = { 1: 'Placas, cores e caminhos', 2: 'Escolhas e consequências', 3: 'Na direção da segurança', 4: 'Cuidar, agir e preservar' }
export const MODULOS: Modulo[] = [1, 2, 3, 4]
/** Quantas de cada tema na prova de 30. A divisão oficial não é publicada: é a proporção de cada tema no Banco Nacional. */
export const COTAS: Record<Modulo, number> = { 1: 8, 2: 4, 3: 13, 4: 5 }
export const TOTAL_PROVA = 30, MINIMO = 20, MINUTOS = 60
export const origem = (id: string) => id[0] as Origem
export const SELO: Record<Origem, string> = { n: 'Banco Nacional', s: 'Detran-SP · gabarito não oficial', c: 'Criada para treino', p: 'Placas' }

export const MODOS = { prova: 'Prova', tema: 'Treino por tema', erros: 'Refazer os erros', placas: 'Só placas', banco: 'Percorrer o banco' } as const
export type Modo = keyof typeof MODOS
export type Fonte = 'nacional' | 'extra' | 'tudo'

/** marcada: 0 = a certa, 1 a 3 = a errada (posição em e), null = em branco. */
export type Resposta = { sessao_id: string; ordem: number; questao: string; marcada: number | null; certa: boolean; em: string }
export type Sessao = { id: string; modo: Modo; tema: Modulo | null; iniciado_em: string; terminado_em: string; segundos: number; certas: number; total: number }
export type Pacote = { sessao: Sessao; respostas: Omit<Resposta, 'sessao_id' | 'em'>[] }

// ---------- sorteio ----------
export function sorteador(semente: number) {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function misturar<T>(lista: readonly T[], semente: number): T[] {
  const a = [...lista], r = sorteador(semente)
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
/** A ordem em que as 4 alternativas aparecem: [2, 0, 3, 1] = primeiro a errada 2, depois a certa… */
export const ordemOpcoes = (semente: number, posicao: number) => misturar([0, 1, 2, 3], (semente + Math.imul(posicao + 1, 0x9e3779b1)) >>> 0)
export const textoOpcao = (q: Questao, k: number) => k === 0 ? q.c : q.e[k - 1]

const chave = (q: Questao) => `${q.q}|${q.c}`.toLowerCase()
/** Tira as repetidas (o Banco Nacional traz algumas questões iguais). */
function semRepetir(lista: Questao[]) {
  const v = new Set<string>()
  return lista.filter(q => !v.has(chave(q)) && v.add(chave(q)))
}

/** A prova: 30 do Banco Nacional, com a cota de cada tema, misturadas. */
export function sortearProva(banco: Questao[], semente: number): string[] {
  const oficiais = semRepetir(misturar(banco.filter(q => origem(q.i) === 'n'), semente))
  return misturar(MODULOS.flatMap(m => oficiais.filter(q => q.m === m).slice(0, COTAS[m])), semente + 1).map(q => q.i)
}

const daFonte = (q: Questao, f: Fonte) => f === 'tudo' || (origem(q.i) === 'n') === (f === 'nacional')
/** Treino: primeiro as que você ainda não viu; depois, as vistas. */
export function sortearTreino(banco: Questao[], o: { tema: Modulo | null; fonte: Fonte; n: number; vistas: Set<string>; semente: number }): string[] {
  const l = semRepetir(misturar(banco.filter(q => (!o.tema || q.m === o.tema) && daFonte(q, o.fonte)), o.semente))
  return [...l.filter(q => !o.vistas.has(q.i)), ...l.filter(q => o.vistas.has(q.i))].slice(0, o.n).map(q => q.i)
}

/** As próximas do Banco Nacional, na ordem, que você ainda não respondeu. */
export function proximasDoBanco(banco: Questao[], vistas: Set<string>, n: number) {
  const faltam = banco.filter(q => origem(q.i) === 'n' && !vistas.has(q.i))
  return { ids: faltam.slice(0, n).map(q => q.i), faltam: faltam.length, total: banco.filter(q => origem(q.i) === 'n').length }
}

// ---------- placas ----------
/** Questão de placa pelo id: "p:R-1:n" (vê a placa, escolhe o nome) ou "p:R-1:d" (lê o nome, escolhe a placa). As erradas são sempre as mesmas. */
export function questaoPlaca(id: string): Questao | null {
  const [, cod, tipo] = id.split(':')
  const nome = Object.hasOwn(PLACAS, cod ?? '') ? PLACAS[cod] : null
  if (!nome || (tipo !== 'n' && tipo !== 'd')) return null
  // Erradas parecidas: as vizinhas do mesmo grupo (R ou A).
  const grupo = Object.keys(PLACAS).filter(k => k[0] === cod[0])
  const i = grupo.indexOf(cod)
  const perto = grupo.filter((k, j) => k !== cod && Math.abs(j - i) <= 8)
  const e = misturar(perto, [...id].reduce((s, ch) => Math.imul(s, 31) + ch.charCodeAt(0) | 0, 7)).slice(0, 3)
  const x = `${cod} · ${nome}. Placa de ${cod[0] === 'R' ? 'regulamentação: informa obrigação, proibição ou restrição, e desobedecer é infração' : 'advertência: avisa de um perigo ou condição à frente'}.`
  return tipo === 'n' ? { i: id, m: 1, d: 'F', q: 'O que significa esta placa?', c: nome, e: e.map(k => PLACAS[k]), x, p: cod }
    : { i: id, m: 1, d: 'F', q: `Qual destas placas significa "${nome}"?`, c: cod, e, x }
}
/** Placas só entram no treino quando a imagem existe (comImagem). */
export function sortearPlacas(comImagem: string[], semente: number, n: number, vistas: Set<string>) {
  const r = sorteador(semente)
  const l = misturar(comImagem.filter(k => Object.hasOwn(PLACAS, k)), semente).map(k => `p:${k}:${r() < 0.6 ? 'n' : 'd'}`)
  return [...l.filter(i => !vistas.has(i)), ...l.filter(i => vistas.has(i))].slice(0, n)
}

// ---------- correção e progresso ----------
const cronologica = (rs: Resposta[]) => [...rs].sort((a, b) => a.em < b.em ? -1 : a.em > b.em ? 1 : a.sessao_id < b.sessao_id ? -1 : a.sessao_id > b.sessao_id ? 1 : a.ordem - b.ordem)

/** Fila de erros: a questão entra quando você erra e só sai depois de 2 acertos seguidos. A mais antiga vem primeiro. */
export function filaDeErros(respostas: Resposta[]) {
  const fila = new Map<string, number>() // id → acertos seguidos desde o erro
  for (const r of cronologica(respostas)) {
    if (!r.certa) { fila.delete(r.questao); fila.set(r.questao, 0) }
    else if (fila.has(r.questao)) { const n = fila.get(r.questao)! + 1; if (n >= 2) fila.delete(r.questao); else fila.set(r.questao, n) }
  }
  return [...fila].map(([questao, acertos]) => ({ questao, acertos }))
}

export type PorTema = { m: Modulo; certas: number; total: number }
export function porTema(respostas: Pick<Resposta, 'questao' | 'certa'>[], moduloDe: (id: string) => Modulo | undefined): PorTema[] {
  const t = new Map(MODULOS.map(m => [m, { m, certas: 0, total: 0 }]))
  for (const r of respostas) { const x = t.get(moduloDe(r.questao) as Modulo); if (x) { x.total++; if (r.certa) x.certas++ } }
  return [...t.values()].filter(x => x.total > 0)
}

export const MIN_TEMA = 10
export type Chance = { pronta: false; faltam: { m: Modulo; n: number }[] } | { pronta: true; pct: number; pior: Modulo; acerto: Record<Modulo, number>; media: number }

/**
 * Chance de passar: em cada tema, quanto você acertaria de uma questão sorteada do Banco Nacional.
 * Nas já vistas vale a última resposta; nas novas, o acerto de primeira. Depois, a chance de fazer 20 ou mais com as cotas.
 * Só conta o Banco Nacional e só aparece com 10 questões diferentes por tema.
 */
export function chanceDePassar(respostas: Resposta[], banco: Questao[]): Chance {
  const tam = { 1: 0, 2: 0, 3: 0, 4: 0 } as Record<Modulo, number>, mod = new Map<string, Modulo>()
  for (const q of banco) if (origem(q.i) === 'n') { tam[q.m]++; mod.set(q.i, q.m) }
  const primeira = new Map<string, boolean>(), ultima = new Map<string, boolean>()
  for (const r of cronologica(respostas)) if (mod.has(r.questao)) { if (!primeira.has(r.questao)) primeira.set(r.questao, r.certa); ultima.set(r.questao, r.certa) }
  const conta = (mp: Map<string, boolean>, m: Modulo) => { let n = 0, c = 0; for (const [id, ok] of mp) if (mod.get(id) === m) { n++; if (ok) c++ } return { n, c } }
  const faltam = MODULOS.map(m => ({ m, n: MIN_TEMA - conta(primeira, m).n })).filter(x => x.n > 0)
  if (faltam.length) return { pronta: false, faltam }
  const acerto = {} as Record<Modulo, number>
  for (const m of MODULOS) {
    const p = conta(primeira, m), u = conta(ultima, m)
    acerto[m] = (u.n * (u.c + 1) / (u.n + 2) + (tam[m] - u.n) * (p.c + 1) / (p.n + 2)) / tam[m]
  }
  let dist = [1] // dist[k] = chance de k acertos
  for (const m of MODULOS) for (let j = 0; j < COTAS[m]; j++) {
    const nova = Array<number>(dist.length + 1).fill(0)
    dist.forEach((v, k) => { nova[k] += v * (1 - acerto[m]); nova[k + 1] += v * acerto[m] })
    dist = nova
  }
  const p = dist.slice(MINIMO).reduce((a, b) => a + b, 0)
  const pior = [...MODULOS].sort((a, b) => COTAS[b] * (1 - acerto[b]) - COTAS[a] * (1 - acerto[a]))[0]
  return { pronta: true, pct: Math.min(99, Math.max(1, Math.round(p * 100))), pior, acerto, media: MODULOS.reduce((s, m) => s + COTAS[m] * acerto[m], 0) }
}

// ---------- gravação ----------
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ID_Q = /^([nsc]\d{1,5}|p:[RA]-\d{1,2}[a-e]?:[nd])$/
/** Confere o que veio do aparelho antes de gravar. Os totais são refeitos aqui. */
export function validarPacote(p: unknown): Pacote {
  const { sessao: s, respostas: rs } = (p ?? {}) as Pacote
  const data = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v))
  if (!s || !UUID.test(s.id) || !Object.hasOwn(MODOS, s.modo) || !data(s.iniciado_em) || !data(s.terminado_em) || !Array.isArray(rs) || !rs.length || rs.length > 200) throw new Error('Simulado em formato desconhecido.')
  const respostas = rs.map((r, ordem) => {
    if (!r || !ID_Q.test(r.questao) || !(r.marcada === null || [0, 1, 2, 3].includes(r.marcada))) throw new Error('Resposta em formato desconhecido.')
    return { ordem, questao: r.questao, marcada: r.marcada, certa: r.marcada === 0 }
  })
  return {
    sessao: {
      id: s.id, modo: s.modo, tema: MODULOS.includes(s.tema as Modulo) ? s.tema : null, iniciado_em: new Date(s.iniciado_em).toISOString(), terminado_em: new Date(s.terminado_em).toISOString(),
      segundos: Math.max(0, Math.min(86400, Math.round(Number(s.segundos) || 0))), certas: respostas.filter(r => r.certa).length, total: respostas.length,
    }, respostas,
  }
}
