// Fase 2 · base comum dos 3 protótipos de Finanças. Carregar ANTES de ../comum.js.
// ponytail: protótipo descartável; dados fictícios. A lógica real (fatura, parcelas, mês pelo salário) vai para lib/ com teste.

const HOJE = new Date(2026, 11, 16); // quarta, 16 de dezembro de 2026
const dt = (m, d) => new Date(2026, m, d); // m: 10 = nov, 11 = dez, 12 = jan/2027
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const nomeMes = m => MESES[((m % 12) + 12) % 12];
const Mes = m => nomeMes(m)[0].toUpperCase() + nomeMes(m).slice(1);
const mesCurto = m => nomeMes(m).slice(0, 3);
const idxMes = d => (d.getFullYear() - 2026) * 12 + d.getMonth();
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const brl0 = v => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
const dm = d => `${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const diaLongo = d => { const n = Math.round((d - HOJE) / 864e5); return n === 0 ? 'Hoje' : n === -1 ? 'Ontem' : n === 1 ? 'Amanhã' : `${SEMANA[d.getDay()]}, ${d.getDate()} de ${nomeMes(d.getMonth())}`; };

// Mês financeiro: começa no dia em que o salário cai (5º dia útil, sábado conta), confirmado pelo usuário.
const SALARIOS = { 10: dt(10, 7), 11: dt(11, 5), 12: dt(12, 7), 13: dt(13, 5), 14: dt(14, 5) };
const MES_ATUAL = 11;
const mesFin = d => +Object.keys(SALARIOS).filter(m => SALARIOS[m] <= d).pop();
const FIM_MES = new Date(SALARIOS[12] - 864e5);
const DIAS_RESTANTES = Math.round((SALARIOS[12] - HOJE) / 864e5);

const CONTAS = [
  { id: 'bradesco', nome: 'Bradesco', tipo: 'Conta corrente', marca: 'bradesco', saldo: 2418.30, atualizado: dt(11, 15), fonte: 'OFX' },
  { id: 'nubank', nome: 'Nubank', tipo: 'Cartão de crédito', marca: 'nubank', limite: 6000, fecha: 7, vence: 14, atualizado: dt(11, 16), fonte: 'CSV' },
  { id: 'caixinha', nome: 'Caixinha', tipo: 'Guardado no Nubank', marca: 'nubank', saldo: 6200, atualizado: dt(11, 5), fonte: 'manual' },
  { id: 'vr', nome: 'VR', tipo: 'Vale-refeição', marca: 'vr', saldo: 214.60, recarga: 360, atualizado: dt(11, 15), fonte: 'manual' },
  { id: 'santander', nome: 'Santander', tipo: 'Conta corrente', marca: 'santander', saldo: 312, atualizado: dt(10, 2), fonte: 'OFX' },
];
// Marcas simplificadas para o protótipo (cor do banco + sigla). No app: logo oficial em SVG.
const MARCAS = { nubank: ['#820ad1', 'nu'], bradesco: ['#cc092f', 'B'], santander: ['#ec0000', 'S'], vr: ['#00a443', 'VR'] };
const logo = (id, tam = 32) => { const [cor, sig] = MARCAS[contaDe(id).marca];
  return `<span class="logo-banco" style="--bc:${cor};--t:${tam}px" title="${contaDe(id).nome}">${sig}</span>`; };
const contaDe = id => CONTAS.find(c => c.id === id);

// Categorias iniciais (proposta). Cor só nas 8 que aparecem nos gráficos; as outras somam em "Outros".
const CATS = [
  { id: 'moradia', nome: 'Moradia', icone: 'house', cor: 'c1', subs: ['Aluguel', 'Condomínio', 'Luz', 'Água', 'Gás', 'Internet', 'Manutenção'] },
  { id: 'mercado', nome: 'Mercado', icone: 'shopping-cart', cor: 'c2', orc: 900, subs: ['Supermercado', 'Feira', 'Açougue', 'Padaria'] },
  { id: 'comer', nome: 'Comer fora', icone: 'utensils', cor: 'c3', orc: 400, subs: ['Restaurante', 'Delivery', 'Café e lanche', 'Bar'] },
  { id: 'transporte', nome: 'Transporte', icone: 'car', cor: 'c4', orc: 200, subs: ['Aplicativo', 'Ônibus e metrô', 'Combustível', 'Estacionamento'] },
  { id: 'lazer', nome: 'Lazer', icone: 'ticket', cor: 'c5', orc: 300, subs: ['Cinema e shows', 'Passeios', 'Viagem', 'Jogos'] },
  { id: 'saude', nome: 'Saúde', icone: 'heart-pulse', cor: 'c6', orc: 150, subs: ['Farmácia', 'Consultas', 'Exames', 'Academia'] },
  { id: 'compras', nome: 'Compras', icone: 'shopping-bag', cor: 'c7', orc: 400, subs: ['Roupas', 'Casa', 'Eletrônicos'] },
  { id: 'assinaturas', nome: 'Assinaturas', icone: 'repeat', cor: 'c8', subs: ['Streaming', 'Nuvem', 'Celular', 'Apps'] },
  { id: 'cuidados', nome: 'Cuidados pessoais', icone: 'scissors', cor: 'c0', orc: 80, subs: ['Barbearia', 'Higiene', 'Cosméticos'] },
  { id: 'presentes', nome: 'Presentes', icone: 'gift', cor: 'c0', orc: 300 },
  { id: 'educacao', nome: 'Educação', icone: 'graduation-cap', cor: 'c0', subs: ['Cursos', 'Livros'] },
  { id: 'taxas', nome: 'Taxas e juros', icone: 'receipt', cor: 'c0', subs: ['Tarifas', 'IOF', 'Juros', 'Anuidade'] },
  { id: 'outros', nome: 'Outros', icone: 'circle-dashed', cor: 'c0', orc: 110 },
  { id: 'salario', nome: 'Salário', icone: 'briefcase', cor: 'dinheiro', grupo: 'entrada' },
  { id: 'reembolso', nome: 'Reembolso', icone: 'undo-2', cor: 'dinheiro', grupo: 'entrada' },
  { id: 'extra', nome: 'Renda extra', icone: 'sparkles', cor: 'dinheiro', grupo: 'entrada' },
  { id: 'rendimento', nome: 'Rendimento', icone: 'trending-up', cor: 'dinheiro', grupo: 'entrada' },
  { id: 'fatura', nome: 'Pagamento de fatura', icone: 'credit-card', cor: 'c0', grupo: 'movimento' },
  { id: 'transf', nome: 'Entre contas', icone: 'arrow-left-right', cor: 'c0', grupo: 'movimento' },
  { id: 'guardar', nome: 'Caixinha', icone: 'piggy-bank', cor: 'dinheiro', grupo: 'movimento' },
];
const catDe = id => CATS.find(c => c.id === id) || { id: null, nome: 'Sem categoria', icone: 'circle-help', cor: 'c0' };
const corCat = id => `var(--${catDe(id).cor})`;
const DESPESAS = CATS.filter(c => !c.grupo);

// Transações. valor < 0 é saída. tipo: variavel, fixa, entrada, guardar, movimento.
let TX = [], seq = 1;
const t = (data, desc, nome, valor, conta, cat, extra = {}) => TX.push({ id: seq++, data, desc, nome, valor, conta, cat, tipo: 'variavel', origem: conta === 'nubank' ? 'CSV' : 'OFX', ...extra });
const parcelado = (data, desc, nome, total, n, cat) => { for (let k = 1; k <= n; k++) t(data, desc, nome, -total / n, 'nubank', cat, { parcela: [k, n], total }); };

// Cartão Nubank: fecha dia 7, vence dia 14. Compra conta no mês da fatura, parcela a parcela.
const faturaDe = x => idxMes(x.data) + (x.data.getDate() <= 7 ? 0 : 1) + (x.parcela ? x.parcela[0] - 1 : 0);
const mesDe = x => x.conta === 'nubank' ? faturaDe(x) : mesFin(x.data);

t(dt(11, 5), 'TED SALARIO ACME LTDA', 'Salário', 5800, 'bradesco', 'salario', { tipo: 'entrada', inicioMes: true });
t(dt(11, 5), 'PIX ENVIADO NU PAGAMENTOS', 'Guardar na caixinha', -500, 'bradesco', 'guardar', { tipo: 'guardar' });
t(dt(11, 5), 'SMARTFIT MENSALIDADE', 'Academia', -99, 'bradesco', 'saude', { tipo: 'fixa' });
t(dt(11, 10), 'PIX ENVIADO IMOBILIARIA LAR', 'Aluguel', -1650, 'bradesco', 'moradia', { tipo: 'fixa' });
t(dt(11, 18), 'ENEL SP', 'Luz', -182.40, 'bradesco', 'moradia', { tipo: 'fixa', previsto: true });
t(dt(11, 20), 'VIVO FIBRA', 'Internet', -109.90, 'bradesco', 'moradia', { tipo: 'fixa', previsto: true });
t(dt(11, 22), 'CLARO MOVEL', 'Celular', -54.90, 'bradesco', 'assinaturas', { tipo: 'fixa', previsto: true });
t(dt(11, 7), 'PADARIA REAL', 'Padaria Real', -18.50, 'bradesco', 'comer');
t(dt(11, 9), 'DIA BRASIL SOC', 'Dia Supermercado', -96.30, 'bradesco', 'mercado');
t(dt(11, 12), 'PIX ENVIADO BARBEARIA NAVALHA', 'Barbearia Navalha', -45, 'bradesco', 'cuidados');
t(dt(11, 13), 'PIX ENVIADO JOSE A SILVA', 'Pix para José A Silva', -38, 'bradesco', null, { semIA: 'Pix para pessoa: não vai ao Gemini' });
t(dt(11, 14), '99 TECNOLOGIA', '99', -19.80, 'bradesco', 'transporte');
t(dt(11, 15), 'PIX RECEBIDO MARINA COSTA', 'Pix de Marina Costa', 71, 'bradesco', null, { tipo: 'entrada', semIA: 'Entrada de pessoa' });
// Cartão: fatura de dezembro (compras de 8/11 a 7/12)
t(dt(10, 14), 'UBER *TRIP', 'Uber', -23.50, 'nubank', 'transporte');
t(dt(10, 20), 'ZARA BRASIL', 'Zara', -239.90, 'nubank', 'compras');
t(dt(10, 22), 'IFOOD *IFOOD', 'iFood', -62.90, 'nubank', 'comer');
t(dt(10, 28), 'PAO DE ACUCAR 1290', 'Pão de Açúcar', -287.40, 'nubank', 'mercado');
t(dt(10, 29), 'CINEMARK ELDORADO', 'Cinemark', -64, 'nubank', 'lazer');
t(dt(11, 2), 'DROGASIL 2207', 'Drogasil', -48.70, 'nubank', 'saude');
t(dt(11, 3), 'MP *MERCADOLIVRE', 'Mercado Livre', -156.90, 'nubank', null, { sugestao: 'compras' });
t(dt(11, 4), 'BAR ESQUINA PINHEIROS', 'Bar Esquina', -132, 'nubank', 'comer');
t(dt(11, 6), 'UBER *TRIP', 'Uber', -31.20, 'nubank', 'transporte');
// Cartão: fatura de janeiro (aberta, compras desde 8/12)
t(dt(11, 10), 'IFOOD *IFOOD', 'iFood', -54.90, 'nubank', 'comer');
parcelado(dt(11, 11), 'AMAZON MKTPLC', 'Amazon: presentes de Natal', 389.70, 3, 'presentes');
t(dt(11, 13), 'PAO DE ACUCAR 1290', 'Pão de Açúcar', -214.80, 'nubank', 'mercado');
t(dt(11, 14), 'PAG*CAFEDOPONTO', 'Café do Ponto', -23, 'nubank', null, { sugestao: 'comer' });
t(dt(11, 15), 'UBER *TRIP', 'Uber', -27.40, 'nubank', 'transporte', { origem: 'Atalho' });
t(dt(11, 15), 'DROGARIA RAIA', 'Raia', -32.90, 'nubank', 'saude', { origem: 'Carteira' });
// Parcelas antigas e assinaturas no cartão
parcelado(dt(8, 15), 'JBL STORE', 'Fone JBL', 479.40, 6, 'compras');
parcelado(dt(9, 20), 'LATAM AIR', 'Passagem para Recife', 850, 4, 'lazer');
for (let m = 10; m <= 13; m++) {
  const prev = dt(m, 20) > HOJE;
  t(dt(m, 9), 'NETFLIX.COM', 'Netflix', -44.90, 'nubank', 'assinaturas', { tipo: 'fixa', previsto: dt(m, 9) > HOJE });
  t(dt(m, 12), 'SPOTIFY', 'Spotify', -21.90, 'nubank', 'assinaturas', { tipo: 'fixa', previsto: dt(m, 12) > HOJE });
  t(dt(m, 20), 'APPLE.COM/BILL', 'iCloud', -4.90, 'nubank', 'assinaturas', { tipo: 'fixa', previsto: prev });
}
TX.forEach(x => { if (x.parcela) x.tipo = 'parcela'; });
const totalFatura = m => -TX.filter(x => x.conta === 'nubank' && faturaDe(x) === m).reduce((s, x) => s + x.valor, 0);
t(dt(11, 14), 'PAGTO FATURA NUBANK', 'Fatura de dezembro paga', -totalFatura(11), 'bradesco', 'fatura', { tipo: 'movimento' });
const VR = [
  { data: dt(11, 1), nome: 'Recarga', valor: 360 }, { data: dt(11, 2), nome: 'Restaurante Sabor', valor: -31.50 },
  { data: dt(11, 7), nome: 'Padaria Real', valor: -14.90 }, { data: dt(11, 9), nome: 'Restaurante Sabor', valor: -33 },
  { data: dt(11, 11), nome: 'Poke da Vila', valor: -38 }, { data: dt(11, 15), nome: 'Restaurante Sabor', valor: -28 },
];

// Regras: trecho da descrição do banco → categoria. A correção na revisão vira regra.
const REGRAS = [
  ['PAO DE ACUCAR', 'mercado'], ['DIA BRASIL', 'mercado'], ['IFOOD', 'comer'], ['UBER', 'transporte'], ['99 TECNOLOGIA', 'transporte'],
  ['DROGASIL', 'saude'], ['RAIA', 'saude'], ['NETFLIX', 'assinaturas'], ['SPOTIFY', 'assinaturas'], ['SMARTFIT', 'saude'], ['ENEL', 'moradia'],
];

// "Quanto ainda posso gastar": renda do mês − fixas − parcelas − guardado − gasto variável. VR fica de fora.
function resumo(m = MES_ATUAL) {
  const doMes = TX.filter(x => mesDe(x) === m);
  const soma = f => -doMes.filter(f).reduce((s, x) => s + x.valor, 0);
  const renda = -soma(x => x.tipo === 'entrada' && x.cat === 'salario');
  const extra = -soma(x => x.tipo === 'entrada' && x.cat !== 'salario');
  const fixas = soma(x => x.tipo === 'fixa');
  const parcelas = soma(x => x.tipo === 'parcela');
  const guardar = soma(x => x.tipo === 'guardar');
  const variavel = soma(x => x.tipo === 'variavel');
  const porCat = {};
  doMes.filter(x => ['variavel', 'parcela', 'fixa'].includes(x.tipo)).forEach(x => porCat[x.cat || 'outros'] = (porCat[x.cat || 'outros'] || 0) - x.valor);
  const porVar = {};
  doMes.filter(x => ['variavel', 'parcela'].includes(x.tipo)).forEach(x => porVar[x.cat || 'outros'] = (porVar[x.cat || 'outros'] || 0) - x.valor);
  const livre = renda + extra - fixas - parcelas - guardar - variavel;
  const previstoFixas = soma(x => x.tipo === 'fixa' && x.previsto);
  return { renda, extra, fixas, parcelas, guardar, variavel, livre, porCat, porVar, previstoFixas, dias: DIAS_RESTANTES, porDia: livre / DIAS_RESTANTES,
    proximo: totalFatura(MES_ATUAL + 1), revisar: TX.filter(x => !x.cat).length };
}
const orcamento = () => DESPESAS.filter(c => c.orc).map(c => ({ ...c, gasto: resumo().porVar[c.id] || 0 }));

// Lançamento em linguagem natural: "mercado 87,50 nubank ontem", "notebook 4800 10x nubank", "almoço 32 vr".
const PALAVRAS = { mercado: 'mercado', feira: 'mercado', padaria: 'comer', almoço: 'comer', almoco: 'comer', jantar: 'comer', ifood: 'comer', café: 'comer', cafe: 'comer', lanche: 'comer',
  uber: 'transporte', '99': 'transporte', ônibus: 'transporte', gasolina: 'transporte', farmácia: 'saude', farmacia: 'saude', remédio: 'saude', cinema: 'lazer', show: 'lazer',
  presente: 'presentes', roupa: 'compras', notebook: 'compras', celular: 'compras', barbeiro: 'cuidados', salário: 'salario', reembolso: 'reembolso' };
function interpretar(texto) {
  let s = ' ' + texto.toLowerCase() + ' ';
  const r = { conta: null, data: HOJE, parcelas: 1, entrada: /\b(recebi|ganhei|entrou|reembolso)\b/.test(s) };
  s = s.replace(/\b(recebi|ganhei|entrou)\b/, ' ');
  const px = s.match(/\s(\d{1,2})\s?x\s/); if (px) { r.parcelas = +px[1]; s = s.replace(px[0], ' '); }
  const v = s.match(/\s(?:r\$\s?)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)\s/); if (v) { r.valor = +v[1].replace(/\./g, '').replace(',', '.'); s = s.replace(v[0], ' '); }
  const c = s.match(/\s(nubank|nu|bradesco|santander|vr|ticket|pix|débito|debito)\s/);
  if (c) { r.conta = { nu: 'nubank', ticket: 'vr', pix: 'bradesco', débito: 'bradesco', debito: 'bradesco' }[c[1]] || c[1]; s = s.replace(c[0], ' '); }
  if (/\santeontem\s/.test(s)) { r.data = new Date(HOJE - 2 * 864e5); s = s.replace('anteontem', ' '); }
  else if (/\sontem\s/.test(s)) { r.data = new Date(HOJE - 864e5); s = s.replace('ontem', ' '); }
  else if (/\shoje\s/.test(s)) s = s.replace('hoje', ' ');
  const d = s.match(/\s(\d{1,2})\/(\d{1,2})\s/); if (d) { r.data = dt(+d[2] - 1, +d[1]); s = s.replace(d[0], ' '); }
  r.desc = s.replace(/\s+/g, ' ').trim();
  r.desc = r.desc ? r.desc[0].toUpperCase() + r.desc.slice(1) : '';
  r.cat = r.desc.toLowerCase().split(' ').map(w => PALAVRAS[w]).find(Boolean) || null;
  if (!r.conta) r.conta = r.cat === 'comer' && /almo/.test(texto) ? 'vr' : r.parcelas > 1 ? 'nubank' : null;
  return r;
}
function previa(r) {
  if (!r.valor && !r.desc) return '<span class="suave">Valor, o que foi, conta e quando. Categoria vem da regra.</span>';
  const ch = (ic, txt, falta) => `<span class="chip${falta ? ' falta' : ''}"><i data-lucide="${ic}"></i>${txt}</span>`;
  const out = [ch(r.entrada ? 'arrow-down-left' : 'arrow-up-right', r.valor ? (r.parcelas > 1 ? `${r.parcelas}x de ${brl(r.valor / r.parcelas)}` : brl(r.valor)) : 'Valor?', !r.valor)];
  if (r.desc) out.push(ch('text', r.desc));
  out.push(r.conta ? `<span class="chip">${logo(r.conta, 18)}${contaDe(r.conta).nome}</span>` : ch('wallet', 'Conta?', true));
  out.push(ch('calendar', diaLongo(r.data)));
  out.push(ch(catDe(r.cat).icone, r.cat ? catDe(r.cat).nome : 'Sem categoria: vai para a revisão', !r.cat));
  if (r.conta === 'nubank') { const f = idxMes(r.data) + (r.data.getDate() <= 7 ? 0 : 1);
    out.push(ch('credit-card', r.parcelas > 1 ? `Faturas de ${mesCurto(f)} a ${mesCurto(f + r.parcelas - 1)}` : `Fatura de ${nomeMes(f)}`)); }
  if (r.conta === 'vr') out.push(ch('info', 'Fora do "posso gastar"'));
  return out.join('');
}

function abrirLancar(texto = '') {
  const dlg = document.querySelector('dialog.criar');
  dlg.innerHTML = `
    <div class="dlg-topo" style="--cor: var(--dinheiro)">
      <div class="segmentos"><button aria-pressed="true">Gasto/entrada</button><button data-aviso="Transferência entre contas e guardar na caixinha: mesmo campo, com 'para'">Transferência</button></div>
      <button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button>
    </div>
    <input class="nl-grande" placeholder='"mercado 87,50 nubank ontem"' value="${texto}" data-nl>
    <div class="nl-previa" data-previa>${previa(interpretar(texto))}</div>
    <div class="dlg-rodape"><button class="botao secundario" data-acao="fechar">Cancelar</button><button class="botao" data-lancar>Lançar</button></div>
    <div class="atalhos-ios">
      <h4>Para não esquecer, no iPhone</h4>
      <div class="atalho"><span><i data-lucide="mic"></i></span><div><b>Atalho "Gasto"</b><small>Siri ou botão de Ação: fale "mercado 87,50 nubank". O mesmo Atalho da fase 1, com outra chave.</small></div></div>
      <div class="atalho"><span><i data-lucide="nfc"></i></span><div><b>Automação da Carteira</b><small>Ao pagar por aproximação, o iPhone manda loja e valor sozinho. Sem regra, cai na revisão.</small></div></div>
      <div class="atalho"><span><i data-lucide="bell"></i></span><div><b>Lembrete às 21h</b><small>"Gastou algo hoje?" só nos dias sem lançamento. Desligável em Ajustes.</small></div></div>
    </div>
    <div class="outros-tipos">Criar outra coisa:
      <a href="#" style="--cor: var(--hoje)" data-aviso="Abre o diálogo de evento (fase 1)"><i data-lucide="calendar"></i>Evento</a>
      <a href="#" style="--cor: var(--hoje)" data-aviso="Abre o diálogo de tarefa (fase 1)"><i data-lucide="circle-check"></i>Tarefa</a>
    </div>`;
  dlg.showModal(); lucide.createIcons();
  const campo = dlg.querySelector('[data-nl]');
  campo.focus(); campo.setSelectionRange(texto.length, texto.length);
  campo.addEventListener('input', () => { dlg.querySelector('[data-previa]').innerHTML = previa(interpretar(campo.value)); lucide.createIcons(); });
}
function lancar() {
  const dlg = document.querySelector('dialog.criar');
  const r = interpretar(dlg.querySelector('[data-nl]').value);
  if (!r.valor) return aviso('Falta o valor');
  if (r.conta === 'vr') { VR.push({ data: r.data, nome: r.desc, valor: -r.valor }); contaDe('vr').saldo -= r.valor; }
  else if (r.parcelas > 1) parcelado(r.data, r.desc.toUpperCase(), r.desc, r.valor, r.parcelas, r.cat), TX.slice(-r.parcelas).forEach(x => { x.tipo = 'parcela'; x.origem = 'Manual'; });
  else t(r.data, r.desc.toUpperCase(), r.desc, r.entrada ? r.valor : -r.valor, r.conta || 'bradesco', r.cat, { origem: 'Manual', tipo: r.entrada ? 'entrada' : 'variavel' });
  dlg.close(); render();
  aviso(r.cat ? `Lançado: ${r.desc} ${brl(r.valor)}` : 'Lançado. Sem categoria: está na revisão');
}

function abrirImportar() {
  const dlg = document.querySelector('dialog.importar');
  dlg.innerHTML = `
    <div class="dlg-topo"><h2 class="titulo" style="font-size:34px">Importar</h2><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <button class="soltar" data-importou><i data-lucide="file-up"></i><b>Solte aqui o OFX ou CSV</b><span>Extrato do Bradesco/Santander (OFX) ou fatura do Nubank (CSV). O banco e a conta são reconhecidos pelo arquivo.</span></button>
    <p class="suave" style="font-size:13px;margin-top:12px">Repetir o mesmo arquivo não duplica: cada transação tem o identificador do banco (FITID no OFX). No CSV, data + valor + descrição.</p>`;
  dlg.showModal(); lucide.createIcons();
}
function importou() {
  const dlg = document.querySelector('dialog.importar');
  dlg.innerHTML = `
    <div class="dlg-topo"><h2 class="titulo" style="font-size:34px">Nubank · fatura de janeiro</h2><button class="btn-ic" data-acao="fechar" aria-label="Fechar"><i data-lucide="x"></i></button></div>
    <p class="suave">Nubank_2027-01-14.csv · 8/12 a 16/12</p>
    <div class="resultado-imp"><div><b>9</b><small>novas</small></div><div><b>14</b><small>já existiam, puladas</small></div><div><b>1</b><small>para revisar</small></div></div>
    <p style="font-size:14px">Uma compra parcelada (Amazon 3x) virou 3 parcelas, em janeiro, fevereiro e março.</p>
    <div class="dlg-rodape"><button class="botao secundario" data-acao="fechar">Fechar</button><button class="botao" data-ir-aba="transacoes">Ver a revisão</button></div>`;
  lucide.createIcons();
}

// Peças de tela comuns
function cabecalho() {
  const abas = [['painel', 'Painel'], ['transacoes', 'Transações'], ['cartao', 'Cartão'], ['orcamento', 'Orçamento'], ['simulador', 'Simulador']];
  const n = resumo().revisar;
  return `<header class="cab-fin">
    <h1 class="titulo pagina-titulo">Finanças<span>.</span></h1>
    <nav class="abas">${abas.map(([id, nome]) => `<button aria-pressed="${E.aba === id}" data-aba="${id}">${nome}${id === 'transacoes' && n ? `<span class="badge">${n}</span>` : ''}</button>`).join('')}</nav>
    <div class="cab-acoes"><button class="btn-ic" data-importar aria-label="Importar OFX ou CSV" title="Importar OFX ou CSV"><i data-lucide="file-up"></i></button>
      <button class="btn-hoje" data-acao="criar">Lançar</button></div>
  </header>`;
}
const atualizado = c => { const dias = Math.round((HOJE - c.atualizado) / 864e5);
  return `<span class="atualizado${dias > 20 ? ' velho' : ''}"><i data-lucide="${dias > 20 ? 'clock-alert' : 'refresh-cw'}"></i>${dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`} · ${c.fonte}</span>`; };

function txLinha(x) {
  const c = catDe(x.cat), cn = contaDe(x.conta);
  return `<button class="tx${x.previsto ? ' previsto' : ''}" style="--cor:${corCat(x.cat)}" data-aviso="Abre a transação: categoria, subcategoria, conta, nota, dividir">
    <span class="ic-cat"><i data-lucide="${c.icone}"></i></span>
    <span><b>${x.nome}</b><small><span class="cat"><i></i>${c.nome}</span>${logo(x.conta, 16)}${cn.nome}${x.parcela ? ` · <span class="etq">${x.parcela[0]}/${x.parcela[1]}</span>` : ''}${x.previsto ? ' · <span class="etq">prevista</span>' : ''}${x.inicioMes ? ' · <span class="etq verde">início do mês</span>' : ''}${['Atalho', 'Carteira', 'Manual'].includes(x.origem) ? ` · ${x.origem}` : ''}</small></span>
    <span class="valor num ${x.valor > 0 ? 'pos' : 'neg'}">${x.valor > 0 ? '+' : '−'}${brl(Math.abs(x.valor)).replace('-', '')}</span>
  </button>`;
}
function txLista(lista, linha = txLinha) {
  const dias = {};
  [...lista].sort((a, b) => b.data - a.data || a.id - b.id).forEach(x => (dias[x.data.toDateString()] ||= []).push(x));
  return `<div class="tx-lista">${Object.values(dias).map(xs => `<section class="tx-dia"><h3><span>${diaLongo(xs[0].data)}</span><span class="num">${brl(xs.reduce((s, x) => s + x.valor, 0))}</span></h3>${xs.map(linha).join('')}</section>`).join('')}</div>`;
}
function revisao() {
  const itens = TX.filter(x => !x.cat);
  if (!itens.length) return `<section class="revisao"><h2 class="titulo">Revisão <small>tudo categorizado</small></h2><p class="rev-vazia">Nada para revisar. As próximas correções viram regra.</p></section>`;
  const opcoes = x => { const base = x.valor > 0 ? CATS.filter(c => c.grupo === 'entrada') : ['mercado', 'comer', 'compras', 'transporte', 'lazer', 'outros'].map(catDe);
    const sug = x.sugestao ? `<button class="opc sugerida" data-rev="${x.id}:${x.sugestao}" style="--cor:${corCat(x.sugestao)}"><i data-lucide="sparkles"></i>${catDe(x.sugestao).nome}</button>` : '';
    return sug + base.filter(c => c.id !== x.sugestao).slice(0, 5).map(c => `<button class="opc" data-rev="${x.id}:${c.id}" style="--cor:${corCat(c.id)}"><span class="pt"></span>${c.nome}</button>`).join('')
      + `<button class="opc" data-aviso="Lista completa de categorias e subcategorias">Outra…</button>`; };
  return `<section class="revisao"><h2 class="titulo">Revisão <small>${itens.length} sem categoria · um toque resolve</small></h2>
    ${itens.map(x => `<div class="rev-item"><div><b>${x.nome}</b> <span class="suave">· ${dm(x.data)} · ${contaDe(x.conta).nome}</span><div class="orig">${x.desc}</div>
      ${x.semIA ? `<small class="suave">${x.semIA}</small>` : x.sugestao ? '<small class="suave">Sugestão do Gemini (só a descrição foi enviada)</small>' : ''}</div>
      <b class="num">${brl(x.valor)}</b>
      <div class="opcoes">${opcoes(x)}<label class="regra"><input type="checkbox" ${x.semIA ? '' : 'checked'} data-regra="${x.id}">Virar regra</label></div></div>`).join('')}
  </section>`;
}
function telaTransacoes(linha) {
  const doMes = TX.filter(x => mesDe(x) === MES_ATUAL && x.cat !== null && (E.conta === 'todas' || x.conta === E.conta));
  const jan = TX.filter(x => x.conta === 'nubank' && faturaDe(x) === MES_ATUAL + 1 && x.cat && !x.previsto && (E.conta === 'todas' || E.conta === 'nubank'));
  return `${revisao()}
    <div class="filtros">${[['todas', 'Todas'], ['bradesco', 'Bradesco'], ['nubank', 'Nubank'], ['santander', 'Santander']].map(([id, n]) => `<button class="filtro" aria-pressed="${E.conta === id}" data-conta="${id}">${n}</button>`).join('')}
      <label class="campo-busca-tx"><i data-lucide="search"></i><input placeholder="Buscar transação"></label>
      <span class="suave" style="font-size:13px;margin-left:auto">Mês de ${Mes(MES_ATUAL)}: ${dm(SALARIOS[MES_ATUAL])} a ${dm(FIM_MES)}</span></div>
    ${txLista(doMes, linha)}
    ${jan.length ? `<h2 class="titulo" style="margin:28px 0 4px">Já para janeiro <small>compras no cartão desde 8/12 entram na fatura que vence 14/01</small></h2>${txLista(jan, linha)}` : ''}`;
}

// Sankey: entradas → mês → destinos. SVG próprio, sem biblioteca.
function sankey(esq, dir, { w = 900, h = 360, meio = 'Mês', x0 = 150, rot = 230 } = {}) {
  const total = esq.reduce((s, x) => s + x.valor, 0), gap = 8, nw = 12;
  const esc = (h - (gap + 14) * (Math.max(esq.length, dir.length) - 1)) / total;
  const x1 = x0 + (w - rot - x0) * .45, x2 = w - rot;
  let out = '', y = 0, ym = (h - total * esc) / 2;
  const banda = (xa, ya, xb, yb, alt, cor, dica) => { const c = (xa + xb) / 2;
    return `<path class="fluxo" fill="${cor}" d="M${xa},${ya}C${c},${ya} ${c},${yb} ${xb},${yb}L${xb},${yb + alt}C${c},${yb + alt} ${c},${ya + alt} ${xa},${ya + alt}Z" data-aviso="${dica}"><title>${dica}</title></path>`; };
  esq.forEach(x => { const a = x.valor * esc;
    out += `<rect class="no" x="${x0 - nw}" y="${y}" width="${nw}" height="${a}" rx="3" fill="${x.cor}"/><text x="${x0 - nw - 10}" y="${y + a / 2 - 2}" text-anchor="end">${x.nome}</text><text class="s num" x="${x0 - nw - 10}" y="${y + a / 2 + 14}" text-anchor="end">${brl0(x.valor)}</text>`;
    out += banda(x0, y, x1, ym, a, x.cor, `${x.nome}: ${brl(x.valor)}`); y += a + gap; ym += a; });
  ym = (h - total * esc) / 2;
  out += `<rect x="${x1}" y="${ym}" width="${nw}" height="${total * esc}" rx="3" fill="var(--tinta)"/><text x="${x1 + nw / 2}" y="${ym - 10}" text-anchor="middle" class="v">${meio}</text>`;
  let yd = 0;
  dir.forEach(x => { const a = Math.max(x.valor * esc, 2);
    out += banda(x1 + nw, ym, x2, yd, a, x.cor, `${x.nome}: ${brl(x.valor)}`);
    out += `<rect class="no${x.hachura ? ' livre' : ''}" x="${x2}" y="${yd}" width="${nw}" height="${a}" rx="3" fill="${x.hachura ? 'url(#hach)' : x.cor}" ${x.hachura ? 'stroke="var(--tinta)" stroke-width="1.5"' : ''} data-aviso="${x.nome}: ${brl(x.valor)}"/>`;
    out += `<text x="${x2 + nw + 10}" y="${yd + a / 2 + 4}">${x.nome} <tspan class="v num" dx="4">${brl0(x.valor)}</tspan></text>`;
    ym += x.valor * esc; yd += Math.max(a, 20) + gap; });
  return `<svg class="sankey" viewBox="0 0 ${w} ${h}" role="img" aria-label="Rio do dinheiro">
    <defs><pattern id="hach" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-55)"><rect width="8" height="8" fill="var(--superficie)"/><rect width="3" height="8" fill="var(--dinheiro)"/></pattern></defs>${out}</svg>`;
}
// Destinos do mês para o Sankey: categorias com cor + "Outros" + fixas agrupadas + guardado + livre.
function destinosDoMes() {
  const r = resumo(), por = { ...r.porCat };
  const lista = DESPESAS.filter(c => c.cor !== 'c0' && por[c.id]).map(c => ({ nome: c.nome, valor: por[c.id], cor: corCat(c.id) }));
  const outros = DESPESAS.filter(c => c.cor === 'c0').reduce((s, c) => s + (por[c.id] || 0), 0);
  lista.sort((a, b) => b.valor - a.valor);
  if (outros) lista.push({ nome: 'Outros', valor: outros, cor: 'var(--c0)' });
  lista.push({ nome: 'Guardado', valor: r.guardar, cor: 'var(--dinheiro)' });
  lista.push({ nome: 'Ainda livre', valor: Math.max(r.livre, 0), cor: 'var(--dinheiro)', hachura: true });
  return lista;
}

// No iPhone o rio mostra só os n maiores braços; o resto soma em "Outros".
const dobrar = (lista, n) => { const fim = lista.slice(-2), meio = lista.slice(0, -2), resto = meio.slice(n).reduce((s, x) => s + x.valor, 0);
  return [...meio.slice(0, n), ...(resto ? [{ nome: 'Outros', valor: resto, cor: 'var(--c0)' }] : []), ...fim]; };

// Simulador (relance): notebook de R$ 4.800 em 10x, colchão mínimo de R$ 500.
const COLCHAO = 500;
const SIM = { nome: 'Notebook em 10x', meses: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  base: [1480, 1720, 1610, 1650, 1820, 1700, 1690, 1750, 1800, 1640, 1700, 2450], parcela: 480, nParc: 10, extra: { 2: -1100 } };
const simSaldo = () => SIM.base.map((v, i) => v - (i < SIM.nParc ? SIM.parcela : 0) + (SIM.extra[i] || 0));

// Estado e casco
const E = { aba: new URLSearchParams(location.search).get('aba') || 'painel', conta: 'todas' };
const emIphone = () => matchMedia('(max-width: 700px)').matches;
function render() {
  const tela = document.getElementById('tela');
  tela.innerHTML = cabecalho() + `<div class="corpo" data-aba="${E.aba}">${(D[E.aba] || (() => ''))()}</div>`;
  lucide.createIcons();
  D.depois?.();
}

document.addEventListener('DOMContentLoaded', () => {
  document.body.insertAdjacentHTML('afterbegin', `<div class="app">
    <aside class="lateral">
      <div class="topo-lateral"><span class="marca">Nucleus<b>N</b></span>
        <button class="btn-recolher" data-acao="recolher" aria-label="Recolher menu"><i data-lucide="panel-left-close"></i></button></div>
      <button class="campo-busca" data-acao="busca"><i data-lucide="search"></i><span>Buscar</span><kbd>Ctrl K</kbd></button>
      <nav data-nav></nav>
      <div class="perfil"><span class="avatar">B</span><span>Brenno</span></div>
    </aside>
    <main id="tela"></main>
    <nav class="barra-inferior" aria-label="Navegação">
      <a href="#" data-aviso="Início: ganha o cartão 'posso gastar' nesta fase"><i data-lucide="house"></i>Início</a>
      <a href="#" data-aviso="Agenda já existe; ganha a camada Contas nesta fase"><i data-lucide="calendar"></i>Agenda</a>
      <button class="mais" data-acao="criar" aria-label="Criar"><i data-lucide="plus"></i></button>
      <a href="#" class="ativo" data-aba="painel"><i data-lucide="wallet"></i><span>Finanças</span></a>
      <button data-acao="tudo"><i data-lucide="layout-grid"></i>Tudo</button>
    </nav>
  </div>
  <dialog class="busca"><input placeholder="Buscar no Nucleus" aria-label="Buscar"><ul></ul></dialog>
  <dialog class="criar"></dialog><dialog class="importar"></dialog>`);

  setTimeout(() => { // depois do montarNav do comum.js
    document.querySelectorAll('.lateral .item').forEach(a => {
      const nome = a.querySelector('.rotulo').textContent;
      a.classList.toggle('ativo', nome === 'Finanças');
      if (['Finanças', 'Início', 'Agenda', 'Tarefas'].includes(nome)) { a.removeAttribute('data-breve'); a.querySelector('.breve')?.remove(); }
      if (nome === 'Finanças') a.dataset.aba = 'painel';
      else if (['Início', 'Agenda', 'Tarefas'].includes(nome)) a.dataset.aviso = `${nome} já existe no app; este protótipo é só Finanças`;
    });
    render();
  });

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-aba], [data-ir-aba], [data-aviso], [data-acao="criar"], [data-lancar], [data-importar], [data-importou], [data-rev], [data-conta], [data-d]');
    if (!el) return;
    const ds = el.dataset;
    if (el.matches('[data-acao="criar"]')) { e.stopImmediatePropagation(); e.preventDefault(); return abrirLancar(); }
    e.preventDefault();
    if (ds.aba || ds.irAba) { el.closest('dialog')?.close(); html.classList.remove('tudo-aberto'); E.aba = ds.aba || ds.irAba; render(); scrollTo(0, 0); }
    if (ds.aviso) aviso(ds.aviso);
    if (ds.lancar != null) lancar();
    if (ds.importar != null) abrirImportar();
    if (ds.importou != null) importou();
    if (ds.conta) { E.conta = ds.conta; render(); }
    if (ds.rev) { const [id, cat] = ds.rev.split(':'); const x = TX.find(x => x.id === +id); x.cat = cat;
      const regra = document.querySelector(`[data-regra="${id}"]`)?.checked;
      const chave = x.desc.replace(/\*.*$|\s\d+$/, '').trim();
      if (regra) REGRAS.push([chave, cat]);
      render(); aviso(regra ? `Regra criada: "${chave}" → ${catDe(cat).nome}` : `${x.nome} → ${catDe(cat).nome}`); }
    if (ds.d) D.clique?.(el);
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-nl]')) lancar(); });
  document.querySelectorAll('dialog.criar, dialog.importar').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
  matchMedia('(max-width: 700px)').addEventListener('change', render);
});
