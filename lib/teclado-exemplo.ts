// M18 · música de exemplo, de domínio público: "Brilha, brilha, estrelinha"
// (melodia de "Ah! vous dirai-je, maman", França, séc. XVIII; letra popular). Dó maior, 4/4, 96 bpm.
import type { Nota } from './teclado.ts'

export const EXEMPLO_LETRA = [
  '# Parte A',
  '[C7M]Brilha, brilha, [F6]estre[C/E]linha,',
  '[F7M]Quero [C/E]ver vo[G7sus4]cê bri[C7M]lhar.',
  '# Parte B',
  '[C7M]Faz de [F6]conta [C/E]que é só [G7]minha,',
  '[Am7]Só pra [F7M]ti i[C/E]rei can[G7]tar.',
  '# Parte A (volta)',
  '[C7M]Brilha, brilha, [F6]estre[C/E]linha,',
  '[F7M]Quero [C/E]ver vo[G7sus4]cê bri[C7M]lhar.',
].join('\n')

const A = [4, 2, 2, 2, 2, 2, 2]
export const EXEMPLO_DURACOES = [...A, 2, 2, 2, 2, 2, 2, 2, 2, ...A]

// [midi, dedo] por linha da letra; a última nota de cada linha dura 2 tempos
const LIN = [
  [[60, 1], [60, 1], [67, 4], [67, 4], [69, 5], [69, 5], [67, 4]],
  [[65, 4], [65, 4], [64, 3], [64, 3], [62, 2], [62, 2], [60, 1]],
  [[67, 5], [67, 5], [65, 4], [65, 4], [64, 3], [64, 3], [62, 2]],
  [[67, 5], [67, 5], [65, 4], [65, 4], [64, 3], [64, 3], [62, 2]],
  [[60, 1], [60, 1], [67, 4], [67, 4], [69, 5], [69, 5], [67, 4]],
  [[65, 4], [65, 4], [64, 3], [64, 3], [62, 2], [62, 2], [60, 1]],
]
export const EXEMPLO_MELODIA: Nota[] = LIN.flatMap((l, k) => l.map(([n, dedo], i) => ({ b: k * 8 + i, d: i === 6 ? 2 : 1, n, dedo })))

export const EXEMPLO = { titulo: 'Brilha, brilha, estrelinha', artista: 'Tradicional', tom: 'C', bpm: 96, compasso: 4, letra: EXEMPLO_LETRA, duracoes: EXEMPLO_DURACOES, melodia: EXEMPLO_MELODIA }
