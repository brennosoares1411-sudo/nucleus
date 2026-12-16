// Pessoas: parentesco e grupos. Puro (sem banco), para rodar no servidor, na tela e no teste (node lib/familia.check.ts).
// Por baixo só existem pai, mãe e par; o resto (irmãos, avós, tios, primos, sobrinhos, sogros, cunhados…) é deduzido.

export type Sexo = 'm' | 'f' | null
export type Gente = { id: string; nome: string; sexo?: Sexo; pai_id: string | null; mae_id: string | null; par_id: string | null }
export type Papel = 'pai' | 'mae' | 'filho' | 'irmao' | 'par'
export type Parente = { id: string; rotulo: string; papel: Papel | null } // papel != null: vínculo gravado (dá para desfazer)

const normal = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/** Rótulo pelo sexo: masculino, feminino e neutro. */
const R: Record<string, [string, string, string]> = {
  pai: ['Pai', 'Pai', 'Pai'], mae: ['Mãe', 'Mãe', 'Mãe'], filho: ['Filho', 'Filha', 'Filho(a)'], par: ['Par', 'Par', 'Par'],
  irmao: ['Irmão', 'Irmã', 'Irmão(ã)'], avo: ['Avô', 'Avó', 'Avô(ó)'], neto: ['Neto', 'Neta', 'Neto(a)'], tio: ['Tio', 'Tia', 'Tio(a)'],
  primo: ['Primo', 'Prima', 'Primo(a)'], sobrinho: ['Sobrinho', 'Sobrinha', 'Sobrinho(a)'], sogro: ['Sogro', 'Sogra', 'Sogro(a)'],
  cunhado: ['Cunhado', 'Cunhada', 'Cunhado(a)'], genro: ['Genro', 'Nora', 'Genro/nora'], enteado: ['Enteado', 'Enteada', 'Enteado(a)'],
  padrasto: ['Padrasto', 'Madrasta', 'Padrasto/madrasta'],
}
export const rotulo = (tipo: keyof typeof R, sexo: Sexo | undefined) => R[tipo][sexo === 'm' ? 0 : sexo === 'f' ? 1 : 2]

/** Todos os parentes de uma pessoa, do mais perto ao mais longe, cada um uma vez só. */
export function parentesDe(id: string, todas: Gente[]): Parente[] {
  const por = new Map(todas.map(p => [p.id, p]))
  const eu = por.get(id)
  if (!eu) return []
  const pais = (x: string) => { const p = por.get(x); return [p?.pai_id, p?.mae_id].filter((v): v is string => Boolean(v) && por.has(v!)) }
  const filhos = (x: string) => todas.filter(p => p.pai_id === x || p.mae_id === x).map(p => p.id)
  const par = (x: string) => { const p = por.get(x)?.par_id; const volta = todas.find(o => o.par_id === x)?.id; return [...new Set([p, volta].filter((v): v is string => Boolean(v) && por.has(v!)))] }
  const irmaos = (x: string) => [...new Set(pais(x).flatMap(filhos))].filter(o => o !== x)
  const muitos = (ids: string[], f: (x: string) => string[]) => [...new Set(ids.flatMap(f))]

  const lista: Parente[] = []
  const vistos = new Set([id])
  const por_ = (ids: string[], tipo: keyof typeof R, papel: Papel | null = null) => {
    for (const o of ids) if (!vistos.has(o)) { vistos.add(o); lista.push({ id: o, rotulo: rotulo(tipo, por.get(o)!.sexo), papel }) }
  }
  if (eu.pai_id && por.has(eu.pai_id)) por_([eu.pai_id], 'pai', 'pai')
  if (eu.mae_id && por.has(eu.mae_id)) por_([eu.mae_id], 'mae', 'mae')
  por_(par(id), 'par', 'par')
  por_(filhos(id), 'filho', 'filho')
  por_(irmaos(id), 'irmao', 'irmao')
  por_(muitos(pais(id), par), 'padrasto')
  por_(muitos(par(id), filhos), 'enteado')
  por_(muitos(pais(id), pais), 'avo')
  por_(muitos(filhos(id), filhos), 'neto')
  const tios = muitos(pais(id), irmaos)
  por_(tios, 'tio'); por_(muitos(tios, par), 'tio')
  por_(muitos(tios, filhos), 'primo')
  por_(muitos(irmaos(id), filhos), 'sobrinho')
  por_(muitos(par(id), pais), 'sogro')
  por_([...muitos(par(id), irmaos), ...muitos(irmaos(id), par)], 'cunhado')
  por_(muitos(filhos(id), par), 'genro')
  return lista
}

// ---------- Grupos ----------

export type Grupo = { id: string; nome: string; cor: string; lembrar_dias: number | null; discreto: boolean; ordem: number }

/** Os grupos com que tudo começa. Vida amorosa nasce discreta (fora do mural geral). */
export const GRUPOS_INICIAIS: { nome: string; cor: string; discreto?: boolean }[] = [
  { nome: 'Amigos', cor: '#ffd66b' }, { nome: 'Trabalho', cor: '#9bd1ff' }, { nome: 'Vida amorosa', cor: '#ffc2dd', discreto: true },
  { nome: 'Conhecidos', cor: '#b8c4ff' }, { nome: 'Família', cor: '#ffb4a2' }, { nome: 'Escola', cor: '#c9e88a' },
  { nome: 'Faculdade', cor: '#d8b4fe' }, { nome: 'Outros', cor: '#7fe0cf' },
]
export const CORES_GRUPO = ['#ffb4a2', '#9bd1ff', '#c9e88a', '#ffd66b', '#d8b4fe', '#7fe0cf', '#ffc2dd', '#b8c4ff']

/** Palavras do cadastro rápido que apontam para um grupo inicial (comparadas sem acento). */
const PALAVRAS: Record<string, string[]> = {
  'Família': ['mae', 'pai', 'irma', 'irmao', 'prima', 'primo', 'tia', 'tio', 'avo', 'vo', 'sobrinha', 'sobrinho', 'madrinha', 'padrinho', 'cunhada', 'cunhado',
    'sogra', 'sogro', 'filha', 'filho', 'esposa', 'marido', 'enteada', 'enteado', 'neta', 'neto', 'familia', 'parente'],
  'Amigos': ['amiga', 'amigo', 'amigos', 'amigas', 'migo', 'miga', 'brother', 'parca', 'parceiro', 'parceira'],
  'Trabalho': ['trabalho', 'colega', 'chefe', 'gestor', 'gestora', 'cliente', 'firma', 'empresa', 'escritorio', 'estagio', 'job'],
  'Faculdade': ['faculdade', 'facul', 'universidade', 'uni', 'curso', 'mestrado', 'doutorado', 'pos', 'usp', 'unicamp', 'unesp'],
  'Escola': ['escola', 'colegio', 'ensino', 'medio', 'fundamental', 'cursinho', 'turma'],
  'Vida amorosa': ['namorada', 'namorado', 'crush', 'ex', 'ficante', 'rolo', 'date', 'paquera', 'noiva', 'noivo', 'amor'],
  'Conhecidos': ['conhecido', 'conhecida', 'conhecidos', 'vizinho', 'vizinha'],
}
const FEMININO = new Set(['mae', 'irma', 'prima', 'tia', 'sobrinha', 'madrinha', 'cunhada', 'sogra', 'filha', 'esposa', 'enteada', 'neta', 'amiga', 'amigas', 'miga', 'parceira',
  'gestora', 'namorada', 'noiva', 'conhecida', 'vizinha'])
const MASCULINO = new Set(['pai', 'irmao', 'primo', 'tio', 'sobrinho', 'padrinho', 'cunhado', 'sogro', 'filho', 'marido', 'enteado', 'neto', 'amigo', 'amigos', 'migo', 'parceiro',
  'gestor', 'namorado', 'noivo', 'conhecido', 'vizinho'])

/** "Ana, amiga da faculdade, 12/03, Campinas" → nome, grupos (ids), sexo, aniversário, cidade; o que sobra vira "como conheci". */
export function lerRapido(t: string, grupos: Pick<Grupo, 'id' | 'nome'>[]) {
  const partes = t.split(',').map(s => s.trim()).filter(Boolean)
  if (!partes.length) return null
  const [nome, ...resto] = partes
  const r = { nome, grupos: [] as string[], sexo: null as Sexo, aniversario: '', cidade: '', como_conheci: [] as string[] }
  const porNome = new Map(grupos.map(g => [normal(g.nome), g.id]))
  for (const x of resto) {
    const d = x.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/)
    if (d && !r.aniversario) {
      const ano = d[3] ? (d[3].length === 2 ? (Number(d[3]) > 30 ? '19' : '20') + d[3] : d[3]) : '1900'
      r.aniversario = `${ano}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`
      continue
    }
    const nx = normal(x)
    const palavras = nx.split(/[^a-z0-9]+/).filter(Boolean)
    // O nome inteiro de um grupo (inclusive os criados por você: "Vôlei") ou uma palavra-chave de um grupo inicial, na ordem do texto.
    const frase = ` ${palavras.join(' ')} `
    const achados: [number, string][] = []
    for (const [n, id] of porNome) { const i = frase.indexOf(` ${n} `); if (i >= 0) achados.push([i, id]) }
    for (const [g, chaves] of Object.entries(PALAVRAS)) {
      const id = porNome.get(normal(g)), i = palavras.findIndex(p => chaves.includes(p))
      if (id && i >= 0) achados.push([frase.indexOf(` ${palavras[i]} `), id])
    }
    if (achados.length) {
      for (const [, id] of achados.sort((a, b) => a[0] - b[0])) if (!r.grupos.includes(id)) r.grupos.push(id)
      if (!r.sexo) r.sexo = palavras.some(p => FEMININO.has(p)) ? 'f' : palavras.some(p => MASCULINO.has(p)) ? 'm' : null
    } else if (!r.cidade) r.cidade = x
    else r.como_conheci.push(x)
  }
  return r
}

/** Os nomes dos grupos da pessoa, na ordem em que foram marcados. */
export const nomesDe = (p: { grupos: string[] }, grupos: Pick<Grupo, 'id' | 'nome'>[]) => p.grupos.map(id => grupos.find(g => g.id === id)?.nome).filter((n): n is string => Boolean(n))

/** Lembrar se não vir em N dias: o menor entre o da pessoa e o dos grupos dela. */
export function lembrarEm(p: { lembrar_dias: number | null; grupos: string[] }, grupos: Pick<Grupo, 'id' | 'lembrar_dias'>[]) {
  const ns = [p.lembrar_dias, ...grupos.filter(g => p.grupos.includes(g.id)).map(g => g.lembrar_dias)].filter((n): n is number => Boolean(n))
  return ns.length ? Math.min(...ns) : null
}
