// Nome como arte (Pessoas) e letreiros (Lugares): corpo da letra, cores e tipo de placa. Sem rede, sem IA.

// Largura de cada letra da Archivo condensada itálica (.titulo), medida no navegador, em fração do corpo.
const LARGURA: Record<string, number> = { A: .52, C: .5, D: .5, E: .45, F: .39, G: .53, H: .5, I: .25, J: .44, K: .5, L: .42, M: .7, N: .51, O: .54, Q: .54, R: .5, S: .46, T: .47, W: .72, X: .49, Y: .47, Z: .47, 0: .43, 1: .36, 7: .38, '&': .56, '.': .21, ',': .21, "'": .21, '’': .21, '-': .23 }
/** Nome curto de alguém. "Dr. Paulo" e "Tia Neide" ficam com as duas palavras. */
export const chamar = (p: { nome: string; apelido: string | null }) => p.apelido || p.nome.trim().split(/\s+/).slice(0, /^(dra?|profa?|ti[oa]|v[óôo]|seu|dona)\.?\s/i.test(p.nome.trim()) ? 2 : 1).join(' ')

/** Maior corpo de letra, em % da largura da caixa (cqw), em que o nome cabe inteiro sem cortar palavra. */
export function corpo(nome: string, alt = 62, larg = 90) {
  const largura = (s: string) => [...s].reduce((t, c) => t + (LARGURA[c] ?? .49), .05) // .05: a letra inclinada passa um pouco
  const palavras = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim().split(/\s+/).map(largura)
  for (let f = 60; f > 7; f -= .5) {
    if (palavras.some(p => p * f > larg)) continue
    let linhas = 1, x = 0
    for (const p of palavras) {
      const y = p * f
      if (x && x + f * .24 + y > larg) { linhas++; x = y } else x += (x ? f * .24 : 0) + y
    }
    if (linhas * f * .93 <= alt) return f
  }
  return 7
}

const PALETA: [string, string][] = [['#ff6d4d', '#2a0500'], ['#0b5d52', '#c9fff5'], ['#ffb51f', '#2b1a00'], ['#5b2aa6', '#ecdcff'], ['#5b8cff', '#000f38'], ['#7a1f3d', '#ffd3e0'], ['#b8e04a', '#1c2600'], ['#1f3a93', '#d8e3ff'],
  ['#ff8fc7', '#3a0020'], ['#0f5132', '#d6ffe9'], ['#d38bff', '#23003a'], ['#a3360a', '#ffe6d8'], ['#2dd2bf', '#00231f'], ['#3b3b44', '#f1f1f5'], ['#f4e04d', '#2b2500']]
const semente = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
/** Fundo e texto da pessoa: sempre os mesmos para o mesmo id. */
export const corDaPessoa = (id: string) => PALETA[semente(id) % PALETA.length]

export type TipoPlaca = 'toldo' | 'neon' | 'lousa' | 'turismo' | 'rua'
/** O letreiro sai do ícone da categoria, então vale também para as categorias criadas à mão. */
const PLACA: Record<string, TipoPlaca> = {
  utensils: 'toldo', 'shopping-bag': 'toldo', wine: 'neon', music: 'neon', coffee: 'lousa',
  house: 'rua', stethoscope: 'rua', dumbbell: 'rua', briefcase: 'rua', 'graduation-cap': 'rua', scissors: 'rua', dog: 'rua', baby: 'rua', car: 'rua',
}
export const placaDe = (icone: string): TipoPlaca => PLACA[icone] ?? 'turismo'

const TONS: Record<TipoPlaca, [string, string, string][]> = {
  toldo: [['#fff4e2', '#5c1206', '#d7371b'], ['#fff1ea', '#6b2a00', '#ef7a12'], ['#fdf0ee', '#5a0d2a', '#b81d4c']],
  neon: [['#160a28', '#ffe3fb', '#ff4fd0'], ['#071a2b', '#d9f6ff', '#22b8ff'], ['#21080c', '#ffe6dc', '#ff5a36']],
  lousa: [['#20302a', '#f5efdf', '#fff'], ['#2b2320', '#f8ecd8', '#fff']],
  turismo: [['#6f3f1c', '#fff', '#fff'], ['#17693c', '#fff', '#fff']],
  rua: [['#1c2f86', '#fff', '#fff']],
}
/** Fundo, texto e detalhe. Parques e praças (árvore) ficam na placa verde; o resto do turismo, na marrom. */
export const tomDe = (id: string, placa: TipoPlaca, icone = '') => placa === 'turismo' ? TONS.turismo[icone === 'trees' ? 1 : 0] : TONS[placa][semente(id) % TONS[placa].length]

/** Altura e largura úteis do nome em cada placa (em % da largura). */
export const CAIXA: Record<TipoPlaca, [number, number]> = { toldo: [38, 90], neon: [44, 76], lousa: [42, 80], turismo: [42, 80], rua: [38, 88] }
