// A cor de cada música (Estúdio e Teclado). Escolhida por você; sem escolha (ou sem a migração 0055), uma cor fixa tirada do id.
export const CORES_MUSICA = ['#6aa5ff', '#ff7a59', '#2dd2bf', '#ffb51f', '#ff6fae', '#b58cff', '#8fd14f', '#ff5d5d', '#4fc7f0', '#e0a878']
export const corValida = (c: unknown): string | null => typeof c === 'string' && CORES_MUSICA.includes(c) ? c : null
export function corDe(m: { id: string; cor?: string | null }) {
  const c = corValida(m.cor)
  if (c) return c
  let h = 0
  for (const x of m.id) h = (h * 31 + x.charCodeAt(0)) >>> 0
  return CORES_MUSICA[h % CORES_MUSICA.length]
}
