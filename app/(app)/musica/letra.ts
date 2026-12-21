'use server'
// Letra que acompanha a música no player. Vai ao LRCLIB só o nome da música e do artista.
import { urlLrclib } from '@/lib/letra-busca'
import { escolherLetra, nomeLimpo, type Letra } from '@/lib/letra-sinc'
import { usuario } from '@/lib/mundo-banco'

export async function letraDaMusica(titulo: string, artista: string, durMs: number): Promise<{ letra: Letra | null; erro?: string }> {
  try {
    await usuario()
    const t = nomeLimpo(String(titulo).slice(0, 200)), a = String(artista).slice(0, 200).split(',')[0].trim()
    if (!t || !a) return { letra: null }
    const r = await fetch(urlLrclib(t, a), { signal: AbortSignal.timeout(9000), headers: { 'User-Agent': 'Nucleus (app pessoal)' } })
    if (!r.ok) return { letra: null, erro: 'O serviço de letras não respondeu.' }
    return { letra: escolherLetra(await r.json(), a, Number(durMs) || 0) }
  } catch { return { letra: null, erro: 'O serviço de letras não respondeu.' } }
}
