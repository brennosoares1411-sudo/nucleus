// Estudos: o que pode ir ao Gemini e como pedir. Puro (sem rede), para testar com node.
// Regra do Nucleus: diário, documentos e pessoas nunca vão à IA. No Estudos, as anotações de estudo podem ir, sempre a pedido.
// O que volta é rascunho: só vira nota se você guardar.

/** De onde vem o texto. Só as origens de estudo passam. */
export type Origem = 'nota' | 'palavra' | 'grifo' | 'pdf' | 'transcricao' | 'aula' | 'certificado' | 'diario' | 'documento' | 'pessoa' | 'anotacao'
const PODE: ReadonlySet<Origem> = new Set(['nota', 'palavra', 'grifo', 'pdf', 'transcricao', 'aula', 'certificado'])
export const podeIrAoGemini = (o: string): o is Origem => PODE.has(o as Origem)

export type Trecho = { origem: string; texto: string; segundo?: number | null }

const LIMITE = 30000
/** Junta só os trechos permitidos, cortando no limite. Erro se sobrar algo de origem proibida (não é silencioso). */
export function trechosSeguros(trechos: Trecho[]): Trecho[] {
  const proibido = trechos.find(t => !podeIrAoGemini(t.origem))
  if (proibido) throw new Error(`"${proibido.origem}" não vai para a IA.`)
  const out: Trecho[] = []
  let total = 0
  for (const t of trechos) {
    const texto = t.texto.trim()
    if (!texto) continue
    if (total + texto.length > LIMITE) break
    total += texto.length
    out.push({ ...t, texto })
  }
  return out
}

const tempo = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = Math.floor(s % 60)
  return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(ss).padStart(2, '0')}`
}

const SAIDA = 'Responda em português do Brasil, só um objeto JSON {"texto": "..."}. Use frases curtas; listas com "- " no começo da linha. Sem markdown além disso.'

/** Resumo das minhas notas de uma aula. */
export function pedidoResumoNotas(aula: string, notas: Trecho[]) {
  const ok = trechosSeguros(notas)
  if (!ok.length) throw new Error('Nenhuma nota para resumir.')
  return `Sou estudante. Estas são as minhas anotações da aula "${aula}". Faça um resumo de estudo: os pontos principais em até 8 linhas, sem inventar nada que não esteja nas notas.
${SAIDA}

Notas:
${ok.map(n => `- ${n.segundo != null ? `[${tempo(n.segundo)}] ` : ''}${n.texto}`).join('\n')}`
}

/** Explicar uma nota (ou um trecho dela) em palavras simples, no contexto da aula. */
export function pedidoExplicar(aula: string, trecho: Trecho) {
  const [ok] = trechosSeguros([trecho])
  if (!ok) throw new Error('Nada para explicar.')
  return `Sou estudante, na aula "${aula}". Explique em palavras simples, em até 6 linhas, o que este trecho das minhas anotações quer dizer. Se for um termo técnico, diga o que é e dê um exemplo.
${SAIDA}

Trecho: ${ok.texto}`
}

/** Questões de estudo a partir dos meus grifos de um PDF (rascunho; os simulados de verdade vêm depois). */
export function pedidoQuestoes(aula: string, grifos: Trecho[]) {
  const ok = trechosSeguros(grifos)
  if (!ok.length) throw new Error('Nenhum grifo com texto. Grifos de área não têm texto para a IA ler.')
  return `Sou estudante, na aula "${aula}". Com base só nos trechos que eu grifei no PDF, escreva até 6 questões de múltipla escolha (4 alternativas, a correta marcada com "(certa)") e, depois de cada uma, uma linha "Por quê:" curta. Não invente nada fora dos trechos.
${SAIDA}

Trechos grifados:
${ok.map(g => `- ${g.texto}`).join('\n')}`
}

/** Resumo do vídeo do YouTube (o vídeo vai junto como file_data). */
export function pedidoResumoVideo(aula: string) {
  return `Este é o vídeo da aula "${aula}". Faça um resumo de estudo: os pontos principais em até 10 linhas, cada um com o minuto aproximado no começo, no formato [m:ss].
${SAIDA}`
}

/** Lê a resposta do Gemini; aceita {"texto"} ou uma lista solta. */
export function lerTexto(r: unknown): string {
  const o = r as { texto?: unknown; resumo?: unknown; pontos?: unknown } | null
  const v = o?.texto ?? o?.resumo ?? o?.pontos ?? r
  const t = Array.isArray(v) ? v.filter(x => typeof x === 'string').map(x => `- ${x}`).join('\n') : typeof v === 'string' ? v : ''
  if (!t.trim()) throw new Error('O Gemini não respondeu nada útil. Tente de novo.')
  return t.trim().slice(0, 5000)
}
