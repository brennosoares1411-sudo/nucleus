import assert from 'node:assert/strict'
import { mediana, metrica, silabas, tonica } from './silabas.ts'

const div = (p: string) => silabas(p).join('-')
const casos: Record<string, string> = {
  cidade: 'ci-da-de', raiz: 'ra-iz', rainha: 'ra-i-nha', 'ônibus': 'ô-ni-bus', saudade: 'sau-da-de', noite: 'noi-te', muito: 'mui-to',
  'país': 'pa-ís', dia: 'di-a', poesia: 'po-e-si-a', ainda: 'a-in-da', cair: 'ca-ir', juiz: 'ju-iz', 'coração': 'co-ra-ção', 'canções': 'can-ções',
  quando: 'quan-do', guerra: 'guer-ra', 'água': 'á-gua', 'ninguém': 'nin-guém', 'pássaro': 'pás-sa-ro', carro: 'car-ro', 'abraço': 'a-bra-ço',
  transporte: 'trans-por-te', 'obstáculo': 'obs-tá-cu-lo', chuva: 'chu-va', filho: 'fi-lho', 'manhã': 'ma-nhã', garoa: 'ga-ro-a', 'Neon': 'ne-on',
  'mãe': 'mãe', 'pão': 'pão', vazio: 'va-zi-o', frio: 'fri-o', 'ruído': 'ru-í-do', caixa: 'cai-xa', 'Fone': 'fo-ne', amor: 'a-mor',
}
for (const [p, d] of Object.entries(casos)) assert.equal(div(p), d, p)
assert.deepEqual(silabas('...'), [])

const ton = (p: string) => silabas(p)[tonica(p)]
const tonicas: Record<string, string> = { cidade: 'da', 'ônibus': 'ô', amor: 'mor', 'coração': 'ção', garoa: 'ro', vazio: 'zi', 'café': 'fé', papel: 'pel', 'jovens': 'jo', 'falam': 'fa', luz: 'luz', aqui: 'qui', 'parque': 'par' }
for (const [p, t] of Object.entries(tonicas)) assert.equal(ton(p), t, `tônica de ${p}`)

// contagem: gramaticais e poéticas (elisão + para na última tônica)
const m1 = metrica('A cidade apaga a luz devagar')
assert.equal(m1.gramaticais, 12) // a ci-da-de a-pa-ga a luz de-va-gar
assert.equal(m1.elisoes, 2) // cidade‿apaga, apaga‿a
assert.equal(m1.poeticas, 10)
assert.equal(metrica('[Am]A cidade apaga a [F]luz devagar').poeticas, 10, 'ignora a cifra')
const m2 = metrica('teu riso no vidro, meu peito no frio')
assert.equal(m2.gramaticais, 12); assert.equal(m2.atonasFinais, 1); assert.equal(m2.poeticas, 11)
assert.equal(metrica('o ônibus passa').poeticas, 4, 'o‿ô-ni-bus pas(sa)')
// desfazer a elisão de uma palavra com a seguinte
const m3 = metrica('A cidade apaga a luz devagar', [1])
assert.equal(m3.elisoes, 1); assert.equal(m3.poeticas, 11)
assert.equal(m3.partes[1].junta, false); assert.equal(m3.partes[2].junta, true)
assert.equal(metrica('sozinha e honesta').elisoes, 2, 'h mudo também junta')
assert.deepEqual(metrica(''), { gramaticais: 0, poeticas: 0, partes: [], atonasFinais: 0, elisoes: 0 })

assert.equal(mediana([9, 10, 3, 9]), 9); assert.equal(mediana([]), 0)
console.log('silabas: ok')
