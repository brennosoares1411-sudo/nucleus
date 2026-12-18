// node lib/tom.check.ts
import assert from 'node:assert/strict'
import { cromas, detectarTom, fft, tomDasCromas, PERFIL_MAIOR, PERFIL_MENOR } from './tom.ts'

// FFT: um seno cai na faixa certa
{
  const n = 64, re = new Float64Array(n).map((_, i) => Math.sin(2 * Math.PI * 5 * i / n)), im = new Float64Array(n)
  fft(re, im)
  const mag = [...re].map((r, i) => Math.hypot(r, im[i]))
  assert.equal(mag.indexOf(Math.max(...mag.slice(0, n / 2))), 5)
}

// Perfis puros: o próprio perfil é reconhecido, girado para qualquer raiz.
const girar = (p: number[], raiz: number) => p.map((_, i) => p[((i - raiz) % 12 + 12) % 12])
assert.equal(tomDasCromas(PERFIL_MAIOR)!.tom, 'C')
assert.equal(tomDasCromas(PERFIL_MENOR)!.tom, 'Cm')
assert.equal(tomDasCromas(girar(PERFIL_MAIOR, 7))!.tom, 'G')
assert.equal(tomDasCromas(girar(PERFIL_MENOR, 9))!.tom, 'Am')
assert.equal(tomDasCromas(new Array(12).fill(0)), null)

// Áudio sintético: acordes de piano simples (fundamental + harmônicos), 2 s cada.
const taxa = 44100
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
function tocar(acordes: number[][], seg = 2) {
  const out = new Float32Array(acordes.length * seg * taxa)
  acordes.forEach((notas, k) => {
    for (let i = 0; i < seg * taxa; i++) {
      const t = i / taxa, env = Math.exp(-1.2 * t)
      let s = 0
      for (const m of notas) for (let h = 1; h <= 3; h++) s += Math.sin(2 * Math.PI * hz(m) * h * t) / h
      out[k * seg * taxa + i] = 0.1 * env * s
    }
  })
  return out
}
// C maior: C F G C (com o baixo)
const doMaior = tocar([[48, 60, 64, 67], [53, 60, 65, 69], [55, 59, 62, 67], [48, 60, 64, 67], [53, 57, 60, 65], [55, 62, 65, 71], [48, 64, 67, 72]])
const t1 = detectarTom(doMaior, taxa)!
assert.equal(t1.tom, 'C', JSON.stringify(t1))
assert.ok(['Am', 'G', 'F', 'Em'].includes(t1.alt), `segunda opção vizinha (${t1.alt})`)
// Lá menor: Am Dm E Am (com o sol sustenido do campo harmônico)
const laMenor = tocar([[45, 57, 60, 64], [50, 57, 62, 65], [52, 56, 59, 64], [45, 57, 60, 64], [50, 62, 65, 69], [52, 59, 64, 68], [45, 60, 64, 69]])
const t2 = detectarTom(laMenor, taxa)!
assert.equal(t2.tom, 'Am', JSON.stringify(t2))
// Mi maior (outra raiz, com sustenidos)
const miMaior = tocar([[52, 64, 68, 71], [57, 64, 69, 73], [59, 63, 66, 71], [52, 64, 68, 71], [57, 61, 64, 69], [59, 66, 71, 75]])
assert.equal(detectarTom(miMaior, taxa)!.tom, 'E')
// silêncio: sem palpite
assert.equal(detectarTom(new Float32Array(taxa * 3), taxa), null)
// as cromas não dependem do volume
const alto = cromas(doMaior.map(x => x * 4), taxa), baixo = cromas(doMaior, taxa)
alto.forEach((v, i) => assert.ok(Math.abs(v - baixo[i]) < 1e-6 * Math.max(1, v)))
console.log('tom: ok')
