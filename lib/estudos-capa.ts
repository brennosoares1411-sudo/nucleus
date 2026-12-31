// Estudos: a capa de um curso. Ordem: a imagem que você escolheu, a de um vídeo do YouTube do curso, uma ilustração do assunto.

const ASSUNTOS: [RegExp, string][] = [
  [/\b(detran|cnh|transito|direcao defensiva|habilitacao)\b/, 'estrada'],
  [/\b(epidemiolog\w*|geograf\w*|mapas?|geoprocess\w*|territorio)\b/, 'mapa'],
  [/\b(dados|estatistic\w*|data|machine learning|regress\w*|excel|power bi|bioestat\w*)\b/, 'dados'],
  [/\b(python|program\w*|javascript|typescript|codigo|sql|web|software|algoritm\w*|computac\w*)\b/, 'codigo'],
  [/\b(saude|medic\w*|enferm\w*|cardio\w*|ecg|eletrocardio\w*|anatom\w*|farmac\w*|fisio\w*|sus|clinic\w*|patolog\w*|pediatr\w*|cirurg\w*)\b/, 'saude'],
]
const IDIOMA: Record<string, string> = { en: 'ingles', es: 'espanhol', fr: 'frances', libras: 'libras' }

export function ilustracao(c: { titulo: string; idioma: string | null }) {
  const t = c.titulo.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const nome = (c.idioma && IDIOMA[c.idioma]) || ASSUNTOS.find(([re]) => re.test(t))?.[1] || 'livros'
  return `/estudos/capas/${nome}.svg`
}
export const capaDoVideo = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`

/** Só aceita caminho de foto do próprio bucket (uuid/uuid.ext), o mesmo que a rota /api/foto-mundo. */
export const caminhoDeCapa = (x: unknown) => typeof x === 'string' && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(x) ? x : null
export function capaDoCurso(c: { id: string; titulo: string; idioma: string | null }, proprias: Record<string, unknown>, video: string | null) {
  const minha = caminhoDeCapa(proprias[c.id])
  return minha ? `/api/foto-mundo?c=${encodeURIComponent(minha)}` : video ? capaDoVideo(video) : ilustracao(c)
}
