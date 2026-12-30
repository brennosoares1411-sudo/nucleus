'use client'
// Peças comuns do Cardápio, do Mês e das Receitas: foto ou letreiro do prato, nomes, datas, linhas novas e as opções com foto.
import { Bike, Plus, Utensils, X } from 'lucide-react'
import { maisDias, NOME_REFEICAO, REFEICOES } from '@/lib/casa'
import type { Grupo, Refeicao } from '@/lib/cardapio'
import { corDa, fotoDa, type Ctx, type Receita } from './tela'

export const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], DIAS_L = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
export const ds = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay()
export const segunda = (d: string) => maisDias(d, -((ds(d) + 6) % 7))
export const num = (d: string) => Number(d.slice(8, 10)), dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
export const ESPACOS = { receita: 'Receita', sobra: 'Sobra', delivery: 'Delivery', fora: 'Comer fora' } as const
export const nomeTipo = (t: string) => t === 'extra' ? 'Extra' : NOME_REFEICAO[t] ?? t
export const TIPOS_FIXOS = REFEICOES.map(([t]) => t as string)

const receitaDe = (l: Refeicao, receitas: Receita[]) => receitas.find(r => r.id === l.receita_id)
export const nomeLinha = (l: Refeicao, receitas: Receita[]) => receitaDe(l, receitas)?.nome ?? l.texto ?? ESPACOS[l.espaco as keyof typeof ESPACOS]
export const nomeGrupo = (g: Grupo, receitas: Receita[]) => nomeLinha(g.linhas[0], receitas)
export const restoGrupo = (g: Grupo, receitas: Receita[]) => g.linhas.slice(1).map(l => nomeLinha(l, receitas)).join(', ')
export const receitaGrupo = (g: Grupo, receitas: Receita[]) => receitaDe(g.linhas[0], receitas)
export const corGrupo = (g: Grupo, receitas: Receita[]) => { const r = receitaGrupo(g, receitas); return r ? corDa(r) : g.linhas[0].espaco === 'fora' ? 'var(--c1)' : g.linhas[0].espaco === 'delivery' ? 'var(--c5)' : 'var(--c0)' }
export const linhaNova = (m: Partial<Refeicao> & { data: string; tipo: string }): Refeicao => ({ id: crypto.randomUUID(), espaco: 'receita', receita_id: null, texto: null, comeu: false, nao_comi: false, nome_extra: null, hora_extra: null, preparo_id: null, marmita_id: null, ...m })
export const doDia = (grupos: Grupo[], data: string, tipo?: string) => grupos.filter(g => g.data === data && (!tipo || g.tipo === tipo))
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
export const cor = (c: string) => ({ '--c': c }) as React.CSSProperties

/** Foto do prato; sem foto, a primeira palavra do nome em cor forte (ou só a cor, com `mudo`). */
export function Foto({ r, espaco, mudo }: { r?: Receita | null; espaco?: string; mudo?: boolean }) {
  if (r?.tem_foto) return <span className="k-ft">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={fotoDa(r)} alt="" loading="lazy" draggable={false} /></span>
  if (r) { const p = r.nome.split(' ')[0]; return <span className="k-ft k-let" style={cor(corDa(r))}>{!mudo && <b className={p.length > 7 ? 'k-lg' : ''}>{p}</b>}</span> }
  const I = espaco === 'delivery' ? Bike : Utensils
  return <span className="k-ft k-let" style={cor('var(--ac)')}><I /></span>
}
export const FotoGrupo = ({ g, receitas, mudo }: { g: Grupo; receitas: Receita[]; mudo?: boolean }) => <Foto r={receitaGrupo(g, receitas)} espaco={g.linhas[0].espaco} mudo={mudo} />

export const Topo = ({ titulo, fechar }: { titulo: string; fechar: () => void }) =>
  <div className="dlg-topo"><h2 className="titulo k-dt">{titulo}</h2><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
export const Opcao = ({ foto, nome, sub, onClick, lado, marcado }: { foto?: React.ReactNode; nome: React.ReactNode; sub?: React.ReactNode; onClick: () => void; lado?: React.ReactNode; marcado?: boolean }) =>
  <div className={`k-op${marcado ? ' k-on' : ''}`}><button type="button" onClick={onClick} aria-pressed={marcado}>{foto ?? <span className="k-ic"><Plus /></span>}<span className="k-tx"><b>{nome}</b>{sub && <small>{sub}</small>}</span></button>{lado}</div>
export const Conta = ({ n, mudar, nome }: { n?: number; mudar: (d: number) => void; nome: string }) =>
  <span className="k-cont"><button type="button" onClick={() => mudar(-1)} aria-label={`Menos ${nome}`}>−</button>{n != null && <b>{n}</b>}<button type="button" onClick={() => mudar(1)} aria-label={`Mais ${nome}`}>+</button></span>

/** O que dizer de uma receita numa linha: tempo e o que tem ou falta em casa. */
export function resumo(r: Receita, p: Ctx) {
  const x = p.emCasa.get(r.id)
  return [r.tempo && `${r.tempo} min`, x && (x.usa.length ? `usa ${x.usa[0].nome.toLowerCase()}, que vence logo` : x.falta.length ? `falta ${x.falta.slice(0, 2).map(i => i.nome.toLowerCase()).join(' e ')}${x.falta.length > 2 ? '…' : ''}` : 'tem tudo')].filter(Boolean).join(', ') || r.colecao || ''
}
