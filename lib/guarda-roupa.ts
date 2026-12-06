// Guarda-roupa sem banco e sem tela: armário fixo, sugestão do dia, ocasião pela agenda, números e lista doar/vender.
// Sem imports com alias: o teste roda com `node lib/guarda-roupa.check.ts`. Datas são texto AAAA-MM-DD.

const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 864e5)
const sem = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

// Armário real (foto de 05/12/2026), fixo no código: em cima 3 pares de portas; embaixo porta dupla, 4 gavetas, porta dupla.
export const COMPARTIMENTOS = [
  { id: 'cab1', nome: 'Cabideiro da esquerda', curto: 'Cabideiro 1', zona: 'alto', tipo: 'cabide', dica: 'camisas e polos' },
  { id: 'prat', nome: 'Prateleiras do meio', curto: 'Prateleiras', zona: 'alto', tipo: 'prateleira', dica: 'camisetas e moletons' },
  { id: 'cab2', nome: 'Cabideiro da direita', curto: 'Cabideiro 2', zona: 'alto', tipo: 'cabide', dica: 'calças e jaquetas' },
  { id: 'sapat', nome: 'Sapateira', curto: 'Sapateira', zona: 'baixo', tipo: 'sapateira', dica: 'calçados' },
  { id: 'gav1', nome: 'Gaveta 1', curto: 'Gaveta 1', zona: 'gaveta', tipo: 'gaveta', dica: 'relógios, cintos e óculos' },
  { id: 'gav2', nome: 'Gaveta 2', curto: 'Gaveta 2', zona: 'gaveta', tipo: 'gaveta', dica: 'bermudas' },
  { id: 'gav3', nome: 'Gaveta 3', curto: 'Gaveta 3', zona: 'gaveta', tipo: 'gaveta', dica: 'roupa de treino' },
  { id: 'gav4', nome: 'Gaveta 4', curto: 'Gaveta 4', zona: 'gaveta', tipo: 'gaveta', dica: 'meias, cuecas e pijamas' },
  { id: 'perf', nome: 'Porta de baixo da direita', curto: 'Perfumes', zona: 'baixo', tipo: 'prateleira', dica: 'perfumes e bonés' },
] as const
export type Compartimento = typeof COMPARTIMENTOS[number]['id']

export const TIPOS = {
  camiseta: 'Camiseta', polo: 'Polo', camisa: 'Camisa', regata: 'Regata', moletom: 'Moletom', jaqueta: 'Jaqueta', blazer: 'Blazer',
  calca: 'Calça', bermuda: 'Bermuda', short: 'Short', tenis: 'Tênis', sapato: 'Sapato', chinelo: 'Chinelo', bota: 'Bota',
  bone: 'Boné', relogio: 'Relógio', cinto: 'Cinto', oculos: 'Óculos', bolsa: 'Bolsa ou mochila', perfume: 'Perfume', outro: 'Outro',
} as const
export type Tipo = keyof typeof TIPOS
export type Categoria = 'roupas' | 'calcados' | 'acessorios' | 'perfumes'
export const CATEGORIAS: Record<Categoria, string> = { roupas: 'Roupas', calcados: 'Calçados', acessorios: 'Acessórios', perfumes: 'Perfumes' }
export const OCASIOES = ['Casual', 'Trabalho', 'Sair', 'Treino', 'Evento'] as const
export const ESTACOES = ['Calor', 'Meia-estação', 'Frio'] as const

export const categoriaDoTipo = (t: Tipo): Categoria =>
  ['tenis', 'sapato', 'chinelo', 'bota'].includes(t) ? 'calcados' : ['bone', 'relogio', 'cinto', 'oculos', 'bolsa'].includes(t) ? 'acessorios' : t === 'perfume' ? 'perfumes' : 'roupas'
/** Posição automática: o tipo diz o compartimento (o usuário pode trocar). Treino vai para a gaveta 3. */
export function compartimentoDoTipo(t: Tipo, ocasioes: string[] = []): Compartimento {
  if (ocasioes.length === 1 && ocasioes[0] === 'Treino' && categoriaDoTipo(t) === 'roupas') return 'gav3'
  const m: Partial<Record<Tipo, Compartimento>> = { camisa: 'cab1', polo: 'cab1', blazer: 'cab1', camiseta: 'prat', regata: 'prat', moletom: 'prat', calca: 'cab2', jaqueta: 'cab2',
    tenis: 'sapat', sapato: 'sapat', chinelo: 'sapat', bota: 'sapat', relogio: 'gav1', cinto: 'gav1', oculos: 'gav1', bermuda: 'gav2', short: 'gav2', perfume: 'perf', bone: 'perf', bolsa: 'perf' }
  return m[t] ?? 'prat'
}

export type Peca = { id: string; nome: string; tipo: Tipo; categoria: Categoria; estacoes: string[]; ocasioes: string[]; material: string | null; favorita: boolean
  compra: string | null; criado_em: string; destino: 'doar' | 'vender' | 'manter' | null; destino_em: string | null; saiu_em: string | null }
export type Uso = { data: string; pecas: string[] }
export type Clima = { min: number; max: number; chuva: number; chuvaHora: string | null; codigo: number }

/** Quantas vezes e quando foi a última, por peça. */
export function usosPorPeca(usos: Uso[]) {
  const m = new Map<string, { n: number; ultimo: string }>()
  for (const u of usos) for (const p of new Set(u.pecas)) {
    const x = m.get(p)
    m.set(p, { n: (x?.n ?? 0) + 1, ultimo: !x || u.data > x.ultimo ? u.data : x.ultimo })
  }
  return m
}
export const noArmario = (p: Peca) => !p.saiu_em && p.destino !== 'doar' && p.destino !== 'vender'

export const estacaoDoClima = (c: Clima) => c.max >= 28 ? 'Calor' : c.max < 20 || c.min < 13 ? 'Frio' : 'Meia-estação'

/** Ocasião pelos compromissos do dia (título e lugar). Evento > Trabalho > Sair > Treino > Casual. */
export function ocasiaoDaAgenda(textos: string[]): typeof OCASIOES[number] {
  const t = sem(textos.join(' | '))
  if (/casamento|formatura|batizado|cerimonia|festa de gala|velorio|entrevista/.test(t)) return 'Evento'
  if (/plantao|trabalho|reuniao|hospital|clinicas|escritorio|expediente|turno/.test(t)) return 'Trabalho'
  if (/jantar|bar\b|balada|festa|aniversario|show|encontro|date|cinema|happy hour|restaurante/.test(t)) return 'Sair'
  if (/treino|academia|corrida|futebol|crossfit|pedal|natacao/.test(t)) return 'Treino'
  return 'Casual'
}

// Vagas do look: cada uma pega a melhor peça. Camada só com chuva ou frio. Perfume e acessório são extras.
export const VAGAS = [
  ['cima', ['camisa', 'polo', 'camiseta', 'regata', 'blazer']], ['baixo', ['calca', 'bermuda', 'short']], ['pes', ['tenis', 'sapato', 'chinelo', 'bota']],
  ['camada', ['jaqueta', 'moletom']], ['acessorio', ['relogio', 'cinto', 'oculos', 'bone']], ['perfume', ['perfume']],
] as const satisfies readonly (readonly [string, readonly Tipo[]])[]
export type Vaga = typeof VAGAS[number][0]

/**
 * Sugestão do dia. Nota = dias parada (até 60; nunca usada conta como 60) + favorita + impermeável na chuva.
 * Peças usadas pouco sobem. travadas: vaga → peça fixa. pulos: vaga → quantas vezes pediu outra (pega a próxima da fila).
 */
export function sugerir<T extends Peca>(a: { pecas: T[]; usos: Uso[]; clima: Clima; ocasiao: string; hoje: string; travadas?: Partial<Record<Vaga, string>>; pulos?: Partial<Record<Vaga, number>> }) {
  const est = estacaoDoClima(a.clima), u = usosPorPeca(a.usos.filter(x => x.data < a.hoje))
  const chuva = a.clima.chuva >= 50, camada = chuva || a.clima.min < 18 || est === 'Frio'
  const quente = a.clima.max >= 28 && !['Trabalho', 'Evento'].includes(a.ocasiao)
  return VAGAS.filter(([v]) => v !== 'camada' || camada).map(([vaga, tipos]) => {
    const fila = a.pecas
      .filter(p => noArmario(p) && (tipos as readonly string[]).includes(p.tipo)
        && (!p.ocasioes.length || p.ocasioes.includes(a.ocasiao)) && (!p.estacoes.length || p.estacoes.includes(est))
        && (!['bermuda', 'short'].includes(p.tipo) || quente || a.ocasiao === 'Treino'))
      .map(p => {
        const ult = u.get(p.id)?.ultimo, parada = ult ? diasEntre(ult, a.hoje) : 60
        return { p, nota: Math.min(parada, 60) + (p.favorita ? 5 : 0) + (vaga === 'camada' && chuva && /imperme|corta.?vento/.test(sem(`${p.material ?? ''} ${p.nome}`)) ? 40 : 0)
          - (vaga === 'baixo' && quente && p.tipo === 'calca' ? 30 : 0) }
      })
      .sort((x, y) => y.nota - x.nota || x.p.nome.localeCompare(y.p.nome))
    const fixa = a.travadas?.[vaga] && a.pecas.find(p => p.id === a.travadas![vaga])
    const k = (a.pulos?.[vaga] ?? 0) % Math.max(1, fila.length)
    return { vaga, peca: fixa || fila[k]?.p, opcoes: fila.length }
  }).filter((x): x is { vaga: Vaga; peca: T; opcoes: number } => Boolean(x.peca))
}

/** Os porquês da sugestão, em frases curtas. */
export function porques(s: { vaga: Vaga; peca: Peca }[], a: { clima: Clima; ocasiao: string; motivoOcasiao: string | null; usos: Uso[]; hoje: string }) {
  const r = [`${a.clima.min}°–${a.clima.max}°${a.clima.chuva >= 50 ? `, chuva ${a.clima.chuvaHora ? `a partir das ${a.clima.chuvaHora}` : 'no dia'} (${a.clima.chuva}%)` : ''}`]
  if (a.motivoOcasiao) r.push(`${a.motivoOcasiao} na agenda: ${a.ocasiao.toLowerCase()}`)
  const camada = s.find(x => x.vaga === 'camada'); if (camada) r.push(`${a.clima.chuva >= 50 ? 'Chuva' : 'Frio'}: ${camada.peca.nome.toLowerCase()}`)
  const u = usosPorPeca(a.usos.filter(x => x.data < a.hoje))
  const parada = s.map(x => x.peca).filter(p => p.categoria === 'roupas').map(p => ({ p, d: u.get(p.id) ? diasEntre(u.get(p.id)!.ultimo, a.hoje) : null }))
    .sort((x, y) => (y.d ?? 999) - (x.d ?? 999))[0]
  if (parada && (parada.d == null || parada.d > 20)) r.push(`${parada.p.nome} ${parada.d == null ? 'ainda não foi usada' : `parada há ${parada.d} dias`}`)
  return r
}

/** Números do armário. Perfumes ficam fora de "usa pouco" e de doar/vender. */
export function numeros<T extends Peca>(pecas: T[], usos: Uso[], hoje: string) {
  const u = usosPorPeca(usos), ativas = pecas.filter(noArmario), roupas = ativas.filter(p => p.categoria !== 'perfumes')
  const desde = (p: T) => { const x = u.get(p.id); return x ? diasEntre(x.ultimo, hoje) : null }
  const uso = (p: T) => ({ p, n: u.get(p.id)?.n ?? 0, dias: desde(p) })
  const lista = roupas.map(uso)
  return {
    total: ativas.length,
    usadas30: lista.filter(x => x.dias != null && x.dias <= 30).length,
    nunca: lista.filter(x => x.n === 0).length,
    paradas90: lista.filter(x => (x.dias ?? diasEntre((x.p.compra ?? x.p.criado_em).slice(0, 10), hoje)) >= 90).length,
    mais: [...lista].filter(x => x.n).sort((a, b) => b.n - a.n || a.p.nome.localeCompare(b.p.nome)).slice(0, 8),
    pouco: [...lista].sort((a, b) => a.n - b.n || (b.dias ?? 9999) - (a.dias ?? 9999) || a.p.nome.localeCompare(b.p.nome)).slice(0, 8),
    porCategoria: (Object.keys(CATEGORIAS) as Categoria[]).map(c => {
      const l = ativas.filter(p => p.categoria === c).map(uso)
      return { c, total: l.length, usadas30: l.filter(x => x.dias != null && x.dias <= 30).length }
    }),
  }
}

/**
 * Doar ou vender: nunca usada 90+ dias depois da compra (ou do cadastro), ou parada há 180+ dias.
 * "Manter" tira da lista por 180 dias. Já marcada para doar/vender aparece à parte (separadas), até sair.
 */
export function doarVender<T extends Peca>(pecas: T[], usos: Uso[], hoje: string) {
  const u = usosPorPeca(usos)
  const candidatas = pecas.filter(p => !p.saiu_em && p.categoria !== 'perfumes' && !(p.destino === 'manter' && p.destino_em && diasEntre(p.destino_em, hoje) < 180)
    && p.destino !== 'doar' && p.destino !== 'vender')
    .map(p => { const x = u.get(p.id); return { p, n: x?.n ?? 0, ultimo: x?.ultimo ?? null } })
    .filter(x => x.ultimo ? diasEntre(x.ultimo, hoje) >= 180 : diasEntre((x.p.compra ?? x.p.criado_em).slice(0, 10), hoje) >= 90)
    .sort((a, b) => (a.ultimo ?? '0') < (b.ultimo ?? '0') ? -1 : 1)
  const separadas = pecas.filter(p => !p.saiu_em && (p.destino === 'doar' || p.destino === 'vender'))
  return { candidatas, separadas }
}
