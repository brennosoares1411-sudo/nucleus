// Lógica da Casa sem banco e sem tela: frescor das rotinas, corredor do mercado, itens em texto, validade sugerida.
// Sem imports com alias: o teste roda com `node lib/casa.check.ts`. Datas são texto AAAA-MM-DD.

export const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 864e5)
export const maisDias = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
export const normalizar = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim()

export type Estado = 'emdia' | 'quase' | 'atrasada'
/** Frescor: o prazo conta da última vez feita. Quase = faltam até 20% do intervalo (mínimo 1 dia). Nunca feita = atrasada. */
export function frescor(cada: number, ultima: string | null, hoje: string) {
  if (!ultima) return { estado: 'atrasada' as Estado, resta: -1, vence: hoje, cheio: 0, texto: 'nunca feita' }
  const vence = maisDias(ultima, cada), resta = diasEntre(hoje, vence)
  const estado: Estado = resta < 0 ? 'atrasada' : resta <= Math.max(1, Math.round(cada * .2)) ? 'quase' : 'emdia'
  const texto = resta < 0 ? `atrasada ${-resta} ${resta === -1 ? 'dia' : 'dias'}` : resta === 0 ? 'vence hoje' : resta === 1 ? 'vence amanhã' : `em ${resta} dias`
  return { estado, resta, vence, cheio: Math.max(0, Math.min(1, resta / cada)), texto }
}

export const ROTINAS_INICIAIS: [string, number][] = [
  ['Lavar roupa normal', 7], ['Lavar roupa branca', 7], ['Limpar o banheiro', 14], ['Trocar a roupa de cama', 14],
  ['Limpar a geladeira', 30], ['Tirar o pó', 14], ['Aspirar e varrer', 7],
]
export const CORREDORES = ['Hortifrúti', 'Padaria', 'Açougue', 'Frios e laticínios', 'Mercearia', 'Bebidas', 'Congelados', 'Limpeza', 'Higiene']
export const HORARIOS = { cafe: '08:00', lanche_manha: '10:00', almoco: '12:00', lanche: '16:00', jantar: '19:30', ceia: '21:00' }
// As 5 refeições do cardápio. "ceia" ficou só para registros antigos (aparece como extra).
export const REFEICOES = [['cafe', 'Café'], ['lanche_manha', 'Lanche da manhã'], ['almoco', 'Almoço'], ['lanche', 'Lanche da tarde'], ['jantar', 'Jantar']] as const
export const NOME_REFEICAO: Record<string, string> = { ...Object.fromEntries(REFEICOES), ceia: 'Ceia' }
export type PrefCasa = { planta?: unknown; corredores?: string[]; horarios?: Partial<typeof HORARIOS>; memoria?: Record<string, string>; semeado?: boolean }

// Palavra → corredor. A correção do usuário (memória) vence o dicionário.
const DICIONARIO: [RegExp, string][] = [
  [/\b(banana|maca|laranja|limao|tomate|cebola|alho|batata|cenoura|alface|rucula|cebolinha|salsinha|coentro|pimentao|abobrinha|brocolis|couve|mamao|uva|morango|abacate|manga|pepino|cogumelo|gengibre|fruta|verdura|legume)/, 'Hortifrúti'],
  [/\b(pao|bisnaguinha|bolo|torrada|croissant)/, 'Padaria'],
  [/\b(carne|frango|peito|coxa|file|alcatra|patinho|acem|linguica|porco|bacon|peixe|tilapia|salmao|camarao|moida)/, 'Açougue'],
  [/\b(leite|queijo|mucarela|mussarela|presunto|iogurte|manteiga|requeijao|creme de leite|ovo|margarina|ricota|peito de peru)/, 'Frios e laticínios'],
  [/\b(agua|refrigerante|suco|cerveja|vinho|cha|energetico)/, 'Bebidas'],
  [/\b(congelad|sorvete|pizza|lasanha|hamburguer|nugget|polpa)/, 'Congelados'],
  [/\b(detergente|sabao|amaciante|desinfetante|agua sanitaria|esponja|saco de lixo|papel toalha|limpador|alvejante|multiuso|veja|pano)/, 'Limpeza'],
  [/\b(pasta de dente|creme dental|escova|shampoo|xampu|condicionador|sabonete|desodorante|papel higienico|fio dental|barbear|absorvente|hidratante)/, 'Higiene'],
]
export function corredorSugerido(nome: string, memoria: Record<string, string> = {}) {
  const n = normalizar(nome)
  if (memoria[n]) return memoria[n]
  return DICIONARIO.find(([r]) => r.test(n))?.[1] ?? 'Mercearia'
}

/** "2 leite, banana, 500g carne moída" → itens com quantidade em texto. Vírgula, "e" ou quebra de linha separam. */
export function interpretarItens(texto: string) {
  return texto.split(/,|\n|;| e (?=\S)/).map(s => s.trim()).filter(Boolean).map(s => {
    const m = s.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|l|ml|un|pct|cx|lata|latas|maço|maco|duzia|dúzia)?\.?\s+(?:de\s+)?(.+)$/i)
    const nome = (m ? m[3] : s).trim()
    return { nome: nome[0].toUpperCase() + nome.slice(1), quantidade: m ? `${m[1]}${m[2] ? ` ${m[2].toLowerCase()}` : ''}` : null }
  })
}

/** Botões − e + da quantidade em texto: "2 L" → "3 L"; g e ml andam de 100 em 100; vazio + vira "2". null = não dá para mexer. */
export function passoQtd(texto: string, sinal: 1 | -1): string | null {
  const m = (texto.trim() || '1').match(/^(\d+(?:[.,]\d+)?)(\s*)([^\d+]*)$/)
  if (!m) return null
  const n = Math.round((Number(m[1].replace(',', '.')) + sinal * (/^(g|ml)$/i.test(m[3].trim()) ? 100 : 1)) * 1000) / 1000
  return n > 0 ? `${String(n).replace('.', ',')}${m[2]}${m[3]}` : null
}

// Validade sugerida em dias, pelo nome e pelo lugar. O usuário confirma (ele preenche todo alimento).
const PRAZOS: [RegExp, Partial<Record<Lugar, number>>][] = [
  [/\b(peixe|camarao|carne moida|moida)/, { geladeira: 1, congelador: 90 }],
  [/\b(carne|frango|peito|coxa|file|porco|linguica|bacon)/, { geladeira: 2, congelador: 120 }],
  [/\b(leite)/, { geladeira: 7, armario: 120 }],
  [/\b(iogurte|requeijao|creme de leite|ricota)/, { geladeira: 15, armario: 180 }],
  [/\b(queijo|mucarela|mussarela|presunto|peito de peru)/, { geladeira: 7 }],
  [/\b(ovo)/, { geladeira: 21, armario: 14 }],
  [/\b(pao|bisnaguinha|bolo)/, { armario: 4, congelador: 60 }],
  [/\b(banana|tomate|morango|alface|rucula|cebolinha|salsinha|coentro|cogumelo|abacate|mamao|uva|manga)/, { geladeira: 5, armario: 4 }],
  [/\b(cebola|alho|batata|cenoura|maca|laranja|limao|abobrinha|pimentao|brocolis|couve|pepino)/, { geladeira: 10, armario: 14 }],
  [/\b(manteiga|margarina)/, { geladeira: 60 }],
]
export type Lugar = 'geladeira' | 'congelador' | 'armario'
export function validadeSugerida(nome: string, lugar: Lugar, hoje: string, lote = false): string | null {
  const n = normalizar(nome)
  if (DICIONARIO.slice(6).some(([r]) => r.test(n))) return null // limpeza e higiene não vencem
  if (lote) return maisDias(hoje, lugar === 'congelador' ? 60 : 3)
  const p = PRAZOS.find(([r]) => r.test(n))?.[1]
  const dias = p?.[lugar] ?? { geladeira: 5, congelador: 90, armario: 180 }[lugar]
  return maisDias(hoje, dias)
}

/** Lugar provável de um item recém-comprado. */
export function lugarSugerido(nome: string): Lugar {
  const n = normalizar(nome)
  if (/congelad|sorvete|polpa/.test(n)) return 'congelador'
  return /\b(leite|queijo|mucarela|mussarela|presunto|iogurte|manteiga|requeijao|ovo|carne|frango|peito|peixe|moida|alface|rucula|tomate|morango|cogumelo)/.test(n) ? 'geladeira' : 'armario'
}

// ---------- Segundo estoque: o que não é comida ----------
export type TipoEstoque = 'comida' | 'limpeza' | 'higiene' | 'casa'
export const TIPOS_ESTOQUE: Record<TipoEstoque, string> = { comida: 'Comida', limpeza: 'Limpeza', higiene: 'Higiene', casa: 'Casa' }
const CASA_RE = /\b(lampada|pilha|vela|fosforo|isqueiro|filtro de cafe|papel aluminio|filme plastico|guardanapo|copo descartavel|prato descartavel|saco plastico|pregador|racao|carvao)/
/** Pelo nome: limpeza, higiene, casa ou comida (o resto). A memória do usuário vence. */
export function tipoSugerido(nome: string, memoria: Record<string, TipoEstoque> = {}): TipoEstoque {
  const n = normalizar(nome)
  if (memoria[n]) return memoria[n]
  if (DICIONARIO[6][0].test(n)) return 'limpeza'
  if (DICIONARIO[7][0].test(n)) return 'higiene'
  return CASA_RE.test(n) ? 'casa' : 'comida'
}

/** Somar à validade (ou a hoje, se não tem): os toques +3d, +1 sem, +1 mês. */
export const VALIDADE_RAPIDA: [string, number][] = [['+3d', 3], ['+1 sem', 7], ['+1 mês', 30]]
export const somarValidade = (validade: string | null, hoje: string, n: number) => maisDias(validade && validade > hoje ? validade : hoje, n)

/** Modo inventário: itens comuns de cada lugar, para marcar o que tem. */
export const COMUNS: Record<Lugar | 'limpeza' | 'higiene', string[]> = {
  geladeira: ['Leite', 'Ovos', 'Manteiga', 'Queijo muçarela', 'Presunto', 'Iogurte', 'Requeijão', 'Creme de leite', 'Tomate', 'Alface', 'Cebolinha', 'Limão', 'Frango', 'Carne moída', 'Ketchup', 'Mostarda', 'Maionese', 'Água'],
  congelador: ['Frango congelado', 'Carne', 'Peixe', 'Hambúrguer', 'Pão de queijo', 'Polpa de fruta', 'Sorvete', 'Gelo', 'Legumes congelados', 'Pizza'],
  armario: ['Arroz', 'Feijão', 'Macarrão', 'Açúcar', 'Sal', 'Café', 'Óleo', 'Azeite', 'Farinha de trigo', 'Farofa', 'Molho de tomate', 'Extrato de tomate', 'Milho em lata', 'Atum', 'Aveia', 'Bolacha', 'Achocolatado', 'Vinagre', 'Alho', 'Cebola', 'Batata', 'Pão', 'Tempero pronto', 'Pimenta-do-reino'],
  limpeza: ['Detergente', 'Sabão em pó', 'Amaciante', 'Água sanitária', 'Desinfetante', 'Multiuso', 'Esponja', 'Saco de lixo', 'Papel toalha', 'Limpa-vidros', 'Álcool'],
  higiene: ['Papel higiênico', 'Sabonete', 'Shampoo', 'Condicionador', 'Pasta de dente', 'Escova de dente', 'Fio dental', 'Desodorante', 'Lâmina de barbear', 'Algodão', 'Cotonete'],
}

/** Uma refeição pode ter vários pratos: junta os do mesmo dia e refeição, na ordem em que foram postos. Cada extra fica sozinho. */
export function juntarPratos<T extends { data?: string; tipo: string }>(l: T[]): T[][] {
  const g = new Map<string, T[]>()
  l.forEach((r, k) => { const c = r.tipo === 'extra' ? `extra${k}` : `${r.data ?? ''}|${r.tipo}`; g.set(c, [...(g.get(c) ?? []), r]) })
  return [...g.values()]
}
