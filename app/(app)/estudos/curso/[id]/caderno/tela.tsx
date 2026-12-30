'use client'
// Estudos · o caderno de um curso só.
import type { Anotacoes, CursoCompleto } from '../../../dados'
import { CabecaCurso, estiloH, TopoEstudos } from '../../../comum'
import { Caderno } from '../../../anotacoes/lista'

export const TelaCadernoDoCurso = ({ c, a }: { c: CursoCompleto; a: Anotacoes }) => (
  <main className="es" data-faixa="estudos" style={estiloH(c.curso.matiz)}><TopoEstudos atual="cursos" /><CabecaCurso c={c} aba="caderno" /><section className="es-parte"><Caderno {...a} unico /></section></main>
)
