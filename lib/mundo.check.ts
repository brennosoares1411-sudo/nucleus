// node lib/mundo.check.ts
import assert from 'node:assert/strict'
import { atrasado, candidatos, doLink, lerMeta, lerPagina, lerTakeout, lerVCard, lerVtex, menorPreco, numeroPreco, perguntar, proximoAniversario, queda, reconhecer, sortear } from './mundo.ts'

// Pessoas
assert.deepEqual(proximoAniversario('1996-12-14', '2026-12-09'), { data: '2026-12-14', faltam: 5, idade: 30 })
assert.deepEqual(proximoAniversario('1900-01-08', '2026-12-09'), { data: '2027-01-08', faltam: 30, idade: null })
assert.equal(proximoAniversario('2000-02-29', '2027-01-01').data, '2027-03-01')
assert.equal(proximoAniversario('1990-12-09', '2026-12-09').faltam, 0)
assert.equal(atrasado(null, null, '2026-12-09'), false)
assert.equal(atrasado(30, '2026-11-01', '2026-12-09'), true)
const gente = [{ id: 'a', nome: 'Marina Alves', apelido: 'Má' }, { id: 'b', nome: 'João Lima' }, { id: 'c', nome: 'João Souza' }]
assert.equal(reconhecer('marina', gente), 'a')
assert.equal(reconhecer('MA', gente), 'a')
assert.equal(reconhecer('joao', gente), null) // dois Joões: não chuta

// Importação
const vcf = 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Alves;Marina;;;\r\nFN:Marina Alves\r\nitem1.TEL;type=CELL:+55 11 9\r\n 9999-0000\r\nBDAY:1604-12-14\r\nEND:VCARD\r\nBEGIN:VCARD\r\nVERSION:2.1\r\nN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:;Jo=C3=A3o;;;\r\nEND:VCARD\r\n'
assert.deepEqual(lerVCard(vcf), [{ nome: 'Marina Alves', telefone: '+55 11 99999-0000', aniversario: '1900-12-14' }, { nome: 'João' }])
assert.equal(lerMeta({ relationships_following: [{ title: 'ana.b', string_list_data: [{ href: 'x' }] }] })[0].instagram, 'ana.b')
assert.equal(lerMeta([{ string_list_data: [{ value: 'caio' }] }])[0].nome, 'caio')
assert.equal(lerMeta({ friends_v2: [{ name: 'JoÃ£o' }] })[0].nome, 'João')
assert.throws(() => lerMeta({}))

// Lugares
assert.deepEqual(doLink('https://www.google.com/maps/place/Bar+Esquina/@-23.5,-46.6,17z/data=!3d-23.561!4d-46.682'), { nome: 'Bar Esquina', lat: -23.561, lng: -46.682 })
const csv = lerTakeout('Title,Note,URL,Comment\n"Café, Aurora",bom,https://www.google.com/maps/place/Caf%C3%A9/data=x,\n')
assert.equal(csv[0].nome, 'Café, Aurora'); assert.equal(csv[0].lat, undefined)
const geo = lerTakeout(JSON.stringify({ features: [{ geometry: { coordinates: [-46.6, -23.5] }, properties: { location: { name: 'Mirante' } } }, { geometry: { coordinates: [0, 0] }, properties: { Title: 'Sem ponto' } }] }))
assert.equal(geo[0].lat, -23.5); assert.equal(geo[1].lat, undefined)
const lugares = [{ id: '1', tipo: 'Bar', preco: 2, bairro: null, visitas: 1 }, { id: '2', tipo: 'Bar', preco: 3, bairro: null, visitas: 0 }]
assert.equal(candidatos(lugares, { precoMax: 2 }).length, 1)
assert.equal(candidatos(lugares, { fui: 'novo' })[0].id, '2')
assert.equal(sortear(lugares, '1', 0)!.id, '2')
assert.equal(sortear([lugares[0]], '1', 0.9)!.id, '1')
assert.equal(sortear([], null, 0), null)

// Wishlist
assert.equal(menorPreco([{ preco: null }, { preco: 20 }, { preco: 10 }]), 10)
assert.deepEqual(queda([{ data: '2026-01-01', valor: 100 }, { data: '2026-01-02', valor: 80 }, { data: '2026-01-03', valor: 80 }]), { de: 100, pct: 20 })
assert.equal(queda([{ data: '2026-01-01', valor: 80 }, { data: '2026-01-02', valor: 100 }]), null)
assert.equal(queda([]), null)
assert.equal(perguntar('2026-10-01T10:00:00Z', null, '2026-12-09'), true)
assert.equal(perguntar('2026-10-01T10:00:00Z', '2026-12-01', '2026-12-09'), false)
assert.equal(numeroPreco('R$ 1.299,90'), 1299.9); assert.equal(numeroPreco('1299.90'), 1299.9); assert.equal(numeroPreco('1.299'), 1299); assert.equal(numeroPreco('0'), null)
assert.deepEqual(lerPagina('<script type="application/ld+json">{"@type":"Product","name":"Fone","image":["u.jpg"],"offers":{"@type":"Offer","price":"199.90"}}</script>'), { nome: 'Fone', preco: 199.9, imagem: 'u.jpg' })
assert.equal(lerPagina('<meta property="product:price:amount" content="89,90"><title>X</title>').preco, 89.9)
assert.equal(lerPagina('<title>Verificação</title>').preco, null)
assert.equal(lerVtex([{ productName: 'Geladeira', items: [{ sellers: [{ commertialOffer: { Price: 0 } }, { commertialOffer: { Price: 3599, AvailableQuantity: 5 } }] }] }]).preco, 3599)

console.log('mundo: ok')
