import assert from 'node:assert/strict'
import { alternarPulada, alturaDaEtapa, bpmValido, checklistDaEtapa, etapaDaAltura, etapaValida, gruposDaMesa, MODELO_PADRAO, mexidaHoje, modeloDe, nomeTom, progresso, proximaEtapa, puladasValidas, quando, tomValido } from './estudio.ts'

// fader ↔ etapa
assert.equal(alturaDaEtapa(0), 0); assert.equal(alturaDaEtapa(6), 1); assert.equal(alturaDaEtapa(3), .5)
assert.equal(etapaDaAltura(0), 0); assert.equal(etapaDaAltura(1), 6); assert.equal(etapaDaAltura(.5), 3)
assert.equal(etapaDaAltura(.74), 4, 'arredonda para a etapa mais próxima')
assert.equal(etapaDaAltura(-2), 0); assert.equal(etapaDaAltura(9), 6)
for (let k = 0; k <= 6; k++) assert.equal(etapaDaAltura(alturaDaEtapa(k)), k, 'ida e volta')

// etapas puladas
assert.deepEqual(puladasValidas([3, 1, 3, 6, 9, -1, 'x']), [1, 3], 'sem repetir, em ordem, Pronta nunca pulada')
assert.deepEqual(puladasValidas(null), [])
assert.equal(etapaValida(2, [2]), 3, 'empate vai para cima')
assert.equal(etapaValida(2, [2, 3]), 1)
assert.equal(etapaDaAltura(alturaDaEtapa(5), [5]), 6, 'soltar o fader numa pulada encaixa na vizinha')
assert.equal(proximaEtapa(1, [2, 3]), 4)
assert.equal(proximaEtapa(6, []), 6)
assert.deepEqual(alternarPulada([], 2, 4), { puladas: [2], etapa: 4 })
assert.deepEqual(alternarPulada([2], 2, 4), { puladas: [], etapa: 4 }, 'voltar a etapa')
assert.deepEqual(alternarPulada([], 4, 4), { puladas: [4], etapa: 5 }, 'pular a etapa atual sobe a música')
assert.deepEqual(alternarPulada([], 6, 6), { puladas: [], etapa: 6 }, 'Pronta não se pula')

// checklist: modelo + extras, progresso
const linhas = [
  { id: 'a', etapa: 4, texto: 'EQ e compressão', feito: true, do_modelo: true },
  { id: 'b', etapa: 4, texto: 'Automação do refrão', feito: false, do_modelo: false },
  { id: 'c', etapa: 4, texto: 'Item que saiu do modelo', feito: true, do_modelo: true },
  { id: 'd', etapa: 3, texto: 'Voz guia', feito: true, do_modelo: true },
]
const mix = checklistDaEtapa(MODELO_PADRAO[4], linhas, 4)
assert.deepEqual(mix.map(i => i.texto), ['Volumes equilibrados', 'EQ e compressão', 'Efeitos', 'Bounce da mix', 'Automação do refrão'])
assert.deepEqual(mix.map(i => i.feito), [false, true, false, false, false])
assert.equal(mix[4].doModelo, false); assert.equal(mix[0].id, null)
assert.deepEqual(progresso(mix), { feitos: 1, total: 5, pct: 20, completo: false })
assert.deepEqual(progresso([]), { feitos: 0, total: 0, pct: 0, completo: false }, 'etapa vazia não conta como completa')
assert.equal(progresso([{ feito: true }, { feito: true }]).completo, true)
assert.equal(modeloDe(undefined), MODELO_PADRAO)
assert.deepEqual(modeloDe([[' A ', 'A', '', 3], 'x']), [['A'], [], [], [], [], [], []])

// tom e BPM
assert.equal(tomValido('am'), 'Am'); assert.equal(tomValido('A#'), 'Bb'); assert.equal(tomValido('Db menor'), 'C#m')
assert.equal(tomValido('F♯m'), 'F#m'); assert.equal(tomValido('H'), null); assert.equal(tomValido(''), null)
assert.equal(nomeTom('Am'), 'Lá menor'); assert.equal(nomeTom('Eb'), 'Mi♭ maior'); assert.equal(nomeTom(null), '—')
assert.equal(bpmValido('92'), 92); assert.equal(bpmValido('92,5'), 92.5); assert.equal(bpmValido(500), null); assert.equal(bpmValido(''), null)

// ordem da mesa
const P = (id: string, ordem: number) => ({ id, nome: id, cor: '#ff4fb0', ordem, criado_em: '2026-12-01T00:00:00Z' })
const M = (id: string, projeto_id: string | null, ordem: number, mexida_em = '2026-12-10T12:00:00Z') => ({ id, titulo: id, projeto_id, ordem, etapa: 0, mexida_em })
const g = gruposDaMesa([P('ep', 1), P('album', 0)], [M('s1', null, 0, '2026-12-01T12:00:00Z'), M('f2', 'ep', 1), M('f1', 'ep', 0), M('s2', null, 0, '2026-12-17T12:00:00Z'), M('orfa', 'sumiu', 0, '2026-12-05T12:00:00Z')])
assert.deepEqual(g.map(x => x.projeto?.id ?? null), ['album', 'ep', null], 'projetos em ordem, "Sem projeto" por último')
assert.deepEqual(g[1].musicas.map(m => m.id), ['f1', 'f2'], 'faixas pela ordem')
assert.deepEqual(g[2].musicas.map(m => m.id), ['s2', 'orfa', 's1'], 'soltas: mexida por último primeiro')
assert.deepEqual(gruposDaMesa([P('ep', 0)], []).map(x => x.projeto?.id ?? null), ['ep'], 'sem soltas, sem o grupo "Sem projeto"')
assert.deepEqual(gruposDaMesa([], []).map(x => x.projeto), [null])

// mexida hoje (dia de São Paulo)
assert.equal(mexidaHoje('2026-12-18T02:00:00Z', '2026-12-17'), true, '23h de SP ainda é o dia 17')
assert.equal(mexidaHoje('2026-12-18T12:00:00Z', '2026-12-17'), false)
assert.equal(quando('2026-12-17T15:00:00Z', '2026-12-17'), 'hoje'); assert.equal(quando('2026-12-16T15:00:00Z', '2026-12-17'), 'ontem')
assert.equal(quando('2026-12-14T15:00:00Z', '2026-12-17'), 'há 3 dias'); assert.equal(quando('2026-11-02T15:00:00Z', '2026-12-17'), '02/11')

console.log('estudio: ok')

// ---------- S2: estrutura e versões ----------
{
  const { duracaoBloco, relogio, letraDoBloco, nomeNovo, fotoDaLetra, textoDaFoto, mesmaFoto, sessaoAcabou, versoesParaApagar } = await import('./estudio.ts')
  assert.equal(duracaoBloco({ compassos: 8, batidas: 4, bpm: null }, 96), 20)
  assert.equal(duracaoBloco({ compassos: 8, batidas: 3, bpm: 120 }, 96), 12, 'BPM do bloco vale mais')
  assert.equal(duracaoBloco({ compassos: 8, batidas: 4, bpm: null }, null), null)
  assert.equal(relogio(167), '2:47'); assert.equal(relogio(5), '0:05')
  const bs = [{ id: 'r', repete_de: null, letra: 'neon na garoa' }, { id: 'r2', repete_de: 'r', letra: '' }, { id: 'x', repete_de: 'sumiu', letra: 'própria' }]
  assert.equal(letraDoBloco(bs[1], bs), 'neon na garoa', 'refrão escrito uma vez'); assert.equal(letraDoBloco(bs[2], bs), 'própria')
  assert.equal(nomeNovo('verso', [{ tipo: 'verso' }]), 'Verso 2'); assert.equal(nomeNovo('refrao', [{ tipo: 'refrao' }]), 'Refrão'); assert.equal(nomeNovo('ponte', []), 'Ponte')
  const blocos = [{ id: 'b', nome: 'Refrão', letra: '[F]Neon na garoa', repete_de: null, ordem: 1 }, { id: 'a', nome: 'Verso 1', letra: 'A cidade', repete_de: null, ordem: 0 },
    { id: 'c', nome: 'Refrão', letra: '', repete_de: 'b', ordem: 2 }, { id: 'd', nome: 'Ponte', letra: '  ', repete_de: null, ordem: 3 }]
  const f = fotoDaLetra(blocos)
  assert.deepEqual(f.map(x => x.id), ['a', 'b'], 'em ordem, sem repetidos e sem vazios')
  assert.equal(textoDaFoto(f), 'VERSO 1\nA cidade\n\nREFRÃO\nNeon na garoa')
  assert.equal(mesmaFoto(f, fotoDaLetra(blocos)), true)
  const agora = Date.parse('2026-12-18T12:00:00Z')
  assert.equal(sessaoAcabou('2026-12-18T11:49:00Z', agora), true); assert.equal(sessaoAcabou('2026-12-18T11:55:00Z', agora), false); assert.equal(sessaoAcabou(null, agora), false)
  const vs = [
    { id: 'n', nome: 'antes do refrão novo', criada_em: '2026-10-01T15:00:00Z' },
    { id: 'a1', nome: null, criada_em: '2026-10-01T13:00:00Z' }, { id: 'a2', nome: null, criada_em: '2026-10-01T22:00:00Z' },
    { id: 'a3', nome: null, criada_em: '2026-10-02T02:30:00Z' }, // 23h30 do dia 1 em SP: é a última do dia 1
    { id: 'b1', nome: null, criada_em: '2026-10-05T13:00:00Z' },
    { id: 'r1', nome: null, criada_em: '2026-12-10T13:00:00Z' }, { id: 'r2', nome: null, criada_em: '2026-12-10T14:00:00Z' },
  ]
  assert.deepEqual(versoesParaApagar(vs, '2026-12-18').sort(), ['a1', 'a2'], 'recentes e nomeadas ficam; das velhas, a última de cada dia')
}
console.log('estudio S2: ok')
{
  const { caminhoDaw, estrelasCertas, statusDe } = await import('./estudio.ts')
  assert.deepEqual([{ etapa: 0 }, { etapa: 3 }, { etapa: 6 }, { etapa: 2, status: 'arquivada' }, { status: 'x' }].map(statusDe), ['ideia', 'andamento', 'concluida', 'arquivada', 'ideia'])
  assert.deepEqual([estrelasCertas(9), estrelasCertas('3'), estrelasCertas(null)], [5, 3, 0])
  assert.equal(caminhoDaw('"C:\\Beats\\noite.flp"'), 'C:\\Beats\\noite.flp')
  assert.equal(caminhoDaw('https://x.com/a.flp'), null)
  assert.equal(caminhoDaw('C:\\a.exe'), null)
}
