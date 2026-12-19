// Sala de teclado · YouTube: o Gemini procura tutoriais da música (busca do Google) e tira um rascunho da melodia de
// um vídeo (tutorial ou a própria música). Vai só título, artista, acordes e o link público. A melodia entra pendente:
// você ouve e decide. Puro: roda em `node lib/teclado-video.check.ts`.
import { melodiaValida, type Nota } from './teclado.ts'

export function pedidoTutoriais(titulo: string, artista: string | null) {
  return `Procure no YouTube vídeos que ensinam a tocar no teclado ou piano a música "${titulo.slice(0, 120)}"${artista ? ` de ${artista.slice(0, 120)}` : ''} (tutorial, "como tocar", "piano tutorial", Synthesia, cover de piano).
Liste até 6 vídeos, o melhor primeiro, um por linha, só com o endereço completo https://www.youtube.com/watch?v=...`
}

/** Ids de vídeo do YouTube num texto (sem repetir). */
export function idsYoutube(t: string): string[] {
  const ids = [...t.matchAll(/(?:youtube\.com\/(?:watch\?(?:[^\s"')]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/g)].map(m => m[1])
  return [...new Set(ids)].slice(0, 8)
}

export function pedidoMelodiaVideo(titulo: string, artista: string | null, bpm: number, compasso: number, acordes: string[]) {
  return `Este vídeo é da música "${titulo.slice(0, 120)}"${artista ? ` de ${artista.slice(0, 120)}` : ''} (pode ser a gravação original ou um tutorial de piano).
Transcreva a MELODIA principal (a da voz; num tutorial, a mão direita), nota por nota, na ordem.
Andamento aproximado: ${Math.round(bpm)} BPM, ${compasso} tempos por compasso. Acordes da música, na ordem: ${acordes.slice(0, 80).join(' ')}.
"inicio": o segundo do vídeo em que cai o primeiro tempo do primeiro acorde. Cada nota: "t" segundo em que começa, "d" duração em segundos, "n" número MIDI (60 = Dó central).
Se não conseguir ouvir a melodia com segurança, devolva "notas": [].
Responda só JSON: {"inicio": 12.5, "notas": [{"t": 12.5, "d": 0.5, "n": 67}]}`
}

/** Resposta → melodia em batidas a partir do primeiro acorde (até 800 notas). */
export function lerMelodiaIA(r: unknown, bpm: number): Nota[] {
  const o = r as { inicio?: unknown; notas?: unknown }
  if (!o || !Array.isArray(o.notas)) return []
  const ini = Number(o.inicio), b0 = Number.isFinite(ini) && ini >= 0 ? ini : 0, f = bpm / 60
  return melodiaValida((o.notas as { t?: unknown; d?: unknown; n?: unknown }[]).slice(0, 800).flatMap(x => {
    const t = Number(x?.t), d = Number(x?.d), n = Math.round(Number(x?.n))
    return Number.isFinite(t) && Number.isFinite(d) && d > 0 && t >= b0 && n >= 24 && n <= 96 ? [{ b: (t - b0) * f, d: Math.max(0.25, d * f), n }] : []
  }))
}
