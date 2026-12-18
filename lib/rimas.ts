// Rimas em português, sem IA: a terminação pelo som (rima perfeita) e só pelas vogais (rima toante),
// e o esquema de um bloco (ABAB). Heurística de regras; testada em lib/rimas.check.ts.
import { palavrasDe, silabas, tonica } from './silabas.ts'

const VOG = 'aeiouáéíóúâêôãõàü'
const ehV = (c: string | undefined) => c != null && c !== '' && VOG.includes(c)
const limpar = (p: string) => p.toLowerCase().normalize('NFC').replace(/[^a-záéíóúâêôãõàüç]/g, '')
const SEM_ACENTO: Record<string, string> = { á: 'a', à: 'a', â: 'a', é: 'e', ê: 'e', í: 'i', ó: 'o', ô: 'o', ú: 'u', ü: 'u' }

/** Do jeito que se escreve para um jeito de soar: só o que importa para rimar. */
function soar(t: string, atonaFinal: boolean): string {
  let s = t
    .replace(/ç/g, 's').replace(/ss/g, 's')
    .replace(/[sx]c(?=[eiéêí])/g, 's').replace(/c(?=[eiéêí])/g, 's').replace(/qu(?=[eiéêí])/g, 'k').replace(/qu/g, 'kw').replace(/c/g, 'k')
    .replace(/gu(?=[eiéêí])/g, 'g').replace(/g(?=[eiéêí])/g, 'j')
    .replace(/ch/g, 'x').replace(/lh/g, 'L').replace(/nh/g, 'N').replace(/h/g, '').replace(/rr/g, 'R')
  s = s.replace(/ei(?=[jx])/g, 'e') // beijo ~ desejo, peixe ~ deixe
  s = s.replace(/(?<=[aeiouáéíóúâêôãõ])s(?=[aeiouáéíóúâêôãõ])/g, 'z') // casa, rosa: o s entre vogais soa z
  s = s.replace(/l(?=[^aeiouáéíóúâêôãõ]|$)/g, 'u') // papel, céu; alto, auto
  s = s.replace(/([aeiouáéíóúâêô])[mn](?=[^aeiouáéíóúâêôãõN]|$)/g, '$1~') // canto, também
  s = s.replace(/ã/g, 'a~').replace(/õ/g, 'o~')
  s = [...s].map(c => SEM_ACENTO[c] ?? c).join('')
  // a vogal átona do fim soa fechada: verde ~ "verdi", canto ~ "cantu"
  if (atonaFinal) s = s.replace(/e(s?)$/, 'i$1').replace(/o(s?)$/, 'u$1')
  return s
}

export type Rima = { perfeita: string; toante: string }

/** A terminação de uma palavra a partir da vogal tônica. Palavra vazia: null. */
export function terminacao(palavra: string): Rima | null {
  const p = limpar(palavra)
  if (!p || ![...p].some(c => ehV(c))) return null
  const sil = silabas(p), t = tonica(p, sil)
  // na sílaba tônica, sai o que vem antes da vogal ("qu" e "gu" contam como consoante)
  const ton = sil[t]
  let ini = 0
  while (ini < ton.length && !ehV(ton[ini])) ini++
  if (ini < ton.length - 1 && (ton[ini] === 'u' || ton[ini] === 'ü') && (ton[ini - 1] === 'q' || ton[ini - 1] === 'g') && ehV(ton[ini + 1])) ini++
  const resto = ton.slice(ini) + sil.slice(t + 1).join('')
  const perfeita = soar(resto, t < sil.length - 1)
  // toante: a vogal tônica (com a nasal) e, se houver, a última vogal
  const vogais = perfeita.match(/[aeiou]~?/g) ?? []
  const tonicaV = vogais[0] ?? ''
  const ultima = t < sil.length - 1 ? (perfeita.match(/([aeiou])[^aeiou]*$/)?.[1] ?? '') : ''
  return { perfeita, toante: tonicaV + ultima }
}

export const rimamPerfeito = (a: string, b: string) => { const x = terminacao(a), y = terminacao(b); return Boolean(x && y && x.perfeita === y.perfeita) }
export const rimamToante = (a: string, b: string) => { const x = terminacao(a), y = terminacao(b); return Boolean(x && y && x.toante === y.toante) }

export type LinhaRima = { palavra: string; letra: string; tipo: 'perfeita' | 'toante' | null; grupo: number }

/** Esquema de um bloco: uma letra por linha com texto (vazias: null). Linhas sem par também ganham letra (ABCB). */
export function esquema(linhas: string[]): (LinhaRima | null)[] {
  const fim = linhas.map(l => { const ps = palavrasDe(l); const pal = ps[ps.length - 1]; const r = pal ? terminacao(pal) : null; return pal && r ? { pal, r } : null })
  const conta = (k: (x: { r: Rima }) => string, so: (i: number) => boolean) => {
    const m = new Map<string, number>()
    fim.forEach((x, i) => { if (x && so(i)) m.set(k(x), (m.get(k(x)) ?? 0) + 1) })
    return m
  }
  const perf = conta(x => x.r.perfeita, () => true)
  const tipo: ('perfeita' | 'toante' | null)[] = fim.map(x => x && (perf.get(x.r.perfeita) ?? 0) >= 2 ? 'perfeita' : null)
  const toa = conta(x => x.r.toante, i => tipo[i] == null)
  fim.forEach((x, i) => { if (x && tipo[i] == null && (toa.get(x.r.toante) ?? 0) >= 2) tipo[i] = 'toante' })

  const grupos = new Map<string, number>()
  return fim.map((x, i) => {
    if (!x) return null
    const chave = tipo[i] === 'perfeita' ? 'p:' + x.r.perfeita : tipo[i] === 'toante' ? 't:' + x.r.toante : 's:' + i
    if (!grupos.has(chave)) grupos.set(chave, grupos.size)
    const g = grupos.get(chave)!
    return { palavra: x.pal, letra: letraDe(g), tipo: tipo[i], grupo: g }
  })
}

const letraDe = (g: number) => g < 26 ? String.fromCharCode(65 + g) : String.fromCharCode(65 + (g % 26)) + Math.floor(g / 26)

/** Nome de arquivo do dicionário para uma toante: só letras e dígitos ("a~o" → "aNo"). */
export const arquivoDaToante = (toante: string) => toante.replace(/~/g, 'N') || 'x'

/** A palavra tem cara de português? Para limpar a lista do dicionário. */
export function parecePortugues(p: string): boolean {
  if (!/^[a-záàâãéêíóôõúüç]{2,16}$/.test(p)) return false
  if (/[kwy]/.test(p)) return false
  if (/([b-df-hj-np-tv-z])\1/.test(p.replace(/rr|ss/g, ''))) return false
  if (/aa|ii|uu|(.)\1\1/.test(p)) return false
  if (/[^aeiouáéíóúâêôãõàüslrzmxn]$/.test(p)) return false
  if (/[^aeiouáéíóúâêôãõàü]{4}/.test(p)) return false
  // grafias de fora (michael, steven, green): o português não escreve assim
  if (/ae(?![sz])|ph|th|ck|sh|ee(?!m)|ou?gh/.test(p) || (/en$/.test(p) && !/[áéíóúâêô]/.test(p))) return false
  return (p.match(/[áéíóúâêôãõ]/g)?.length ?? 0) <= 1
}

/** Ordem das sugestões: as mais curtas (em geral as mais comuns) primeiro, depois a ordem alfabética. */
export const ordemSugestao = (a: string, b: string) => a.length - b.length || a.localeCompare(b, 'pt')
