// Categorias de lugar: livres (nome, ícone e cor). Sem nada no banco, valem as de fábrica; tipos antigos caem na mais parecida.
import {
  Baby, Briefcase, Car, Church, Coffee, Dog, Dumbbell, GraduationCap, Heart, House, Landmark, MapPin, Music, Plane, Scissors,
  ShoppingBag, Star, Stethoscope, Trees, Utensils, Wine, type LucideIcon,
} from 'lucide-react'

export type Categoria = { id?: string; nome: string; icone: string; cor: string }

export const ICONES: Record<string, LucideIcon> = {
  utensils: Utensils, wine: Wine, coffee: Coffee, trees: Trees, landmark: Landmark, dumbbell: Dumbbell, briefcase: Briefcase, house: House,
  stethoscope: Stethoscope, 'graduation-cap': GraduationCap, church: Church, scissors: Scissors, 'shopping-bag': ShoppingBag, dog: Dog,
  baby: Baby, car: Car, plane: Plane, music: Music, heart: Heart, star: Star, 'map-pin': MapPin,
}
export const CORES_CAT = ['#ff9f1c', '#d38bff', '#34d27f', '#5b8cff', '#ff6d4d', '#8a93a6', '#2dd2bf', '#ff7eb6', '#ffb51f']

export const CASA = 'Casa'
export const DE_FABRICA: Categoria[] = [
  { nome: 'Restaurante', icone: 'utensils', cor: '#ff9f1c' },
  { nome: 'Bar', icone: 'wine', cor: '#d38bff' },
  { nome: 'Café', icone: 'coffee', cor: '#ffb51f' },
  { nome: 'Passeio', icone: 'trees', cor: '#34d27f' },
  { nome: 'Parque', icone: 'trees', cor: '#34d27f' },
  { nome: 'Cultura', icone: 'landmark', cor: '#5b8cff' },
  { nome: 'Academia', icone: 'dumbbell', cor: '#ff6d4d' },
  { nome: 'Trabalho', icone: 'briefcase', cor: '#8a93a6' },
  { nome: CASA, icone: 'house', cor: '#2dd2bf' },
]
/** Categorias que contam como rotina (não "sair"). */
export const ROTINA = new Set(['Trabalho', 'Academia', 'Médico', 'Escola', 'Faculdade'])

const hash = (s: string) => [...s].reduce((n, c) => n + c.charCodeAt(0), 0)

/** As do banco por cima das de fábrica; tipos usados que não estão em nenhuma ganham ícone de pino. */
export function juntarCategorias(doBanco: Categoria[], usados: string[]): Categoria[] {
  const m = new Map<string, Categoria>()
  for (const c of DE_FABRICA) m.set(c.nome, c)
  for (const c of doBanco) m.set(c.nome, c)
  for (const t of usados) if (t && !m.has(t)) m.set(t, { nome: t, icone: 'map-pin', cor: CORES_CAT[hash(t) % CORES_CAT.length] })
  return [...m.values()]
}

export const visualDe = (tipo: string, cats: Categoria[]): Categoria =>
  cats.find(c => c.nome === tipo) ?? { nome: tipo, icone: 'map-pin', cor: CORES_CAT[hash(tipo) % CORES_CAT.length] }
export const Icone = (nome: string): LucideIcon => ICONES[nome] ?? MapPin
