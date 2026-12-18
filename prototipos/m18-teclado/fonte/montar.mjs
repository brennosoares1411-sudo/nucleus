// Junta cada direção num HTML único (CSS, JS, Tone.js, abcjs e as amostras de piano embutidos) em ../,
// para abrir direto no navegador ou no app, sem internet além da fonte Archivo.
// Uso (na raiz do repositório, depois de npm ci): node prototipos/m18-teclado/fonte/montar.mjs [caminho-da-abcjs]
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const aqui = dirname(fileURLToPath(import.meta.url)), raiz = join(aqui, '..', '..', '..')
const abcjs = [process.argv[2], join(raiz, 'node_modules/abcjs/dist/abcjs-basic-min.js')].find(p => p && existsSync(p))
const AMOSTRAS = ['Ds2', 'A2', 'Ds3', 'A3', 'Ds4', 'A4', 'Ds5']
const VENDOR = {
  tone: () => readFileSync(join(raiz, 'node_modules/tone/build/Tone.js'), 'utf8'),
  abcjs: () => abcjs ? readFileSync(abcjs, 'utf8') : '/* abcjs não encontrada: a partitura fica desligada */',
  piano: () => 'window.PIANO_B64=' + JSON.stringify(Object.fromEntries(AMOSTRAS.map(n => [n, readFileSync(join(raiz, 'public/estudio/piano', n + '.mp3')).toString('base64')]))),
}
const SAIDA = { 'a.html': 'a-pista.html', 'b.html': 'b-sala.html', 'c.html': 'c-caderno.html', 'd.html': 'd-sala-caderno.html' }
for (const [fonte, destino] of Object.entries(SAIDA)) {
  if (!existsSync(join(aqui, fonte))) continue
  let s = readFileSync(join(aqui, fonte), 'utf8')
  s = s.replace(/<!--INLINE (\S+)-->/g, (_, arq) => {
    const c = (arq.startsWith('vendor:') ? VENDOR[arq.slice(7)]() : readFileSync(join(aqui, arq), 'utf8')).replace(/<\/script/gi, '<\\/script')
    return arq.endsWith('.css') ? `<style>\n${c}\n</style>` : `<script>\n${c}\n</script>`
  })
  writeFileSync(join(aqui, '..', destino), s)
  console.log(destino, Math.round(s.length / 1024) + ' KB')
}
