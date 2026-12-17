import assert from 'node:assert/strict'
import { desescapar, duracao, falta, fimDaFila, horas, lerFeed, mmss } from './radio.ts'

assert.equal(duracao('1:02:03'), 3723); assert.equal(duracao('62:03'), 3723); assert.equal(duracao('3723'), 3723); assert.equal(duracao('abc'), null); assert.equal(duracao(null), null)
assert.equal(desescapar('<![CDATA[Café &amp; <b>prosa</b>]]>'), 'Café & prosa')
assert.equal(desescapar('Tom &#38; Jerry &#xE9;'), 'Tom & Jerry é')
const xml = `<?xml version="1.0"?><rss xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel>
<title><![CDATA[Café da Manhã]]></title><itunes:author>Folha</itunes:author><itunes:image href="https://img/capa.jpg"/>
<item><title>Ep. 2 &amp; mais</title><guid isPermaLink="false">ep-2</guid><pubDate>Tue, 15 Dec 2026 06:00:00 -0300</pubDate>
<enclosure url="http://cdn/ep2.mp3" length="1" type="audio/mpeg"/><itunes:duration>25:10</itunes:duration><itunes:image href="https://img/ep2.jpg"/></item>
<item><title>Sem áudio</title><guid>x</guid></item>
<item><title>Ep. 1</title><enclosure type="audio/mpeg" url="https://cdn/ep1.mp3"/><itunes:duration>1500</itunes:duration></item>
</channel></rss>`
const f = lerFeed(xml)
assert.equal(f.titulo, 'Café da Manhã'); assert.equal(f.autor, 'Folha'); assert.equal(f.capa, 'https://img/capa.jpg')
assert.equal(f.episodios.length, 2)
assert.deepEqual(f.episodios[0], { guid: 'ep-2', titulo: 'Ep. 2 & mais', audio: 'https://cdn/ep2.mp3', publicado_em: '2026-12-15T09:00:00.000Z', duracao: 1510, capitulo: null })
assert.equal(f.episodios[1].guid, 'https://cdn/ep1.mp3') // sem guid: usa o áudio
assert.equal(lerFeed(xml, 1).episodios.length, 1)
const semImg = lerFeed('<rss><channel><title>X</title><image><url> https://i/x.png </url></image></channel></rss>')
assert.equal(semImg.capa, 'https://i/x.png'); assert.equal(semImg.episodios.length, 0)

assert.equal(mmss(65), '1:05'); assert.equal(mmss(3723), '1:02:03')
assert.equal(horas(1500), '25 min'); assert.equal(horas(5400), '1,5 h'); assert.equal(horas(40 * 3600), '40 h')
assert.equal(falta({ duracao: 1500, pos: 0, terminado: false }), '25 min')
assert.equal(falta({ duracao: 1500, pos: 300, terminado: false }), 'faltam 20 min')
assert.equal(falta({ duracao: null, pos: 65, terminado: false }), 'parou em 1:05')
assert.equal(falta({ duracao: 10, pos: 0, terminado: true }), 'ouvido')
assert.equal(fimDaFila([null, 3, 1]), 4); assert.equal(fimDaFila([]), 1)
console.log('radio ok')
