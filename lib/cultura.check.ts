// node lib/cultura.check.ts
import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import { episodioHoje, lerCsv, lerLetterboxd, limparIsbn, parTmdb, progresso, proximoEpisodio } from './cultura.ts'
import { lerZip } from './zip.ts'

// CSV: aspas, vírgula dentro, aspas duplas e quebra de linha dentro do campo
assert.deepEqual(lerCsv('Date,Name,Year\r\n2024-01-02,"Amor, Sublime Amor",1961\n2024-01-03,"Ele disse ""oi""",2020\n'),
  [{ date: '2024-01-02', name: 'Amor, Sublime Amor', year: '1961' }, { date: '2024-01-03', name: 'Ele disse "oi"', year: '2020' }])
assert.deepEqual(lerCsv('a,b\n"x\ny",2'), [{ a: 'x\ny', b: '2' }])

// Letterboxd: junta watched + ratings + diary + reviews + watchlist
const lb = lerLetterboxd({
  'letterboxd-x/watched.csv': 'Date,Name,Year,Letterboxd URI\n2023-05-01,Pequenas Ruínas,2019,https://boxd.it/a\n2023-06-01,Casa de Vidro,2021,https://boxd.it/b\n',
  'letterboxd-x/ratings.csv': 'Date,Name,Year,Letterboxd URI,Rating\n2023-05-02,Pequenas Ruínas,2019,https://boxd.it/a,4.5\n',
  'letterboxd-x/diary.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2023-05-03,Pequenas Ruínas,2019,https://boxd.it/a,4.5,,,2023-05-01\n2024-02-01,Pequenas Ruínas,2019,https://boxd.it/a,5,Yes,,2024-01-30\n',
  'letterboxd-x/reviews.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n2023-06-02,Casa de Vidro,2021,https://boxd.it/b,3,,"Bom, mas longo.",,2023-06-01\n',
  'letterboxd-x/watchlist.csv': 'Date,Name,Year,Letterboxd URI\n2024-03-01,Lume,2026,https://boxd.it/c\n2024-03-01,Casa de Vidro,2021,https://boxd.it/b\n',
})
assert.equal(lb.length, 3)
assert.deepEqual(lb.find(f => f.nome === 'Pequenas Ruínas'), { nome: 'Pequenas Ruínas', ano: 2019, estado: 'vi', nota: 5, visto_em: '2024-01-30', comentario: null })
const cv = lb.find(f => f.nome === 'Casa de Vidro')!
assert.deepEqual([cv.estado, cv.nota, cv.comentario], ['vi', 3, 'Bom, mas longo.']) // watchlist não rebaixa quem já foi visto
assert.equal(lb.find(f => f.nome === 'Lume')!.estado, 'quero')

// Par com o TMDB: título + ano; ambíguo vai para revisão
const c = [{ id: 1, titulo: 'Dois Verões', ano: 2017 }, { id: 2, titulo: 'Dois Verões', ano: 2011 }, { id: 3, titulo: 'Dois Verões em Roma', ano: 2017 }]
assert.equal(parTmdb('dois verões', 2017, c)?.id, 1)
assert.equal(parTmdb('Dois Verões', 2018, c)?.id, 1) // ±1 ano
assert.equal(parTmdb('Dois Verões', null, c), null)
assert.equal(parTmdb('Dois Verões', 2017, [...c, { id: 4, titulo: 'Dois Verões', ano: 2017 }]), null)
assert.equal(parTmdb('Amélie', 2001, [{ id: 9, titulo: 'O Fabuloso Destino de Amélie Poulain', original: 'Amélie', ano: 2001 }])?.id, 9)

// Episódio novo
assert.deepEqual(proximoEpisodio({ next_episode_to_air: { air_date: '2026-12-10', season_number: 1, episode_number: 6, name: 'Maré' } }), { data: '2026-12-10', info: 'T1 · ep. 6 · Maré' })
assert.equal(proximoEpisodio({ next_episode_to_air: null }), null)
assert.equal(episodioHoje('vendo', '2026-12-10', '2026-12-10'), true)
assert.equal(episodioHoje('quero', '2026-12-10', '2026-12-10'), false)
assert.equal(progresso(142, 288), 49)
assert.equal(progresso(null, 288), 0)
assert.equal(limparIsbn('978-85-359-0277-5'), '9788535902775')
assert.equal(limparIsbn('123'), null)

// Zip: um arquivo guardado e um comprimido
const ent = (nome: string, dados: Buffer, metodo: number) => ({ nome: Buffer.from(nome), metodo, dados: metodo === 8 ? deflateRawSync(dados) : dados, tam: dados.length })
const arq = [ent('a/watched.csv', Buffer.from('Name\nÁ'), 8), ent('b.txt', Buffer.from('oi'), 0)]
const partes: Buffer[] = [], central: Buffer[] = []
let off = 0
for (const e of arq) {
  const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(e.metodo, 8); h.writeUInt32LE(e.dados.length, 18); h.writeUInt32LE(e.tam, 22); h.writeUInt16LE(e.nome.length, 26)
  const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(e.metodo, 10); ch.writeUInt32LE(e.dados.length, 20); ch.writeUInt32LE(e.tam, 24); ch.writeUInt16LE(e.nome.length, 28); ch.writeUInt32LE(off, 42)
  partes.push(h, e.nome, e.dados); central.push(ch, e.nome); off += 30 + e.nome.length + e.dados.length
}
const cd = Buffer.concat(central), fim = Buffer.alloc(22); fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(arq.length, 10); fim.writeUInt32LE(cd.length, 12); fim.writeUInt32LE(off, 16)
const zip = Buffer.concat([...partes, cd, fim])
const lido = await lerZip(zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.length))
assert.equal(new TextDecoder().decode(lido['a/watched.csv']), 'Name\nÁ')
assert.equal(new TextDecoder().decode(lido['b.txt']), 'oi')
await assert.rejects(() => lerZip(new ArrayBuffer(40)), /zip/)
console.log('cultura.check: ok')
