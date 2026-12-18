// Gera o dicionário de rimas do Estúdio (public/estudio/rimas/*.json), um arquivo por rima toante.
// Roda uma vez, à mão: node scripts/estudio-rimas.mjs caminho/stress.vocab.txt.gz caminho/pt_br_50k.txt
// Fonte: dicts-br do Grupo FalaBrasil (MIT), https://gitlab.com/fb-resources/dicts-br (res/stress.vocab.txt.gz:
// as 250 mil palavras mais comuns de um corpus em português, com a posição da vogal tônica).
// Ordem: FrequencyWords de Hermit Dave (conteúdo CC BY-SA 4.0), https://github.com/hermitdave/FrequencyWords
// (content/2018/pt_br/pt_br_50k.txt, palavras de legendas): as mais faladas vêm primeiro.
import { createReadStream, readFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createGunzip } from 'node:zlib'
import { createInterface } from 'node:readline'
import { arquivoDaToante, ordemSugestao, parecePortugues, terminacao } from '../lib/rimas.ts'
import { silabas, tonica } from '../lib/silabas.ts'

const [entrada, freq] = process.argv.slice(2)
if (!entrada || !freq) { console.error('uso: node scripts/estudio-rimas.mjs stress.vocab.txt.gz pt_br_50k.txt'); process.exit(1) }
const posicao = new Map()
for (const l of readFileSync(freq, 'utf8').split('\n')) { const w = l.split(' ')[0]; if (w && !posicao.has(w)) posicao.set(w, posicao.size) }
const ordem = (a, b) => (posicao.get(a) ?? 1e9) - (posicao.get(b) ?? 1e9) || ordemSugestao(a, b)
const POR_RIMA = 300
const saida = 'public/estudio/rimas'

const grupos = new Map() // toante -> perfeita -> palavras
let lidas = 0, guardadas = 0
for await (const linha of createInterface({ input: createReadStream(entrada).pipe(createGunzip()) })) {
  lidas++
  const [palavra, pos] = linha.split('\t')
  if (!palavra || !parecePortugues(palavra)) continue
  // curtas que ninguém fala costumam ser sigla ou sobra do corpus
  if (palavra.length <= 4 && !posicao.has(palavra)) continue
  // a tônica do dicionário tem de cair na sílaba que a regra acha; senão a regra erraria essa palavra
  const sil = silabas(palavra), t = tonica(palavra, sil)
  const ini = sil.slice(0, t).join('').length, fim = ini + sil[t].length
  const letra = Number(pos) - 1
  if (!(letra >= ini && letra < fim)) continue
  const r = terminacao(palavra)
  if (!r || !r.toante) continue
  const g = grupos.get(r.toante) ?? new Map()
  const lista = g.get(r.perfeita) ?? []
  lista.push(palavra); g.set(r.perfeita, lista); grupos.set(r.toante, g)
  guardadas++
}

mkdirSync(saida, { recursive: true })
for (const f of readdirSync(saida)) if (f.endsWith('.json')) rmSync(`${saida}/${f}`)
let arquivos = 0, bytes = 0
for (const [toante, g] of grupos) {
  const obj = {}
  for (const [perf, lista] of [...g].sort((a, b) => b[1].length - a[1].length)) obj[perf] = lista.sort(ordem).slice(0, POR_RIMA)
  const json = JSON.stringify(obj)
  writeFileSync(`${saida}/${arquivoDaToante(toante)}.json`, json)
  arquivos++; bytes += json.length
}
console.log(`lidas ${lidas}, guardadas ${guardadas}, ${arquivos} arquivos, ${(bytes / 1e6).toFixed(1)} MB`)
