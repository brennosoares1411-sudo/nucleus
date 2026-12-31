'use client'
// Estudos · o caderno de um curso só.
import type { Anotacoes, CursoCompleto } from '../../../dados'
import { CabecaCurso, TopoEstudos } from '../../../comum'
import { Caderno } from '../../../anotacoes/lista'

export const TelaCadernoDoCurso = ({ c, a }: { c: CursoCompleto; a: Anotacoes }) => (
  <main className="es" data-faixa="estudos"><TopoEstudos atual="cursos" /><CabecaCurso c={c} aba="caderno" caderno={a.notas.length + a.palavras.length + a.grifos.length} /><Caderno {...a} unico /></main>
)
