// Dados de exemplo do protótipo. Ingrediente: nome:quantidade:unidade:seção (H hortifruti, C carnes, L laticínios, M mercearia, P padaria)
const FOTOS = new Set(['feijoada'])
const SEC = { H: 'Hortifruti', C: 'Carnes e peixes', L: 'Frios e laticínios', M: 'Mercearia', P: 'Padaria' }
const ING = s => s.split('|').map(x => { const [n, q, u, c] = x.split(':'); return { n, q: q ? +q : null, u, c } })
const R = [
  ['frango', 'Frango assado com legumes', 50, 4, 'Dia a dia', '#e8622c', 'Sobrecoxa de frango:800:g:C|Batata:500:g:H|Cenoura:200:g:H|Alho:4:dentes:H|Limão:1:un:H', 'Tempere o frango com alho e limão e deixe descansar 10 minutos.|Espalhe os legumes na assadeira e ponha o frango por cima.|Asse por 40 minutos a 200 graus, até dourar.', 1, 5, 'proteina'],
  ['estrog', 'Strogonoff de carne', 30, 4, 'Dia a dia', '#d9742b', 'Patinho em tiras:600:g:C|Creme de leite:200:g:L|Cogumelo:150:g:H|Cebola:1:un:H|Extrato de tomate:2:colheres:M', 'Doure a carne em fogo alto, aos poucos.|Junte a cebola e o cogumelo e refogue por 5 minutos.|Misture o extrato e o creme de leite e desligue antes de ferver.', 1, 4, 'proteina'],
  ['sopa', 'Sopa de abóbora', 35, 3, 'Sopas', '#e98a15', 'Abóbora:700:g:H|Cebola:1:un:H|Gengibre:10:g:H|Creme de leite:100:g:L', 'Refogue a cebola e o gengibre.|Junte a abóbora em cubos, cubra com água e cozinhe por 20 minutos.|Bata tudo e finalize com o creme.', 1, 4, ''],
  ['omelete', 'Omelete de queijo e tomate', 10, 1, 'Rápidas', '#f0b429', 'Ovo:3:un:M|Queijo minas:60:g:L|Tomate:1:un:H', 'Bata os ovos com uma pitada de sal.|Despeje na frigideira quente e espalhe o queijo e o tomate.|Dobre quando as bordas soltarem, cerca de 3 minutos.', 0, 4, 'proteina'],
  ['lasanha', 'Lasanha à bolonhesa', 90, 6, 'Massas', '#c8321f', 'Massa de lasanha:500:g:M|Carne moída:500:g:C|Molho de tomate:680:g:M|Muçarela:400:g:L|Presunto:200:g:L', 'Refogue a carne e junte o molho. Cozinhe por 15 minutos.|Monte em camadas: molho, massa, presunto e queijo.|Asse por 35 minutos e espere 10 antes de cortar.', 1, 5, ''],
  ['macarrao', 'Macarrão à bolonhesa', 30, 3, 'Massas', '#d4452a', 'Espaguete:300:g:M|Carne moída:300:g:C|Molho de tomate:340:g:M|Alho:2:dentes:H', 'Cozinhe a massa por 9 minutos.|Refogue o alho e a carne até dourar.|Junte o molho, cozinhe por 10 minutos e misture à massa.', 0, 4, ''],
  ['salmao', 'Salmão grelhado', 20, 2, 'Rápidas', '#f07f5a', 'Salmão:400:g:C|Limão:1:un:H|Azeite:2:colheres:M', 'Seque bem o salmão e tempere com sal.|Grelhe por 4 minutos de cada lado.|Finalize com limão.', 0, null, 'proteina'],
  ['feijoada', 'Feijoada', 180, 10, 'Fim de semana', '#5b3a29', 'Feijão preto:1000:g:M|Costelinha salgada:500:g:C|Linguiça:400:g:C|Laranja:3:un:H|Couve:1:maço:H', 'Deixe as carnes de molho na véspera.|Cozinhe o feijão com as carnes por 120 minutos.|Engrosse o caldo e sirva com couve e laranja.', 1, 5, ''],
  ['moqueca', 'Moqueca', 45, 4, 'Fim de semana', '#eda020', 'Peixe em postas:800:g:C|Leite de coco:400:ml:M|Pimentão:2:un:H|Tomate:3:un:H|Coentro:1:maço:H', 'Tempere o peixe com limão e sal.|Monte camadas de legumes e peixe na panela.|Junte o leite de coco e cozinhe por 25 minutos sem mexer.', 0, null, ''],
  ['salada', 'Salada caesar', 15, 2, 'Rápidas', '#6a9a3b', 'Alface romana:1:un:H|Peito de frango:200:g:C|Parmesão:40:g:L|Pão:2:fatias:P', 'Grelhe o frango e fatie.|Toste o pão em cubos por 5 minutos.|Misture tudo com o molho na hora de servir.', 0, 3, ''],
  ['carne', 'Carne moída com legumes', 25, 4, 'Dia a dia', '#a5482a', 'Carne moída:500:g:C|Cenoura:150:g:H|Vagem:150:g:H|Cebola:1:un:H', 'Refogue a cebola e doure a carne.|Junte os legumes picados e tampe por 10 minutos.', 0, 4, 'proteina'],
  ['granola', 'Iogurte com granola e fruta', 5, 1, 'Café da manhã', '#b04a7a', 'Iogurte natural:170:g:L|Granola:40:g:M|Banana:1:un:H', 'Ponha o iogurte na tigela e cubra com a granola e a fruta.', 0, 4, ''],
  ['panqueca', 'Panqueca de banana', 15, 2, 'Café da manhã', '#d99a3c', 'Banana:2:un:H|Ovo:2:un:M|Aveia:60:g:M', 'Amasse a banana com os ovos e a aveia.|Doure pequenas porções por 2 minutos de cada lado.', 0, null, ''],
  ['paoq', 'Pão de queijo', 40, 20, 'Lanches', '#e0b04a', 'Polvilho azedo:500:g:M|Leite:250:ml:L|Queijo minas:200:g:L|Ovo:2:un:M', 'Escalde o polvilho com leite e óleo quentes.|Junte os ovos e o queijo e sove.|Faça bolinhas e asse por 25 minutos.', 1, 5, ''],
  ['bolo', 'Bolo de cenoura', 55, 12, 'Doces', '#e2701a', 'Cenoura:300:g:H|Ovo:4:un:M|Farinha de trigo:300:g:M|Açúcar:300:g:M|Chocolate em pó:100:g:M', 'Bata a cenoura com os ovos e o óleo.|Misture os secos e asse por 40 minutos.|Cubra com a calda quente.', 0, 5, ''],
  ['brig', 'Brigadeiro', 20, 25, 'Doces', '#6b3b22', 'Leite condensado:395:g:M|Chocolate em pó:40:g:M|Manteiga:20:g:L', 'Cozinhe tudo em fogo baixo, mexendo por 12 minutos.|Espere esfriar e enrole.', 0, null, ''],
  ['wrap', 'Wrap de atum', 10, 1, 'Rápidas', '#1f8a70', 'Pão folha:1:un:P|Atum:120:g:M|Alface romana:2:folhas:H|Requeijão:30:g:L', 'Misture o atum com o requeijão.|Recheie, enrole firme e corte ao meio.', 0, null, ''],
  ['abobora', 'Abóbora assada', 35, 4, 'Dia a dia', '#e88f1c', 'Abóbora:700:g:H|Azeite:2:colheres:M|Alecrim:1:ramo:H', 'Corte em cubos e tempere.|Asse por 30 minutos a 200 graus.', 0, 4, 'legume'],
  ['brocolis', 'Brócolis no alho', 12, 3, 'Dia a dia', '#3f8f4a', 'Brócolis:400:g:H|Alho:3:dentes:H|Azeite:2:colheres:M', 'Cozinhe o brócolis no vapor por 5 minutos.|Doure o alho no azeite e misture.', 0, null, 'legume'],
].map(([id, nome, tempo, porc, col, cor, ing, pas, fav, nota, parte]) => ({
  id, nome, tempo, porc, col, cor, ing: ING(ing), fav: !!fav, nota, parte, obs: '', testar: nota == null, rasc: false,
  pas: pas.split('|').map(t => ({ t, timer: +(t.match(/(\d+) minutos/) || [])[1] || null })),
}))
R.push({ id: 'ras1', nome: 'Torta salgada de liquidificador', tempo: 50, porc: 8, col: 'Lanches', cor: '#c65b8a', ing: ING('Farinha de trigo:250:g:M|Ovo:3:un:M|Frango desfiado:300:g:C'), pas: [{ t: 'Bata a massa e monte com o recheio.', timer: null }, { t: 'Asse por 40 minutos.', timer: 40 }], fav: false, nota: null, parte: '', obs: '', testar: false, rasc: true })

// Estoque: null = sem validade perto; data = vence nesse dia
const EST = { 'Abóbora': '2026-12-30', 'Queijo minas': '2026-12-31', 'Creme de leite': null, 'Cebola': null, 'Alho': null, 'Ovo': null, 'Tomate': '2026-12-31', 'Banana': null, 'Granola': null, 'Iogurte natural': null, 'Azeite': null, 'Gengibre': null, 'Aveia': null, 'Limão': null, 'Farinha de trigo': null, 'Açúcar': null, 'Espaguete': null, 'Molho de tomate': null }
const r = id => ({ r: id }), t = nome => ({ t: nome })
const MARM = [
  { id: 'm0', itens: [t('Arroz e feijão'), r('carne'), r('brocolis')], n: 4, aj: 0, vence: '2026-12-23' },
  { id: 'm1', itens: [t('Arroz e feijão'), r('frango'), r('abobora')], n: 5, aj: 0, vence: '2026-12-31' },
]
const REF = []
{ let k = 0
  const p = (d, tipo, itens, mais = {}) => REF.push({ id: 'x' + k++, d, tipo, itens, esp: 'receita', ...mais })
  // semana passada
  for (const [d, a, j] of [['21', 'm0', 'sopa'], ['22', 'm0', 'm0'], ['23', 'm0', 'omelete'], ['24', 'macarrao', ''], ['25', '', 'wrap'], ['26', 'frango', 'macarrao'], ['27', 'lasanha', 'salada']])
    for (const [tipo, v] of [['almoco', a], ['jantar', j]]) if (v) { const m = MARM.find(x => x.id === v); p('2026-12-' + d, tipo, m ? m.itens : [r(v)], m ? { mar: v } : {}) }
  p('2026-12-24', 'jantar', [t('Ceia de Natal')], { esp: 'fora' }); p('2026-12-25', 'almoco', [t('Almoço em família')], { esp: 'fora' })
  for (const d of ['21', '22', '23', '26']) p('2026-12-' + d, 'cafe', [r('granola')])
  // começo do mês
  const giro = ['estrog', 'frango', 'macarrao', 'carne', 'omelete', 'sopa', 'lasanha', 'salada']
  for (let d = 1; d <= 20; d++) { const s = '2026-12-' + String(d).padStart(2, '0'); p(s, 'almoco', [r(giro[Math.floor(d / 4) % 4])]); if (d % 5) p(s, 'jantar', [r(giro[(d * 3) % 8])]) }
  // esta semana
  const m1 = MARM[1].itens
  p('2026-12-28', 'cafe', [r('granola')]); p('2026-12-28', 'almoco', m1, { mar: 'm1' }); p('2026-12-28', 'lanche', [t('Banana')]); p('2026-12-28', 'jantar', m1, { mar: 'm1' })
  p('2026-12-29', 'cafe', [r('panqueca')]); p('2026-12-29', 'almoco', m1, { mar: 'm1' }); p('2026-12-29', 'lanche', [r('paoq')]); p('2026-12-29', 'jantar', [r('sopa')])
  p('2026-12-30', 'cafe', [r('granola')]); p('2026-12-30', 'almoco', m1, { mar: 'm1' })
  p('2026-12-31', 'almoco', m1, { mar: 'm1' }); p('2026-12-31', 'jantar', [t('Ceia de Ano-Novo')], { esp: 'fora' })
  p('2027-01-01', 'almoco', [r('lasanha')]); p('2027-01-03', 'almoco', [r('moqueca')])
  p('2027-01-10', 'almoco', [r('feijoada')]); p('2027-01-08', 'jantar', [t('Pizza')], { esp: 'delivery' })
}
const EPOCA = ['Manga', 'Abacaxi', 'Ameixa', 'Pêssego', 'Uva', 'Abobrinha', 'Beterraba', 'Quiabo', 'Pepino', 'Tomate']
const TROCAS = { 'Creme de leite': ['Iogurte natural com 1 colher de amido', 'Leite de coco'], 'Batata': ['Mandioquinha', 'Abóbora em cubos'], padrao: ['Algo parecido que você já tenha', 'Dá para deixar de fora nesta receita'] }
