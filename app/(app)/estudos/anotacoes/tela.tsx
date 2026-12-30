'use client'
// Estudos · Caderno de todos os cursos.
import type { Anotacoes } from '../dados'
import { TopoEstudos } from '../comum'
import { Caderno } from './lista'

export const TelaAnotacoes = (p: Anotacoes) => (
  <main className="es" data-faixa="estudos"><TopoEstudos atual="caderno" /><section className="es-1a"><Caderno {...p} /></section></main>
)
