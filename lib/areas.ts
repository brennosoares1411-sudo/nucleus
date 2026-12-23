import {
  Book, BriefcaseBusiness, BookOpen, CalendarDays, ChefHat, Clapperboard, Dumbbell, Gamepad2, Gift, GraduationCap,
  Home, MapPin, Music, Newspaper, Piano, ShoppingCart, Shirt, MicVocal, Ticket, Users, Wallet, type LucideIcon,
} from 'lucide-react'

export type Modulo = { nome: string; href: string; icone: LucideIcon; pronto?: boolean }
export type Area = { id: 'hoje' | 'casa' | 'dinheiro' | 'eu' | 'cultura' | 'mundo' | 'estudos' | 'estudio'; nome: string; modulos: Modulo[] }

// Cada módulo liga "pronto" na fase em que for construído.
export const AREAS: Area[] = [
  { id: 'hoje', nome: 'Hoje', modulos: [
    { nome: 'Agenda', href: '/', icone: CalendarDays, pronto: true },
  ] },
  { id: 'casa', nome: 'Casa', modulos: [
    { nome: 'Casa', href: '/casa', icone: Home, pronto: true },
    { nome: 'Compras', href: '/compras', icone: ShoppingCart, pronto: true },
    { nome: 'Receitas', href: '/receitas', icone: ChefHat, pronto: true },
    { nome: 'Guarda-roupa', href: '/guarda-roupa', icone: Shirt, pronto: true },
  ] },
  { id: 'dinheiro', nome: 'Dinheiro', modulos: [
    { nome: 'Finanças', href: '/financas', icone: Wallet, pronto: true },
    { nome: 'Wishlist', href: '/wishlist', icone: Gift, pronto: true },
  ] },
  { id: 'eu', nome: 'Eu', modulos: [
    { nome: 'Diário', href: '/diario', icone: BookOpen, pronto: true },
    { nome: 'Treino', href: '/treino', icone: Dumbbell, pronto: true },
    { nome: 'Currículo', href: '/curriculo', icone: BriefcaseBusiness, pronto: true },
  ] },
  { id: 'cultura', nome: 'Cultura', modulos: [
    { nome: 'Filmes e séries', href: '/filmes', icone: Clapperboard, pronto: true },
    { nome: 'Música', href: '/musica', icone: Music, pronto: true },
    { nome: 'Bilheteria', href: '/bilheteria', icone: Ticket, pronto: true },
    { nome: 'Livros', href: '/livros', icone: Book, pronto: true },
    { nome: 'Jogos', href: '/jogos', icone: Gamepad2, pronto: true },
  ] },
  { id: 'mundo', nome: 'Mundo', modulos: [
    { nome: 'Pessoas', href: '/pessoas', icone: Users, pronto: true },
    { nome: 'Lugares', href: '/lugares', icone: MapPin, pronto: true },
    { nome: 'Banca', href: '/banca', icone: Newspaper, pronto: true },
  ] },
  { id: 'estudos', nome: 'Estudos', modulos: [
    { nome: 'Estudos', href: '/estudos', icone: GraduationCap, pronto: true },
  ] },
  { id: 'estudio', nome: 'Estúdio', modulos: [
    { nome: 'Estúdio', href: '/estudio', icone: MicVocal, pronto: true },
    { nome: 'Teclado', href: '/teclado', icone: Piano, pronto: true },
  ] },
]
