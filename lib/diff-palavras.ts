// Comparação palavra por palavra (maior subsequência comum). Testada em lib/diff-palavras.check.ts.

export type Pedaco = { tipo: 'igual' | 'saiu' | 'entrou'; texto: string }

/** a (antes) × b (agora) → pedaços em ordem. Compara só as palavras; cada pedaço leva o espaço (ou a quebra de linha) que vem depois dele. */
export function diffPalavras(a: string, b: string): Pedaco[] {
  const toks = (s: string) => [...s.matchAll(/(\S+)(\s*)/g)].map(m => ({ w: m[1], sep: m[2] }))
  const A = toks(a), B = toks(b), n = A.length, m = B.length
  if (n * m > 4_000_000) return [{ tipo: 'saiu', texto: a }, { tipo: 'entrou', texto: b }] // grande demais: sem detalhe
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i].w === B[j].w ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const out: Pedaco[] = []
  const por = (tipo: Pedaco['tipo'], texto: string) => {
    const u = out[out.length - 1]
    if (u && u.tipo === tipo) u.texto += texto
    else out.push({ tipo, texto })
  }
  let i = 0, j = 0
  while (i < n && j < m) {
    if (A[i].w === B[j].w) { por('igual', B[j].w + B[j].sep); i++; j++ }
    else if (L[i + 1][j] >= L[i][j + 1]) { por('saiu', A[i].w + A[i].sep); i++ }
    else { por('entrou', B[j].w + B[j].sep); j++ }
  }
  while (i < n) { por('saiu', A[i].w + A[i].sep); i++ }
  while (j < m) { por('entrou', B[j].w + B[j].sep); j++ }
  return out
}

/** Quantas palavras saíram e entraram. */
export function resumoDiff(ps: Pedaco[]) {
  const conta = (t: Pedaco['tipo']) => ps.filter(p => p.tipo === t).reduce((s, p) => s + (p.texto.match(/\S+/g)?.length ?? 0), 0)
  return { saiu: conta('saiu'), entrou: conta('entrou') }
}
