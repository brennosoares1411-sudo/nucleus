// Planta do apartamento (3D no PC, 2D no iPhone): cômodos, móveis, portas e janelas, em metros.
// Sem banco e sem tela. Sem imports com alias: o teste roda com `node lib/planta.check.ts`.
// Eixos da planta: x para a direita, y para baixo (no 3D, y vira z). rot em graus, sentido horário, de 90 em 90.
// Frente de um móvel com rot 0 = lado +y (para baixo na planta).

export type Modulo = 'estoque' | 'limpeza' | 'guarda-roupa' | 'musica' | 'filmes' | 'treino' | 'livros'
export type Sala = { id: string; chave: string; nome: string; x: number; y: number; w: number; h: number; parede: string; piso: string; externo?: boolean }
export type Movel = { id: string; tipo: string; nome: string; x: number; y: number; w: number; d: number; h: number; z?: number; rot: number; cor: string; abre?: Modulo | null; desejo_id?: string | null }
export type Abertura = { id: string; tipo: 'porta' | 'janela' | 'cortina'; x: number; y: number; w: number; rot: number }
export type Planta = { versao: 1; salas: Sala[]; moveis: Movel[]; aberturas: Abertura[] }

export const MODULOS: Record<Modulo, [string, string]> = {
  estoque: ['Estoque de comida', '/casa?aba=estoque'], limpeza: ['Estoque de limpeza', '/casa?aba=estoque&tipo=casa'], 'guarda-roupa': ['Guarda-roupa', '/guarda-roupa'],
  musica: ['Música', '/musica'], filmes: ['Filmes e séries', '/filmes'], treino: ['Treino', '/treino'], livros: ['Livros', '/livros'],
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
  fogao: { nome: 'Fogão', w: .55, d: .6, h: .85, cor: '#2f2f31' },
  bancada: { nome: 'Pia e bancada', w: 1.6, d: .6, h: .9, cor: '#f2c230' },
  'armario-alto': { nome: 'Armário suspenso', w: 2.0, d: .35, h: .7, z: 1.5, cor: '#f2c230' },
  maquina: { nome: 'Máquina de lavar', w: .6, d: .6, h: .9, cor: '#f5f5f3' },
  'armario-limpeza': { nome: 'Armário de limpeza', w: .6, d: .45, h: 1.8, cor: '#e9ece4', abre: 'limpeza' },
  escrivaninha: { nome: 'Escrivaninha', w: 1.2, d: .6, h: .75, cor: '#f4f2ee' },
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
  { chave: 'sala', nome: 'Sala', x: 0, y: 1, w: 3, h: 3.6, parede: '#2f4a3a', piso: '#d9c7a8' },
  { chave: 'cozinha', nome: 'Cozinha e lavanderia', x: 3, y: 0, w: 3.4, h: 2.6, parede: '#a9b89a', piso: '#e7e3dc' },
  { chave: 'varanda', nome: 'Varanda', x: 3, y: 2.6, w: 3.4, h: 2, parede: '#d8d2c6', piso: '#b9b3a8', externo: true },
  { chave: 'banh', nome: 'Banheiro', x: 0, y: 4.6, w: 1.9, h: 3, parede: '#eef0ee', piso: '#e7e3dc' },
  { chave: 'corred', nome: 'Corredor', x: 1.9, y: 4.6, w: 1.1, h: 3, parede: '#f0ede6', piso: '#d9c7a8' },
  { chave: 'escrit', nome: 'Escritório', x: 3, y: 4.6, w: 3.4, h: 2.4, parede: '#b5563a', piso: '#d9c7a8' },
  { chave: 'quarto', nome: 'Quarto', x: 3, y: 7, w: 3.4, h: 3, parede: '#3d5f8f', piso: '#d9c7a8' },
  { chave: 'quintal', nome: 'Quintal', x: 3, y: 10, w: 3.4, h: 2, parede: '#d8d2c6', piso: '#b9b3a8', externo: true },
]
type M = [tipo: string, x: number, y: number, rot: number, extra?: Partial<Movel>]
const MOVEIS: M[] = [
  ['sofa', .5, 3.1, 270], ['tapete', 1.5, 3.1, 90], ['rack', 2.75, 2.2, 90], ['aparador', 1.55, 1.25, 0], ['bar', 2.4, 1.25, 0], ['luminaria', .35, 1.4, 0], ['planta', .35, 4.25, 0],
  ['bancada', 4.15, .3, 0], ['fogao', 5.3, .3, 0], ['geladeira', 6.0, .4, 0], ['armario-alto', 4.4, .18, 0], ['maquina', 6.05, 1.55, 90], ['armario-limpeza', 6.12, 2.2, 90],
  ['planta', 6.1, 4.3, 0, { nome: 'Plantas' }],
  ['pia-banheiro', .3, 5.4, 270], ['vaso', .35, 6.45, 270], ['box', 1.4, 7.1, 0],
  ['escrivaninha', 5.6, 4.92, 0], ['cadeira-escritorio', 5.6, 5.5, 180], ['luminaria', 3.3, 4.95, 0, { nome: 'Luminária tripé' }],
  ['guarda-roupa', 4.0, 6.7, 180], ['arara', 5.5, 6.75, 180], ['sapateira', 6.22, 5.9, 90],
  ['cama', 5.4, 8.5, 90], ['criado', 6.15, 7.5, 90], ['criado', 6.15, 9.5, 90],
  ['planta', 6.1, 11.7, 0],
]
const ABERTURAS: Omit<Abertura, 'id'>[] = [
  { tipo: 'porta', x: .8, y: 1, w: .9, rot: 0 }, // entrada (o aparador fica ao lado)
  { tipo: 'cortina', x: 3, y: 3.6, w: 1.6, rot: 90 }, // sala → varanda, atrás da cortina
  { tipo: 'janela', x: 4.7, y: 2.6, w: 1.0, rot: 0 }, // cozinha vê a varanda
  { tipo: 'porta', x: 2.45, y: 4.6, w: .8, rot: 0 }, { tipo: 'porta', x: 1.9, y: 6.4, w: .7, rot: 90 },
  { tipo: 'porta', x: 3, y: 5.3, w: .8, rot: 90 }, { tipo: 'porta', x: 3, y: 7.35, w: .8, rot: 90 },
  { tipo: 'janela', x: 6.4, y: 5.6, w: 1.0, rot: 90 }, { tipo: 'janela', x: 6.4, y: 8.4, w: 1.2, rot: 90 }, { tipo: 'porta', x: 4.7, y: 10, w: .8, rot: 0 },
]

/** Planta inicial (vídeos de 14/12 + respostas). Cômodos ligam ao cadastro (tabela comodos) pelo começo do nome. */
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
