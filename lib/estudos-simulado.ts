// Estudos (M1), fase E7: questões, correção por tipo, mapa de erros, refazer, importar os quizzes do Trilhas
// e o pedido ao Gemini (a partir das notas e grifos; volta como rascunho). Puro, para testar com node.
import { trechosSeguros, type Trecho } from './estudos-ia.ts'

export const TIPOS_Q = { multipla: 'Múltipla escolha', vf: 'V ou F', numerica: 'Numérica', aberta: 'Aberta', ensaio: 'Ensaio' } as const
export type TipoQ = keyof typeof TIPOS_Q
export const ehTipoQ = (t: unknown): t is TipoQ => typeof t === 'string' && Object.hasOwn(TIPOS_Q, t)

/** Questão sem id (nova). resposta: índice da certa (multipla), "v"/"f" (vf), o número (numerica), a resposta esperada (aberta/ensaio). */
export type QuestaoNova = { tema: string | null; tipo: TipoQ; enunciado: string; opcoes: string[]; resposta: string | null; tolerancia: number | null; explicacao: string | null }
export type Questao = QuestaoNova & { id: string; curso_id: string; aula_id: string | null; origem: 'voce' | 'gemini' | 'trilhas'; rascunho: boolean }
export type Resposta = { questao_id: string; resposta: string; certa: boolean | null }

const txt = (s: unknown, max: number) => typeof s === 'string' && s.trim() ? s.trim().slice(0, max) : null
/** Número escrito como no Brasil ou não: "0,5", "1.234,5", "1e-3". */
export function numero(s: unknown): number | null {
  if (typeof s === 'number') return Number.isFinite(s) ? s : null
  if (typeof s !== 'string' || !s.trim()) return null
  let t = s.trim().replace(/\s/g, '')
  if (/,/.test(t)) t = t.replace(/\./g, '').replace(',', '.')
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** Confere e limpa uma questão (de qualquer origem). Erro com o motivo, para o formulário. */
export function validarQuestao(q: Partial<Record<keyof QuestaoNova, unknown>>): QuestaoNova {
  if (!ehTipoQ(q.tipo)) throw new Error('Tipo de questão inválido.')
  const enunciado = txt(q.enunciado, 10000)
  if (!enunciado) throw new Error('Escreva o enunciado.')
  const base = { tema: txt(q.tema, 200), tipo: q.tipo, enunciado, explicacao: txt(q.explicacao, 5000), opcoes: [] as string[], resposta: null as string | null, tolerancia: null as number | null }
  if (q.tipo === 'multipla') {
    const opcoes = (Array.isArray(q.opcoes) ? q.opcoes : []).map(o => txt(o, 1000)).filter((o): o is string => Boolean(o)).slice(0, 8)
    if (opcoes.length < 2) throw new Error('Ponha pelo menos 2 alternativas.')
    const i = Number(q.resposta)
    if (!Number.isInteger(i) || i < 0 || i >= opcoes.length) throw new Error('Marque a alternativa certa.')
    return { ...base, opcoes, resposta: String(i) }
  }
  if (q.tipo === 'vf') {
    const r = String(q.resposta ?? '').toLowerCase()
    const v = ['v', 'true', 'verdadeiro'].includes(r) ? 'v' : ['f', 'false', 'falso'].includes(r) ? 'f' : null
    if (!v) throw new Error('Diga se é V ou F.')
    return { ...base, resposta: v }
  }
  if (q.tipo === 'numerica') {
    const n = numero(q.resposta)
    if (n == null) throw new Error('Ponha a resposta numérica.')
    const tol = numero(q.tolerancia)
    return { ...base, resposta: String(n), tolerancia: tol != null && tol >= 0 ? tol : null }
  }
  return { ...base, resposta: txt(q.resposta, 5000) }
}

/** Corrige uma resposta. null = autoavaliação (aberta e ensaio: você compara com a esperada e marca). */
export function corrigir(q: Pick<QuestaoNova, 'tipo' | 'resposta' | 'tolerancia'>, resp: string): boolean | null {
  if (q.tipo === 'aberta' || q.tipo === 'ensaio') return null
  if (!resp.trim()) return false
  if (q.tipo === 'numerica') {
    const n = numero(resp), certa = numero(q.resposta)
    if (n == null || certa == null) return false
    const tol = q.tolerancia ?? Math.max(1e-9, Math.abs(certa) * 1e-6)
    return Math.abs(n - certa) <= tol + 1e-12
  }
  return resp.trim().toLowerCase() === (q.resposta ?? '').toLowerCase()
}

export type Tema = { tema: string; total: number; certas: number; pct: number }
/** Mapa de erros: acerto por tema, do pior ao melhor. Autoavaliação pendente não conta. */
export function mapaDeErros(questoes: Pick<Questao, 'id' | 'tema'>[], respostas: Pick<Resposta, 'questao_id' | 'certa'>[]): Tema[] {
  const tema = new Map(questoes.map(q => [q.id, q.tema || 'Sem tema']))
  const m = new Map<string, { total: number; certas: number }>()
  for (const r of respostas) {
    if (r.certa == null || !tema.has(r.questao_id)) continue
    const t = tema.get(r.questao_id)!, g = m.get(t) ?? { total: 0, certas: 0 }
    g.total++; if (r.certa) g.certas++
    m.set(t, g)
  }
  return [...m].map(([t, g]) => ({ tema: t, ...g, pct: Math.round(g.certas / g.total * 100) }))
    .sort((a, b) => a.pct - b.pct || b.total - a.total || a.tema.localeCompare(b.tema))
}

/** As que errei (para "refazer só as que errei"), na ordem em que apareceram. */
export const erradas = (respostas: Pick<Resposta, 'questao_id' | 'certa'>[]) => respostas.filter(r => r.certa === false).map(r => r.questao_id)

/** Embaralha com semente (o mesmo simulado reabre na mesma ordem). */
export function embaralhar<T>(lista: T[], semente: number): T[] {
  const a = [...lista]
  let s = (semente >>> 0) || 1
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Escolhe as questões do simulado: só as aprovadas, do tema pedido (ou todos), até n, embaralhadas. */
export function escolher(questoes: Pick<Questao, 'id' | 'tema' | 'rascunho'>[], o: { n: number; tema: string | null; semente: number }) {
  const ok = questoes.filter(q => !q.rascunho && (!o.tema || (q.tema || 'Sem tema') === o.tema))
  return embaralhar(ok.map(q => q.id), o.semente).slice(0, Math.max(1, Math.min(200, o.n)))
}

/** Quizzes do Trilhas (pasta quizzes/*.json): { "materia/aula": [questões] }. Código fica de fora (exercício de programação vem depois). */
export function lerQuizzes(json: unknown, tema: string | null): QuestaoNova[] {
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('Arquivo de quiz em formato desconhecido.')
  const out: QuestaoNova[] = []
  for (const lista of Object.values(json as Record<string, unknown>)) {
    if (!Array.isArray(lista)) continue
    for (const q of lista as Record<string, unknown>[]) {
      if (!q || typeof q !== 'object' || q.tipo === 'codigo') continue
      const resposta = q.tipo === 'vf' ? (q.correta === true ? 'v' : q.correta === false ? 'f' : null) : q.tipo === 'multipla' ? q.correta : q.resposta
      try { out.push(validarQuestao({ ...q, tema, resposta } as Partial<Record<keyof QuestaoNova, unknown>>)) } catch { /* questão quebrada: pula */ }
    }
  }
  return out
}

/** Pedido ao Gemini: questões de várias formas a partir das minhas notas e grifos do curso. */
export function pedidoSimulado(curso: string, trechos: Trecho[], n = 8) {
  const ok = trechosSeguros(trechos)
  if (!ok.length) throw new Error('Este curso ainda não tem notas nem grifos com texto para o Gemini ler.')
  return `Sou estudante do curso "${curso}". Com base só nos meus trechos abaixo (notas e grifos), escreva ${n} questões para um simulado, variando os tipos: "multipla" (4 alternativas), "vf", "numerica" (quando houver conta) e "aberta". Não invente nada fora dos trechos.
Responda em português do Brasil, só um objeto JSON {"questoes": [{"tipo": "...", "tema": "assunto curto", "enunciado": "...", "opcoes": ["..."] (só na multipla), "resposta": índice da certa começando em 0 (multipla) | "v" ou "f" (vf) | número (numerica) | resposta esperada curta (aberta), "explicacao": "por quê, curto"}]}.

Trechos:
${ok.map(t => `- (${t.origem}) ${t.texto}`).join('\n')}`
}

/** Lê o que o Gemini mandou; fica só o que passar na validação. */
export function lerQuestoesIA(r: unknown): QuestaoNova[] {
  const lista = (r as { questoes?: unknown } | null)?.questoes ?? r
  if (!Array.isArray(lista)) throw new Error('O Gemini não mandou questões. Tente de novo.')
  const out: QuestaoNova[] = []
  for (const q of lista.slice(0, 20)) { try { out.push(validarQuestao(q as Partial<Record<keyof QuestaoNova, unknown>>)) } catch { /* pula */ } }
  if (!out.length) throw new Error('Nenhuma questão do Gemini veio completa. Tente de novo.')
  return out
}

/** "12:05" a partir de segundos. */
export const cronometro = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`
