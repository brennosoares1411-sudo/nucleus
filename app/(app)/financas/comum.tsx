// Peças pequenas de Finanças usadas no "+", nas telas e no Início.
import {
  ArrowLeftRight, Briefcase, Car, CircleDashed, CreditCard, Gift, GraduationCap, HeartPulse, House, PiggyBank, Receipt, Repeat,
  Scissors, ShoppingBag, ShoppingCart, Sparkles, Ticket, TrendingUp, Undo2, Utensils, type LucideIcon,
} from 'lucide-react'
import type { Categoria, Conta } from '@/lib/financas-banco'

export const BANCOS: Record<string, { nome: string; cor: string; sigla: string }> = {
  nubank: { nome: 'Nubank', cor: '#820ad1', sigla: 'nu' },
  bradesco: { nome: 'Bradesco', cor: '#cc092f', sigla: 'B' },
  santander: { nome: 'Santander', cor: '#ec0000', sigla: 'S' },
  vr: { nome: 'VR', cor: '#00a443', sigla: 'VR' },
  outro: { nome: 'Outro', cor: '#6b6b70', sigla: '' },
}

/** Marca simplificada do banco (cor e sigla). */
export function Logo({ conta, t = 32 }: { conta?: Pick<Conta, 'banco' | 'nome'>; t?: number }) {
  const b = BANCOS[conta?.banco ?? 'outro'] ?? BANCOS.outro
  return <span className="logo-banco" style={{ '--bc': b.cor, '--t': `${t}px` } as React.CSSProperties} title={conta?.nome}>{b.sigla || conta?.nome?.[0]?.toUpperCase()}</span>
}

const ICONES: Record<string, LucideIcon> = {
  house: House, 'shopping-cart': ShoppingCart, utensils: Utensils, car: Car, ticket: Ticket, 'heart-pulse': HeartPulse, 'shopping-bag': ShoppingBag,
  repeat: Repeat, scissors: Scissors, gift: Gift, 'graduation-cap': GraduationCap, receipt: Receipt, 'circle-dashed': CircleDashed,
  briefcase: Briefcase, 'undo-2': Undo2, sparkles: Sparkles, 'trending-up': TrendingUp, 'credit-card': CreditCard, 'arrow-left-right': ArrowLeftRight, 'piggy-bank': PiggyBank,
}

/** Categoria "de cima" (a subcategoria herda cor e ícone da mãe). */
export const raiz = (c: Categoria | undefined, todas: Categoria[]) => c?.pai_id ? todas.find(x => x.id === c.pai_id) ?? c : c
export const corCat = (c: Categoria | undefined, todas: Categoria[]) => { const r = raiz(c, todas); return r?.cor ? `var(--${r.cor})` : 'var(--c0)' }

export function IconeCat({ c, todas }: { c?: Categoria; todas: Categoria[] }) {
  const r = raiz(c, todas), I = ICONES[r?.icone ?? ''] ?? CircleDashed
  return <span className="ic-cat" style={{ '--cor': corCat(c, todas) } as React.CSSProperties}><I /></span>
}

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const fmt0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export const brl = (v: number) => fmt.format(v)
export const brl0 = (v: number) => fmt0.format(v)
/** "−R$ 87,50" / "+R$ 71,00" */
export const sinal = (v: number) => `${v > 0 ? '+' : '−'}${fmt.format(Math.abs(v))}`

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const nomeMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1]
export const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

export const ABAS = ['painel', 'transacoes', 'cartao', 'orcamento', 'fixas', 'metas', 'pessoas', 'relatorios', 'simulador', 'contas'] as const
export type Aba = (typeof ABAS)[number]
