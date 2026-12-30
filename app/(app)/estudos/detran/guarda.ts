// O simulado aberto e os terminados que ainda não subiram ficam no aparelho: se a rede cair, nada se perde.
import type { Modo, Modulo, Pacote } from '@/lib/detran'

export type Aberta = { id: string; modo: Modo; tema: Modulo | null; gabarito: 'fim' | 'hora'; questoes: string[]; semente: number; iniciado_em: string; marcadas: Record<number, number>; duvidas: number[]; pos: number; gasto: number }

const ler = <T,>(chave: string, vazio: T): T => { try { return JSON.parse(localStorage.getItem(chave) ?? 'null') ?? vazio } catch { return vazio } }
const gravar = (chave: string, v: unknown) => { try { if (v == null) localStorage.removeItem(chave); else localStorage.setItem(chave, JSON.stringify(v)) } catch { /* sem espaço: segue só na memória */ } }

export const lerAberta = (u: string) => ler<Aberta | null>(`detran:aberta:${u}`, null)
export const gravarAberta = (u: string, a: Aberta | null) => gravar(`detran:aberta:${u}`, a)
export const lerPendentes = (u: string) => ler<Pacote[]>(`detran:pendentes:${u}`, [])
export const gravarPendentes = (u: string, p: Pacote[]) => gravar(`detran:pendentes:${u}`, p.length ? p : null)
/** A última chance de passar calculada, para o Início do Estudos mostrar sem baixar o banco de questões. */
export const lerChance = () => ler<number | null>('detran:chance', null)
export const gravarChance = (pct: number | null) => gravar('detran:chance', pct)
