// Planta do apartamento (3D no PC, 2D no iPhone): cômodos, móveis, portas e janelas, em metros.
// Sem banco e sem tela. Sem imports com alias: o teste roda com `node lib/planta.check.ts`.
// Eixos da planta: x para a direita, y para baixo (no 3D, y vira z). rot em graus, sentido horário, de 90 em 90.
// Frente de um móvel com rot 0 = lado +y (para baixo na planta).

export type Modulo = 'estoque' | 'limpeza' | 'guarda-roupa' | 'musica' | 'filmes' | 'treino' | 'livros' | 'jogos'
export type Sala = { id: string; chave: string; nome: string; x: number; y: number; w: number; h: number; parede: string; piso: string; externo?: boolean }
export type Movel = { id: string; tipo: string; nome: string; x: number; y: number; w: number; d: number; h: number; z?: number; rot: number; cor: string; abre?: Modulo | null; desejo_id?: string | null }
export type Abertura = { id: string; tipo: 'porta' | 'janela' | 'cortina'; x: number; y: number; w: number; rot: number }
export type Planta = { versao: 1; salas: Sala[]; moveis: Movel[]; aberturas: Abertura[] }

export const MODULOS: Record<Modulo, [string, string]> = {
  estoque: ['Estoque de comida', '/compras?aba=estoque'], limpeza: ['Estoque de limpeza', '/compras?aba=estoque&tipo=casa'], 'guarda-roupa': ['Guarda-roupa', '/guarda-roupa'],
  musica: ['Música', '/musica'], filmes: ['Filmes e séries', '/filmes'], treino: ['Treino', '/treino'], livros: ['Livros', '/livros'], jogos: ['Jogos', '/jogos'],
}

/** Catálogo: nome, largura (x), profundidade (y), altura, cor e módulo que abre. z = altura do chão (armário suspenso). */
export const CATALOGO: Record<string, { nome: string; w: number; d: number; h: number; cor: string; z?: number; abre?: Modulo }> = {
  sofa: { nome: 'Sofá', w: 2.0, d: .9, h: .8, cor: '#8d9196' },
  poltrona: { nome: 'Poltrona', w: .8, d: .8, h: .8, cor: '#b9a58c' },
  rack: { nome: 'Rack com TV', w: 1.6, d: .4, h: .5, cor: '#f1efea', abre: 'filmes' },
  mesa: { nome: 'Mesa', w: 1.2, d: .8, h: .75, cor: '#c9a27a' },
  cadeira: { nome: 'Cadeira', w: .45, d: .45, h: .9, cor: '#6b5a4a' },
  aparador: { nome: 'Aparador com vitrola', w: 1.0, d: .4, h: .8, cor: '#f4f2ee', abre: 'musica' },
  bar: { nome: 'Bar', w: .6, d: .4, h: 1.0, cor: '#3b3b3b' },
  luminaria: { nome: 'Luminária de chão', w: .45, d: .45, h: 1.5, cor: '#f3e6c8' },
  planta: { nome: 'Vaso com planta', w: .4, d: .4, h: .9, cor: '#5c8a4f' },
  estante: { nome: 'Estante', w: 1.0, d: .35, h: 1.8, cor: '#d9c3a3', abre: 'livros' },
  geladeira: { nome: 'Geladeira', w: .7, d: .7, h: 1.8, cor: '#f5f5f3', abre: 'estoque' },
  fogao: { nome: 'Fogão', w: .55, d: .6, h: .85, cor: '#2f2f31' }, // com z > 0 vira cooktop sobre a bancada
  bancada: { nome: 'Pia e bancada', w: 1.6, d: .6, h: .9, cor: '#f2c230' },
  'armario-alto': { nome: 'Armário suspenso', w: 2.0, d: .35, h: .7, z: 1.5, cor: '#f2c230' },
  maquina: { nome: 'Máquina de lavar', w: .6, d: .6, h: .9, cor: '#f5f5f3' },
  'armario-limpeza': { nome: 'Armário de limpeza', w: .6, d: .45, h: 1.8, cor: '#e9ece4', abre: 'limpeza' },
  escrivaninha: { nome: 'Escrivaninha', w: 1.2, d: .6, h: .75, cor: '#f4f2ee', abre: 'jogos' },
  'cadeira-escritorio': { nome: 'Cadeira de escritório', w: .6, d: .6, h: 1.2, cor: '#c0392b' },
  'guarda-roupa': { nome: 'Guarda-roupa', w: 1.6, d: .6, h: 2.0, cor: '#6e4a2f', abre: 'guarda-roupa' },
  arara: { nome: 'Arara', w: 1.0, d: .45, h: 1.6, cor: '#2d2d2d', abre: 'guarda-roupa' },
  sapateira: { nome: 'Sapateira', w: .8, d: .35, h: 1.0, cor: '#f4f2ee', abre: 'guarda-roupa' },
  cama: { nome: 'Cama de casal', w: 1.4, d: 1.9, h: .5, cor: '#e8e4dc' },
  criado: { nome: 'Criado-mudo', w: .45, d: .4, h: .5, cor: '#c9a27a' },
  vaso: { nome: 'Vaso sanitário', w: .4, d: .65, h: .4, cor: '#fbfbfb' },
  'pia-banheiro': { nome: 'Bancada da pia', w: 1.2, d: .5, h: .85, cor: '#ece8e1' },
  box: { nome: 'Box do chuveiro', w: .9, d: .9, h: 1.9, cor: '#bfe3ef' },
  tapete: { nome: 'Tapete', w: 1.6, d: 1.2, h: .02, cor: '#c8b89a' },
  outro: { nome: 'Móvel', w: .8, d: .5, h: .8, cor: '#b8b2a7' },
}

export const r2 = (n: number) => Math.round(n * 100) / 100
export const encaixar = (n: number, passo = .05) => r2(Math.round(n / passo) * passo)
/** Tamanho ocupado na planta, já girado. */
export const pegada = (m: { w: number; d: number; rot: number }) => (m.rot % 180 === 0 ? { w: m.w, d: m.d } : { w: m.d, d: m.w })
export const dentro = (s: Sala, x: number, y: number) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h
/** Cômodo onde está o centro do móvel (o menor, se houver sobreposição). */
export const salaDe = (p: Planta, x: number, y: number) => p.salas.filter(s => dentro(s, x, y)).sort((a, b) => a.w * a.h - b.w * b.h)[0]
export const area = (p: Planta) => r2(p.salas.filter(s => !s.externo).reduce((t, s) => t + s.w * s.h, 0))
export const limites = (p: Planta) => {
  const xs = p.salas.flatMap(s => [s.x, s.x + s.w]), ys = p.salas.flatMap(s => [s.y, s.y + s.h])
  return xs.length ? { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } : { x0: 0, y0: 0, x1: 6, y1: 8 }
}

let seq = 0
export const novoId = (p = 'm') => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`
export function novoMovel(tipo: string, x: number, y: number, extra: Partial<Movel> = {}): Movel {
  const c = CATALOGO[tipo] ?? CATALOGO.outro
  return { id: novoId(), tipo: CATALOGO[tipo] ? tipo : 'outro', nome: c.nome, x, y, w: c.w, d: c.d, h: c.h, z: c.z ?? 0, rot: 0, cor: c.cor, abre: c.abre ?? null, ...extra }
}

// Cores reais (14/12): quarto azul, escritório terracota, sala verde-escura, cozinha/lavanderia verde-sálvia.
const SALAS: Omit<Sala, 'id'>[] = [
  { chave: 'sala', nome: 'Sala', x: 0, y: 2.3, w: 3, h: 3.15, parede: '#2f4a3a', piso: '#d9c7a8' },
  { chave: 'cozinha', nome: 'Cozinha e lavanderia', x: 3, y: 0, w: 3.45, h: 3.55, parede: '#a9b89a', piso: '#e7e3dc' },
  { chave: 'varanda', nome: 'Varanda', x: 3, y: 3.55, w: 3.45, h: 1.9, parede: '#d8d2c6', piso: '#b9b3a8', externo: true },
  { chave: 'banh', nome: 'Banheiro', x: 0, y: 9.45, w: 1.05, h: 3, parede: '#eef0ee', piso: '#e7e3dc' },
  { chave: 'corred', nome: 'Corredor', x: 0, y: 5.45, w: 1.05, h: 4, parede: '#f0ede6', piso: '#d9c7a8' },
  { chave: 'escrit', nome: 'Escritório', x: 1.05, y: 5.45, w: 3.4, h: 2.5, parede: '#b5563a', piso: '#d9c7a8' },
  { chave: 'quarto', nome: 'Quarto', x: 1.05, y: 7.95, w: 3.4, h: 3, parede: '#3d5f8f', piso: '#d9c7a8' },
  { chave: 'quintal', nome: 'Quintal', x: 1.05, y: 10.95, w: 3.4, h: 2, parede: '#d8d2c6', piso: '#b9b3a8', externo: true },
]
type M = [tipo: string, x: number, y: number, rot: number, extra?: Partial<Movel>]
const MOVEIS: M[] = [
  ['sofa', 2.4, 4.15, 270],
  ['tapete', 1.2, 4.05, 90],
  ['rack', 0.2, 4.05, 90],
  ['aparador', 1.4, 2.55, 0],
  ['bar', 2.4, 2.55, 0],
  ['luminaria', 0.25, 2.95, 0],
  ['planta', 0.85, 5.15, 0],
  ['bancada', 6.05, 2.7, 270],
  ['fogao', 6.05, 2.15, 270, { nome: 'Cooktop', z: .9, h: .04, w: .55, d: .5 }],
  ['geladeira', 6.05, 1.25, 0],
  ['armario-alto', 6.15, 2.55, 90],
  ['maquina', 6.1, 0.6, 90],
  ['armario-limpeza', 3.7, 0.75, 90],
  ['planta', 6.1, 5.25, 0, { nome: 'Plantas' }],
  ['pia-banheiro', 0.8, 10.25, 270],
  ['vaso', 0.7, 11.2, 270],
  ['box', 0.52, 11.95, 0],
  ['escrivaninha', 3.65, 5.87, 0],
  ['cadeira-escritorio', 3.65, 6.45, 180],
  ['luminaria', 1.35, 5.9, 0, { nome: 'Luminária tripé' }],
  ['guarda-roupa', 2.05, 7.65, 180],
  ['arara', 3.55, 7.7, 180],
  ['sapateira', 4.27, 6.85, 90],
  ['cama', 3.45, 9.45, 90],
  ['criado', 4.2, 8.45, 90],
  ['criado', 4.2, 10.45, 90],
  ['planta', 4.15, 12.65, 0],
]
const ABERTURAS: Omit<Abertura, 'id'>[] = [
  { tipo: 'porta', x: 0, y: 2.8, w: 0.9, rot: 90 }, // entrada (o aparador fica ao lado)
  { tipo: 'cortina', x: 3, y: 4.55, w: 1.6, rot: 90 }, // sala → varanda, atrás da cortina
  { tipo: 'janela', x: 4.7, y: 3.55, w: 1, rot: 0 }, // cozinha vê a varanda
  { tipo: 'porta', x: 0.52, y: 5.45, w: 0.9, rot: 0 }, // sala → corredor
  { tipo: 'porta', x: 1.05, y: 6.55, w: 0.8, rot: 90 }, // corredor → escritório
  { tipo: 'porta', x: 1.05, y: 8.7, w: 0.8, rot: 90 }, // corredor → quarto
  { tipo: 'porta', x: 0.52, y: 9.45, w: 0.7, rot: 0 }, // corredor → banheiro
  { tipo: 'janela', x: 4.45, y: 6.7, w: 1, rot: 90 },
  { tipo: 'janela', x: 4.45, y: 9.45, w: 1.2, rot: 90 },
  { tipo: 'porta', x: 2.75, y: 10.95, w: 0.8, rot: 0 }, // quarto → quintal
]

/** Planta inicial (desenhada pelo usuário no editor avulso em 14/12; escritório, quarto e quintal encostam no corredor). Cômodos ligam ao cadastro (tabela comodos) pelo começo do nome. */
export function plantaPadrao(cadastro: { id: string; nome: string }[] = []): Planta {
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  return {
    versao: 1,
    salas: SALAS.map(s => { const c = cadastro.find(x => norm(x.nome).startsWith(s.chave)); return { ...s, id: c?.id ?? s.chave, nome: c?.nome ?? s.nome } }),
    moveis: MOVEIS.map(([tipo, x, y, rot, extra], i) => novoMovel(tipo, x, y, { id: `m${i}`, rot, ...extra })),
    aberturas: ABERTURAS.map((a, i) => ({ ...a, id: `a${i}` })),
  }
}

/** Limpa o que vem do navegador antes de guardar (números no intervalo, textos curtos, no máximo 300 móveis). */
export function validarPlanta(p: unknown): Planta {
  const o = (p ?? {}) as Partial<Planta>
  const n = (v: unknown, min: number, max: number, padrao = min) => { const x = Number(v); return Number.isFinite(x) ? r2(Math.min(max, Math.max(min, x))) : padrao }
  const t = (v: unknown, max = 60) => typeof v === 'string' ? v.trim().slice(0, max) : ''
  const cor = (v: unknown, padrao: string) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : padrao
  const rot = (v: unknown) => ((Math.round(Number(v) / 90) * 90) % 360 + 360) % 360 || 0
  const salas = (Array.isArray(o.salas) ? o.salas : []).slice(0, 40).map(s => ({
    id: t(s.id, 40) || novoId('s'), chave: t(s.chave, 20), nome: t(s.nome) || 'Cômodo', x: n(s.x, 0, 40), y: n(s.y, 0, 40), w: n(s.w, .5, 30, 3), h: n(s.h, .5, 30, 3),
    parede: cor(s.parede, '#f0ede6'), piso: cor(s.piso, '#d9c7a8'), ...(s.externo ? { externo: true } : {}),
  }))
  const moveis = (Array.isArray(o.moveis) ? o.moveis : []).slice(0, 300).map(m => ({
    id: t(m.id, 40) || novoId(), tipo: CATALOGO[m.tipo] ? m.tipo : 'outro', nome: t(m.nome) || 'Móvel', x: n(m.x, 0, 40), y: n(m.y, 0, 40),
    w: n(m.w, .05, 6, .8), d: n(m.d, .05, 6, .5), h: n(m.h, .01, 3, .8), z: n(m.z, 0, 2.5, 0), rot: rot(m.rot), cor: cor(m.cor, '#b8b2a7'),
    abre: m.abre && m.abre in MODULOS ? m.abre : null, desejo_id: typeof m.desejo_id === 'string' && /^[0-9a-f-]{36}$/i.test(m.desejo_id) ? m.desejo_id : null,
  }))
  const aberturas = (Array.isArray(o.aberturas) ? o.aberturas : []).slice(0, 60).map(a => ({
    id: t(a.id, 40) || novoId('a'), tipo: (['porta', 'janela', 'cortina'] as const).includes(a.tipo) ? a.tipo : 'porta', x: n(a.x, 0, 40), y: n(a.y, 0, 40), w: n(a.w, .3, 4, .8), rot: rot(a.rot) % 180,
  }))
  return { versao: 1, salas, moveis, aberturas }
}
