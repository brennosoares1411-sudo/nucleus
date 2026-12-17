import assert from 'node:assert/strict'
import { caminhosComuns, chaveTitulo, ehFeed, feedsDaPagina, googleNoticias, haQuanto, lerNoticias, nomeDoSite, primeiraPagina, resumir, semRepetidas, semVeiculo } from './banca.ts'

const rss = `<?xml version="1.0"?><rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>Portal X</title>
<item><title><![CDATA[Chuva forte em SP]]></title><link>https://x.com/a</link><guid>a1</guid><pubDate>Thu, 17 Dec 2026 10:00:00 -0300</pubDate>
<description><![CDATA[<p><img src="/img/a.jpg"/>Temporal &amp; alagamentos na <b>zona sul</b>.</p>]]></description></item>
<item><title>Com mídia</title><link>/b</link><media:content url="https://cdn/b.jpg" medium="image"/><description>&lt;p&gt;Texto&lt;/p&gt;</description></item>
<item><title>Sem link</title></item>
</channel></rss>`
const r = lerNoticias(rss, 'https://x.com/feed')
assert.equal(r.titulo, 'Portal X'); assert.equal(r.noticias.length, 2)
assert.deepEqual(r.noticias[0], { guid: 'a1', titulo: 'Chuva forte em SP', link: 'https://x.com/a', resumo: 'Temporal & alagamentos na zona sul.', imagem: 'https://x.com/img/a.jpg', publicado_em: '2026-12-17T13:00:00.000Z' })
assert.equal(r.noticias[1].link, 'https://x.com/b'); assert.equal(r.noticias[1].imagem, 'https://cdn/b.jpg'); assert.equal(r.noticias[1].resumo, 'Texto'); assert.equal(r.noticias[1].publicado_em, null)

const atom = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Blog Y</title>
<entry><title>Post</title><link rel="replies" href="https://y.com/p#c"/><link rel="alternate" href="https://y.com/p"/><id>tag:y,1</id><updated>2026-12-16T08:00:00Z</updated><summary>Resumo</summary></entry>
<entry><title>Outro</title><link href="https://y.com/o"/><id>tag:y,2</id></entry></feed>`
const a = lerNoticias(atom)
assert.equal(a.titulo, 'Blog Y'); assert.equal(a.noticias[0].link, 'https://y.com/p'); assert.equal(a.noticias[0].guid, 'tag:y,1'); assert.equal(a.noticias[0].publicado_em, '2026-12-16T08:00:00.000Z')
assert.equal(a.noticias[1].link, 'https://y.com/o')
assert.ok(ehFeed(rss) && ehFeed(atom) && !ehFeed('<!doctype html><html>'))

const html = `<html><head><link rel="alternate" type="application/rss+xml" title="Feed" href="/feed/"><link rel="alternate" type="application/rss+xml" href="/comments/feed/"><link rel="stylesheet" href="/a.css"></head></html>`
assert.deepEqual(feedsDaPagina(html, 'https://z.com.br/noticias'), ['https://z.com.br/feed/'])
assert.equal(caminhosComuns('https://z.com.br/x')[0], 'https://z.com.br/feed')
assert.ok(googleNoticias('inteligência artificial').includes('q=intelig%C3%AAncia%20artificial'))
assert.equal(semVeiculo('Dólar cai a R$ 5 - Folha de S.Paulo'), 'Dólar cai a R$ 5')
assert.equal(nomeDoSite('https://www.g1.globo.com/rss'), 'g1.globo.com')
assert.equal(chaveTitulo('Ação da Petrobras sobe! - G1'), chaveTitulo('acao da petrobras sobe'))
assert.equal(semRepetidas([{ titulo: 'A b' }, { titulo: 'a B - UOL' }, { titulo: 'C' }]).length, 2)
assert.equal(resumir('palavra '.repeat(60), 30), 'palavra palavra palavra…')

const it = (titulo: string, h: number, imagem: string | null, lido = false) => ({ titulo, imagem, lido, publicado_em: `2026-12-17T${String(h).padStart(2, '0')}:00:00.000Z` })
const pp = primeiraPagina([it('velha com foto', 1, 'f'), it('nova sem foto', 9, null), it('meio com foto', 5, 'g'), it('lida', 10, 'h', true), it('Nova sem foto - G1', 8, null)])
assert.equal(pp.manchete?.titulo, 'meio com foto'); assert.deepEqual(pp.destaques.map(x => x.titulo), ['nova sem foto', 'velha com foto']); assert.equal(pp.demais.length, 0)
assert.equal(primeiraPagina([]).manchete, null)
const agora = Date.parse('2026-12-17T12:00:00Z')
assert.equal(haQuanto('2026-12-17T11:59:30Z', agora), 'agora'); assert.equal(haQuanto('2026-12-17T11:48:00Z', agora), 'há 12 min')
assert.equal(haQuanto('2026-12-17T09:00:00Z', agora), 'há 3 h'); assert.equal(haQuanto('2026-12-16T09:00:00Z', agora), 'ontem'); assert.equal(haQuanto('2026-12-12T09:00:00Z', agora), '12 dez')
console.log('banca ok')
