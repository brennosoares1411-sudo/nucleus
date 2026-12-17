// Junta cada direção num HTML único (CSS e JS embutidos) em ../, para abrir direto no navegador ou no app.
// Uso: node prototipos/m1-estudos/fonte/montar.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const aqui = dirname(fileURLToPath(import.meta.url))
const SAIDA = { 'a.html': 'a-sala-de-aula.html', 'b.html': 'b-diorama.html', 'c.html': 'c-cartaz.html', 'd.html': 'd-como-hoje.html' }
for (const [fonte, destino] of Object.entries(SAIDA)) {
  let s
  try { s = readFileSync(join(aqui, fonte), 'utf8') } catch { continue }
  s = s.replace(/<!--INLINE (\S+)-->/g, (_, arq) => {
    const c = readFileSync(join(aqui, arq), 'utf8').replace(/<\/script/gi, '<\\/script')
    return arq.endsWith('.css') ? `<style>\n${c}\n</style>` : `<script>\n${c}\n</script>`
  })
  writeFileSync(join(aqui, '..', destino), s)
  console.log(destino, Math.round(s.length / 1024) + ' KB')
}
