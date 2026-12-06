// Treino · A · Mapa do corpo que acende, números grandes
window.PAGINA = { titulo: 'Treino', novo: 'Sincronizar Hevy', criar: () => aviso('Protótipo: buscaria os treinos novos no Hevy'), abas: [['semana', 'Semana'], ['hist', 'Histórico'], ['ex', 'Exercício']] };
const Z = (k, forma) => forma.replace(/^<(\w+)/, `<$1 class="m" data-m="${k}" style="--n:${MUSC[k]}"`);
const frente = `<svg class="figura" viewBox="0 0 200 420"><text x="100" y="14">FRENTE</text><circle class="base" cx="100" cy="46" r="20"/>
 ${Z('ombros', '<ellipse cx="58" cy="94" rx="19" ry="16"/>')}${Z('ombros', '<ellipse cx="142" cy="94" rx="19" ry="16"/>')}
 ${Z('peito', '<rect x="68" y="80" width="64" height="40" rx="14"/>')}${Z('biceps', '<rect x="30" y="112" width="20" height="50" rx="10"/>')}${Z('biceps', '<rect x="150" y="112" width="20" height="50" rx="10"/>')}
 ${Z('abdomen', '<rect x="76" y="124" width="48" height="62" rx="14"/>')}${Z('quadriceps', '<rect x="64" y="196" width="32" height="110" rx="16"/>')}${Z('quadriceps', '<rect x="104" y="196" width="32" height="110" rx="16"/>')}
 ${Z('panturrilha', '<rect x="68" y="316" width="24" height="80" rx="12"/>')}${Z('panturrilha', '<rect x="108" y="316" width="24" height="80" rx="12"/>')}</svg>`;
const costas = `<svg class="figura" viewBox="0 0 200 420"><text x="100" y="14">COSTAS</text><circle class="base" cx="100" cy="46" r="20"/>
 ${Z('ombros', '<ellipse cx="58" cy="94" rx="19" ry="16"/>')}${Z('ombros', '<ellipse cx="142" cy="94" rx="19" ry="16"/>')}
 ${Z('costas', '<rect x="66" y="80" width="68" height="76" rx="16"/>')}${Z('triceps', '<rect x="30" y="112" width="20" height="50" rx="10"/>')}${Z('triceps', '<rect x="150" y="112" width="20" height="50" rx="10"/>')}
 ${Z('gluteos', '<rect x="66" y="160" width="68" height="44" rx="18"/>')}${Z('posteriores', '<rect x="64" y="210" width="32" height="96" rx="16"/>')}${Z('posteriores', '<rect x="104" y="210" width="32" height="96" rx="16"/>')}
 ${Z('panturrilha', '<rect x="68" y="316" width="24" height="80" rx="12"/>')}${Z('panturrilha', '<rect x="108" y="316" width="24" height="80" rx="12"/>')}</svg>`;
const maxM = Math.max(...Object.values(MUSC));
TELAS.semana = () => placar() + `<div class="bloco"><div class="rot">Músculos da semana<small>séries por grupo · 7 a 13 dez</small></div><div class="corpo"><div class="figuras">${frente}${costas}</div>
  <div class="leg">${Object.entries(MUSC).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div><span>${MNOME[k]}<i style="width:${v / maxM * 100}%"></i></span><b>${v}</b></div>`).join('')}</div></div></div>`;
TELAS.hist = histLista; TELAS.ex = telaExercicio;
