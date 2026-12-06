// Treino · B · Só calendário e gráficos
window.PAGINA = { titulo: 'Treino', novo: 'Sincronizar Hevy', criar: () => aviso('Protótipo: buscaria os treinos novos no Hevy'), abas: [['semana', 'Semana'], ['hist', 'Histórico'], ['ex', 'Exercício']] };
const dias = new Set(TREINOS.map(t => t.dia.getMonth() * 40 + t.dia.getDate()));
const mesGrade = () => { const ini = new Date(2026, 11, 1).getDay(); return ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<span class="hd">${x}</span>`).join('') + '<span class="hd"></span>'.repeat(ini).replace(/hd/g, 'hd') + Array.from({ length: 31 }, (_, i) => `<span class="${dias.has(11 * 40 + i + 1) ? 'tr' : ''}">${i + 1}</span>`).join(''); };
const vols = [['10 nov', 24100], ['17 nov', 26800], ['24 nov', 27400], ['1 dez', 28900], ['8 dez', 31980]];
TELAS.semana = () => placar() + `<div class="bloco" style="margin-bottom:14px"><div class="rot">Esta semana<small>7 a 13 dez</small></div><div class="cal7">${SEM.map(([n, t], i) => `<div class="${t ? 'tr' : ''} ${i === 2 ? 'hj' : ''}">${n} ${7 + i}<b>${t || '—'}</b></div>`).join('')}</div></div>
  <div class="duas"><div class="bloco"><div class="rot">Volume por semana<small>kg</small></div><div class="barras">${vols.map(([l, v], i) => `<div class="${i === 4 ? 'ag' : ''}">${sx(v)}<i style="height:${v / 320}px"></i>${l}</div>`).join('')}</div></div>
  <div class="bloco"><div class="rot">Dezembro<small>${[...dias].filter(x => x >= 440).length} treinos</small></div><div class="mes">${mesGrade()}</div></div></div>`;
TELAS.hist = histLista; TELAS.ex = telaExercicio;
