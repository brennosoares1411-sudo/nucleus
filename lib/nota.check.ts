import assert from 'node:assert/strict'
import { lerHtmlNota, lerTextoNota, urlDaNota } from './nota.ts'

assert.equal(urlDaNota('https://www.nfce.fazenda.sp.gov.br/qrcode?p=35241212345678000190650010000012341000012345|2|1|1|ABC'), 'https://www.nfce.fazenda.sp.gov.br/qrcode?p=35241212345678000190650010000012341000012345|2|1|1|ABC')
assert.equal(urlDaNota('http://www.fazenda.pr.gov.br/nfce/qrcode?p=1'), 'http://www.fazenda.pr.gov.br/nfce/qrcode?p=1')
assert.equal(urlDaNota('https://evil.com/?p=1'), null)
assert.equal(urlDaNota('https://sp.gov.br.evil.com/?p=1'), null)
assert.equal(urlDaNota('qualquer coisa'), null)

const html = `<table id="tabResult">
<tr id="Item + 1"><td valign="top"><span class="txtTit">LEITE UHT INT ITAMBE 1L</span><span class="RCod">(Código: 7896051111 )</span><br /><span class="Rqtd"><strong>Qtde.:</strong>2</span><span class="RUN"><strong>UN: </strong>UN</span><span class="RvlUnit"><strong>Vl. Unit.:</strong>&nbsp;4,99</span></td><td class="txtTit noWrap" valign="top" align="right">Vl. Total<br /><span class="valor">9,98</span></td></tr>
<tr id="Item + 2"><td><span class="txtTit">BANANA PRATA KG</span><span class="RCod">(Código: 2001 )</span><br /><span class="Rqtd"><strong>Qtde.:</strong>0,852</span><span class="RUN"><strong>UN: </strong>KG</span></td></tr>
<tr id="Item + 3"><td><span class="txtTit">LEITE UHT INT ITAMBE 1L</span><span class="Rqtd"><strong>Qtde.:</strong>1</span><span class="RUN"><strong>UN: </strong>UN</span></td></tr>
<tr id="Item + 4"><td><span class="txtTit">DET YPE CL&#193;SSICO 500ML</span><span class="Rqtd"><strong>Qtde.:</strong>3</span><span class="RUN"><strong>UN: </strong>UN</span></td></tr>
</table>`
assert.deepEqual(lerHtmlNota(html), [
  { bruto: 'LEITE UHT INT ITAMBE 1L', quantidade: 3, unidade: 'un', preco: 4.99, precoUn: 'un' }, // o preço vem da 1ª leitura
  { bruto: 'BANANA PRATA KG', quantidade: 852, unidade: 'g' },
  { bruto: 'DET YPE CLÁSSICO 500ML', quantidade: 3, unidade: 'un' },
])

const colado = `SUPERMERCADO EXEMPLO LTDA
CNPJ: 12.345.678/0001-90
Rua Tal, 100, Vila Prudente, São Paulo, SP
LEITE UHT INT ITAMBE 1L (Código: 7896051111 )
Qtde.:2 UN: UN Vl. Unit.:   4,99
Vl. Total
9,98
BANANA PRATA KG
(Código: 2001 )
Qtde.:0,852 UN: KG Vl. Unit.:   5,99
Vl. Total
5,10
Qtd. total de itens: 2`
assert.deepEqual(lerTextoNota(colado), [
  { bruto: 'LEITE UHT INT ITAMBE 1L', quantidade: 2, unidade: 'un', preco: 4.99, precoUn: 'un' },
  { bruto: 'BANANA PRATA KG', quantidade: 852, unidade: 'g', preco: 5.99, precoUn: 'kg' },
])
console.log('nota.check ok')
