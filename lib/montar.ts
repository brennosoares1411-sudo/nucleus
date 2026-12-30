// Montar a semana, sem banco e sem tela: o que está "na mão" e as linhas que entram ou saem do cardápio.
import { normalizar } from './casa.ts'
import { partesEmOrdem, type Grupo, type Marmita, type Refeicao } from './cardapio.ts'

type Parte = Pick<Refeicao, 'espaco' | 'receita_id' | 'texto'>
/** Um prato que se pode pôr em qualquer lugar: receita, só o nome, marmita, delivery… k diz se dois pratos são o mesmo. */
export type Coisa = { k: string; marmita: string | null; partes: Parte[] }
export type Destino = { data: string; tipo: string; coisas: Coisa[] }

const chave = (l: Parte) => l.receita_id ? `r:${l.receita_id}` : `${l.espaco === 'sobra' ? 'receita' : l.espaco}:${normalizar(l.texto ?? '')}`
export const deReceita = (id: string): Coisa => ({ k: `r:${id}`, marmita: null, partes: [{ espaco: 'receita', receita_id: id, texto: null }] })
export const deTexto = (texto: string | null, espaco = 'receita'): Coisa => { const l = { espaco, receita_id: null, texto: texto?.trim() || null }; return { k: chave(l), marmita: null, partes: [l] } }
export const deMarmita = (m: Marmita): Coisa => ({ k: `m:${m.id}`, marmita: m.id, partes: partesEmOrdem(m.itens).map(x => ({ espaco: 'receita', receita_id: x.r ?? null, texto: x.t ?? null })) })
export const deGrupo = (g: Grupo): Coisa => ({ k: g.marmita ? `m:${g.marmita}` : chave(g.linhas[0]), marmita: g.marmita, partes: g.linhas.map(({ espaco, receita_id, texto }) => ({ espaco, receita_id, texto })) })
/** Marmitas que ainda não têm dia. */
export const semDia = (m: Marmita, grupos: Grupo[]) => Math.max(0, m.n + m.ajuste - grupos.filter(g => g.marmita === m.id && !g.linhas[0].nao_comi).length)

/** As linhas que faltam em cada destino: o que já está lá não repete. Acabou a marmita, o prato entra sem contar nela. */
export function juntar(destinos: Destino[], grupos: Grupo[], marmitas: Marmita[], nova: (l: Parte & { data: string; tipo: string; marmita_id: string | null }) => Refeicao) {
  const sobra = new Map(marmitas.map(m => [m.id, semDia(m, grupos)])), por: Refeicao[] = []
  let semConta = false
  for (const { data, tipo, coisas } of destinos) {
    const tem = new Set(grupos.filter(g => g.data === data && g.tipo === tipo).map(g => deGrupo(g).k))
    for (const c of coisas) {
      if (tem.has(c.k)) continue
      tem.add(c.k)
      const n = c.marmita ? sobra.get(c.marmita) ?? 0 : 0
      if (c.marmita && n < 1) semConta = true; else if (c.marmita) sobra.set(c.marmita, n - 1)
      por.push(...c.partes.map(l => nova({ ...l, data, tipo, marmita_id: n > 0 ? c.marmita : null })))
    }
  }
  return { por, semConta }
}
/** Os pratos de `coisas` que já estão no espaço, se todos estiverem: tocar de novo tira. */
export function jaEstao(data: string, tipo: string, coisas: Coisa[], grupos: Grupo[]): Grupo[] | null {
  const l = grupos.filter(g => g.data === data && g.tipo === tipo), r = coisas.map(c => l.find(g => deGrupo(g).k === c.k))
  return coisas.length && r.every(Boolean) ? r as Grupo[] : null
}
/** Os destinos de copiar um dia inteiro (as refeições fixas). */
export const diaInteiro = (de: string, para: string, tipos: string[], grupos: Grupo[]): Destino[] => tipos.map(tipo => ({ data: para, tipo, coisas: grupos.filter(g => g.data === de && g.tipo === tipo).map(deGrupo) })).filter(x => x.coisas.length)
