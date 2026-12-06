import {
  Book, BookOpen, CalendarDays, ChefHat, CircleCheck, Clapperboard, Dumbbell, FileText, Gift, House,
  MapPin, Music, Shirt, StickyNote, Users, Wallet, Wrench, type LucideIcon,
} from 'lucide-react'

export type Modulo = { nome: string; href: string; icone: LucideIcon; pronto?: boolean }
export type Area = { id: 'hoje' | 'casa' | 'dinheiro' | 'eu' | 'cultura' | 'mundo'; nome: string; modulos: Modulo[] }

// Cada módulo liga "pronto" na fase em que for construído.
export const AREAS: Area[] = [
  { id: 'hoje', nome: 'Hoje', modulos: [
    { nome: 'Início', href: '/', icone: House, pronto: true },
    { nome: 'Agenda', href: '/agenda', icone: CalendarDays, pronto: true },
    { nome: 'Tarefas', href: '/tarefas', icone: CircleCheck, pronto: true },
  ] },
  { id: 'casa', nome: 'Casa', modulos: [
    { nome: 'Pendências', href: '/casa', icone: Wrench, pronto: true },
    { nome: 'Cardápio e receitas', href: '/receitas', icone: ChefHat, pronto: true },
    { nome: 'Guarda-roupa', href: '/guarda-roupa', icone: Shirt, pronto: true },
    { nome: 'Documentos', href: '/documentos', icone: FileText, pronto: true },
  ] },
  { id: 'dinheiro', nome: 'Dinheiro', modulos: [
    { nome: 'Finanças', href: '/financas', icone: Wallet, pronto: true },
    { nome: 'Wishlist', href: '/wishlist', icone: Gift, pronto: true },
  ] },
  { id: 'eu', nome: 'Eu', modulos: [
    { nome: 'Diário', href: '/diario', icone: BookOpen, pronto: true },
    { nome: 'Anotações', href: '/anotacoes', icone: StickyNote, pronto: true },
    { nome: 'Treino', href: '/treino', icone: Dumbbell, pronto: true },
  ] },
  { id: 'cultura', nome: 'Cultura', modulos: [
    { nome: 'Filmes e séries', href: '/filmes', icone: Clapperboard, pronto: true },
    { nome: 'Música', href: '/musica', icone: Music, pronto: true },
    { nome: 'Livros', href: '/livros', icone: Book, pronto: true },
  ] },
  { id: 'mundo', nome: 'Mundo', modulos: [
    { nome: 'Pessoas', href: '/pessoas', icone: Users, pronto: true },
    { nome: 'Lugares', href: '/lugares', icone: MapPin, pronto: true },
  ] },
]
