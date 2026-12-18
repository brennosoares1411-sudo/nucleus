// Estúdio · S8: os áudios da música (beat, voz guia, bounce, mix, master) e a comparação A/B.
import { duracaoBloco, type BlocoBase } from './estudio.ts'

export const PAPEIS = [['beat', 'Beat'], ['voz', 'Voz guia'], ['bounce', 'Bounce'], ['mix', 'Mix'], ['master', 'Master']] as const
export type Papel = typeof PAPEIS[number][0]
export const papelValido = (p: unknown): Papel | null => PAPEIS.some(([k]) => k === p) ? p as Papel : null
export const nomePapel = (p: string | null) => PAPEIS.find(([k]) => k === p)?.[1] ?? 'Ideia'

/** Na troca A↔B, o outro áudio continua do mesmo ponto (se ele for mais curto, para pouco antes do fim). */
export function posicaoNaTroca(t: number, durOutro: number) {
  if (!isFinite(t) || t < 0) return 0
  if (!isFinite(durOutro) || durOutro <= 0) return t
  return Math.min(t, Math.max(0, durOutro - 0.05))
}

/** Onde cada bloco começa no áudio: pelo BPM, a partir de `grade` (o segundo em que o compasso 1 começa).
 *  Para no primeiro bloco sem BPM (dali em diante não dá para saber). */
export function iniciosDosBlocos(blocos: Pick<BlocoBase, 'id' | 'nome' | 'compassos' | 'batidas' | 'bpm'>[], bpmMusica: number | null, grade = 0) {
  const out: { id: string; nome: string; ini: number }[] = []
  let t = Math.max(0, grade || 0)
  for (const b of blocos) {
    const d = duracaoBloco(b, bpmMusica)
    if (d == null) break
    out.push({ id: b.id, nome: b.nome, ini: Math.round(t * 100) / 100 })
    t += d
  }
  return out
}
