// Fase 7 · Treino: dados fictícios (no app: espelho do Hevy, só leitura). Hoje: qua 9 dez 2026; semana seg 7 a dom 13.
const MUSC = { peito: 12, ombros: 9, biceps: 6, triceps: 6, abdomen: 4, quadriceps: 10, panturrilha: 3, costas: 14, gluteos: 6, posteriores: 5 };
const MNOME = { peito: 'Peito', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps', abdomen: 'Abdômen', quadriceps: 'Quadríceps', panturrilha: 'Panturrilha', costas: 'Costas', gluteos: 'Glúteos', posteriores: 'Posteriores' };
const TREINOS = [
  { dia: d(12, 7), nome: 'Costas e bíceps', dur: 62, vol: 8420, series: 20, ex: ['Puxada alta', 'Remada curvada', 'Rosca direta'] },
  { dia: d(12, 8), nome: 'Pernas', dur: 71, vol: 14250, series: 18, ex: ['Agachamento livre', 'Leg press', 'Stiff'] },
  { dia: d(12, 9), nome: 'Peito e tríceps', dur: 58, vol: 9310, series: 18, ex: ['Supino reto', 'Supino inclinado', 'Tríceps corda'] },
  { dia: d(12, 4), nome: 'Ombros e abdômen', dur: 49, vol: 5120, series: 16, ex: ['Desenvolvimento', 'Elevação lateral', 'Prancha'] },
  { dia: d(12, 2), nome: 'Costas e bíceps', dur: 60, vol: 8100, series: 20, ex: ['Puxada alta', 'Remada curvada'] },
  { dia: d(12, 1), nome: 'Pernas', dur: 69, vol: 13800, series: 18, ex: ['Agachamento livre', 'Leg press'] },
  { dia: d(11, 30), nome: 'Peito e tríceps', dur: 55, vol: 9050, series: 18, ex: ['Supino reto', 'Tríceps corda'] },
  { dia: d(11, 27), nome: 'Ombros e abdômen', dur: 47, vol: 4980, series: 16, ex: ['Desenvolvimento'] },
  { dia: d(11, 25), nome: 'Costas e bíceps', dur: 61, vol: 7900, series: 20, ex: ['Puxada alta'] },
  { dia: d(11, 24), nome: 'Pernas', dur: 70, vol: 13500, series: 18, ex: ['Agachamento livre'] },
];
const SEM = [['Seg', 'Costas e bíceps'], ['Ter', 'Pernas'], ['Qua', 'Peito e tríceps'], ['Qui', null], ['Sex', null], ['Sáb', null], ['Dom', null]];
const EXS = { 'Supino reto': { rec: '90 kg × 6', mus: 'Peito', ev: [70, 72.5, 75, 75, 77.5, 80, 80, 82.5, 85, 85, 87.5, 90] }, 'Agachamento livre': { rec: '120 kg × 5', mus: 'Quadríceps', ev: [90, 95, 95, 100, 105, 105, 110, 110, 115, 115, 120, 120] }, 'Puxada alta': { rec: '75 kg × 8', mus: 'Costas', ev: [55, 57.5, 60, 60, 62.5, 65, 67.5, 70, 70, 72.5, 75, 75] } };
const sx = n => n.toLocaleString('pt-BR');
const dd = x => ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][x.getDay()] + ' ' + dm(x);
const SEM_TOTAL = { series: 56, vol: 31980, treinos: 3 };
const placar = () => `<div class="placar-t"><div><b>${SEM_TOTAL.treinos}</b><span>treinos na semana</span></div><div><b>${SEM_TOTAL.series}</b><span>séries</span></div><div><b>${sx(SEM_TOTAL.vol)}</b><span>kg de volume</span></div></div>`;
const histLista = () => `<div class="bloco">${TREINOS.slice().sort((a, b) => b.dia - a.dia).map(t => `<button class="linha-l" data-treino="${t.nome}"><span class="data-q">${t.dia.getDate()}<small>${MESES[t.dia.getMonth()]}</small></span><span><b>${t.nome}</b><small>${t.series} séries · ${sx(t.vol)} kg · ${t.dur} min · ${t.ex.slice(0, 3).join(', ')}</small></span>${ic('chevron-right')}</button>`).join('')}</div><p class="credito">Espelho do Hevy, só leitura. Aparece também no Diário e na Agenda.</p>`;
function grafCarga(nome) {
  const e = EXS[nome], max = Math.max(...e.ev), min = Math.min(...e.ev) - 5, W = 560, H = 190;
  const pts = e.ev.map((v, i) => [30 + i * (W - 60) / (e.ev.length - 1), H - 24 - (v - min) / (max - min) * (H - 50)]);
  return `<svg viewBox="0 0 ${W} ${H}" class="graf" role="img" aria-label="Evolução da carga de ${nome}"><path d="${pts.map((p, i) => (i ? 'L' : 'M') + p.join(' ')).join('')}" fill="none" stroke="var(--mundo)" stroke-width="4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 7 : 4}" fill="${i === pts.length - 1 ? 'var(--mundo)' : 'var(--superficie)'}" stroke="var(--mundo)" stroke-width="3"/>`).join('')}<text x="${pts.at(-1)[0] - 6}" y="${pts.at(-1)[1] - 14}" text-anchor="end" font-weight="800" font-size="15" fill="var(--tinta)">${max} kg</text><text x="30" y="${H - 4}" font-size="12" fill="var(--suave)">12 semanas atrás</text><text x="${W - 30}" y="${H - 4}" text-anchor="end" font-size="12" fill="var(--suave)">hoje</text></svg>`;
}
const telaExercicio = () => { const n = E.ex || 'Supino reto', e = EXS[n]; return `<div class="filtros">${Object.keys(EXS).map(x => `<button class="filtro" data-f="ex:${x}" aria-pressed="${x === n}">${x}</button>`).join('')}</div>
  <div class="duas"><div class="bloco"><div class="rot">Evolução da carga<small>melhor série de cada semana</small></div>${grafCarga(n)}</div>
  <div class="pilha"><div class="bloco recorde"><small>Recorde</small><b>${e.rec}</b><span>${e.mus} · 2 dez 2026</span></div><div class="bloco"><div class="rot">Últimas vezes</div>${[['9 dez', '90 kg × 6'], ['2 dez', '90 kg × 5'], ['25 nov', '87,5 kg × 8']].map(([a, b]) => `<div class="linha-l"><span></span><span><b>${b}</b></span><small>${a}</small></div>`).join('')}</div></div></div>`; };
CLIQUES.push(t => { const x = t.closest('[data-treino]'); if (x) { const tr = TREINOS.find(y => y.nome === x.dataset.treino); abrir(tr.nome, `<p style="color:var(--suave)">${dd(tr.dia)} · ${tr.dur} min · ${tr.series} séries · ${sx(tr.vol)} kg</p><div class="bloco">${tr.ex.map(e => `<div class="linha-l"><span>${ic('dumbbell')}</span><span><b>${e}</b><small>4 séries · 60 a 90 kg</small></span><span></span></div>`).join('')}</div>`); return true; } });
