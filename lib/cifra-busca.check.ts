// node lib/cifra-busca.check.ts
import assert from 'node:assert/strict'
import { buscaCifraClub, extrairCifraClub, slug, urlsCifraClub } from './cifra-busca.ts'
import { converterCifra } from './cifra-site.ts'

assert.equal(slug('Anavitória'), 'anavitoria'); assert.equal(slug('Cecília'), 'cecilia')
assert.equal(slug('Você & Eu (Ao Vivo)'), 'voce-e-eu'); assert.equal(slug("Don't Stop"), 'dont-stop')
assert.deepEqual(urlsCifraClub('Caju', 'Liniker'), ['https://www.cifraclub.com.br/liniker/caju/'])
assert.deepEqual(urlsCifraClub('Mim', 'Marina Sena feat. Fulano'), ['https://www.cifraclub.com.br/marina-sena-feat-fulano/mim/', 'https://www.cifraclub.com.br/marina-sena/mim/'])
assert.match(buscaCifraClub('Caju', 'Liniker'), /q=Caju%20Liniker$/)

const html = `<html><span id="cifra_tom">tom: <a class="js-modal-trigger" href="#">G</a></span>
<div class="cifra_cnt"><pre>[Intro] <b>G</b>  <b>D</b>

<b>G</b>          <b>Em</b>
Hoje eu acordei &amp; vi
<span class="tablatura"><span class="cnt">E|---3---|</span></span>
</pre></div></html>`
const r = extrairCifraClub(html)!
assert.equal(r.tom, 'G'); assert.doesNotMatch(r.texto, /E\|/)
assert.match(r.texto, /Hoje eu acordei & vi/)
assert.equal(converterCifra(r.texto), '# Intro\n[G] [D]\n\n[G]Hoje eu aco[Em]rdei & vi')
assert.equal(extrairCifraClub('<html>nada</html>'), null)
console.log('cifra-busca ok')
