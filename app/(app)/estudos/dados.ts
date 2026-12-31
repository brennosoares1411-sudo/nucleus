// Estudos: leitura do banco para as páginas (cursos com progresso, um curso inteiro, uma aula).
import { cache } from 'react'
import { supabaseServidor } from '@/lib/supabase/server'
import { lerTudo } from '@/lib/mundo-banco'
import { caminhoDeCapa, capaDoCurso, capaDoVideo } from '@/lib/estudos-capa'
import type { Grifo } from '@/lib/estudos-grifos'
import { minutosDe } from '@/lib/estudos-hoje'
import { hojeSP } from '@/lib/linguagem'
import { lerCodigo, type Padrao, type Ponte } from '@/lib/estudos-ponte'
import { duracaoAula, emOrdem, progresso, proximaAula, type Aula, type Fase, type Fonte, type Modulo, type TipoCurso, type TipoFonte } from '@/lib/estudos'

export type Curso = { id: string; titulo: string; descricao: string | null; tipo: TipoCurso; idioma: string | null; matiz: number; origem: string | null; aberto_em: string | null; criado_em: string; capa: string; capaPropria?: boolean }
export type Proxima = { id: string; titulo: string; dur: number }
export type CursoResumo = Curso & { feitas: number; total: number; pct: number; proxima: Proxima | null; vez: string }
export type Continuar = { aula: { id: string; titulo: string; posicao: number }; curso: { id: string; titulo: string }; modulo: string | null; dur: number; fonte: TipoFonte | null; capa: string }

type AulaLeve = { id: string; curso_id: string; modulo_id: string | null; ordem: number; titulo: string; concluida_em: string | null; posicao: number }
type FonteLeve = { tipo: string; ref: string | null; duracao: number | null; professor: string | null }

const FALTA = /estudos_|does not exist|schema cache/
const videoDe = (f: { tipo: string; ref: string | null }[]) => f.find(x => x.tipo === 'youtube' && x.ref)?.ref ?? null

/** preferencias.estudos: o código da ponte e as capas escolhidas. Uma leitura por pedido. */
const lerPreferencias = cache(async () => {
  const r = await (await supabaseServidor()).from('preferencias').select('estudos').maybeSingle()
  return { pronto: !r.error, estudos: (r.data?.estudos ?? {}) as { ponte?: string; capas?: Record<string, unknown> } }
})
const lerCapas = async () => (await lerPreferencias()).estudos.capas ?? {}

/** Os cursos com progresso e a próxima aula de cada um, e a aula para continuar. */
export async function lerInicio() {
  const supabase = await supabaseServidor()
  const [c, capas] = await Promise.all([supabase.from('estudos_cursos').select('*').order('criado_em'), lerCapas()])
  if (c.error) return { pronto: !FALTA.test(c.error.message), erro: c.error.message, cursos: [] as CursoResumo[], continuar: null }
  const cursos = (c.data ?? []) as Omit<Curso, 'capa'>[]
  const [comFontes, modulos, fases] = await Promise.all([
    lerTudo<AulaLeve & { estudos_fontes: FonteLeve[] }>((de, ate) => supabase.from('estudos_aulas').select('id, curso_id, modulo_id, ordem, titulo, concluida_em, posicao, estudos_fontes(tipo, ref, duracao, professor)').order('id').range(de, ate)),
    lerTudo<Pick<Modulo, 'id' | 'ordem' | 'fase_id' | 'titulo'> & { curso_id: string }>((de, ate) => supabase.from('estudos_modulos').select('id, curso_id, ordem, fase_id, titulo').order('id').range(de, ate)),
    lerTudo<{ id: string; curso_id: string; ordem: number }>((de, ate) => supabase.from('estudos_fases').select('id, curso_id, ordem').order('id').range(de, ate)),
  ])
  const dur = new Map<string, number>(), video = new Map<string, string>()
  const aulas: AulaLeve[] = comFontes.map(({ estudos_fontes: f, ...a }) => { dur.set(a.id, duracaoAula({ fontes: f })); const v = videoDe(f); if (v) video.set(a.id, v); return a })
  const porCurso = new Map<string, AulaLeve[]>()
  for (const a of aulas) { const l = porCurso.get(a.curso_id); if (l) l.push(a); else porCurso.set(a.curso_id, [a]) }
  const emOrdemDe = new Map(cursos.map(k => [k.id, emOrdem(porCurso.get(k.id) ?? [], modulos.filter(m => m.curso_id === k.id), fases.filter(f => f.curso_id === k.id))]))
  const proxDe = new Map(cursos.map(k => [k.id, proximaAula(emOrdemDe.get(k.id)!)]))

  const resumos: CursoResumo[] = cursos.map(k => {
    const as = porCurso.get(k.id) ?? [], p = proxDe.get(k.id)
    const ultima = as.reduce((m, a) => a.concluida_em && a.concluida_em > m ? a.concluida_em : m, '')
    const v = emOrdemDe.get(k.id)!.find(a => video.has(a.id))
    return { ...k, capa: capaDoCurso(k, capas, v ? video.get(v.id)! : null), ...progresso(as), vez: [k.aberto_em ?? '', ultima].sort().at(-1)!, proxima: p ? { id: p.id, titulo: p.titulo, dur: dur.get(p.id) ?? 0 } : null }
  }).sort((a, b) => b.vez.localeCompare(a.vez))

  // Continuar: o último curso aberto (ou o último com aula concluída) que ainda tem aula pela frente.
  const atual = resumos.find(k => k.vez && k.proxima)
  let continuar: Continuar | null = null
  if (atual) {
    const prox = proxDe.get(atual.id)!
    const f = (await supabase.from('estudos_fontes').select('tipo').eq('aula_id', prox.id).order('ordem').limit(1)).data ?? [], v = video.get(prox.id)
    continuar = { aula: { id: prox.id, titulo: prox.titulo, posicao: prox.posicao }, curso: { id: atual.id, titulo: atual.titulo },
      modulo: modulos.find(m => m.id === prox.modulo_id)?.titulo ?? null, dur: dur.get(prox.id) ?? 0, fonte: (f[0]?.tipo as TipoFonte | undefined) ?? null, capa: v ? capaDoVideo(v) : atual.capa }
  }
  return { pronto: true, erro: null, cursos: resumos, continuar }
}

/** O bloco de estudo planejado para hoje, se houver (o primeiro que ainda não passou, ou o último do dia). */
export async function lerHoje() {
  const supabase = await supabaseServidor()
  const { data: hoje, minuto } = hojeSP()
  const r = await supabase.from('estudos_blocos').select('hora, estudos_cursos(id, titulo)').eq('data', hoje).order('hora', { nullsFirst: false })
  const bs = ((r.data ?? []) as unknown as { hora: string | null; estudos_cursos: { id: string; titulo: string } | null }[]).filter(b => b.estudos_cursos)
  const b = bs.find(x => (minutosDe(x.hora) ?? minuto) >= minuto) ?? bs.at(-1)
  return b ? { id: b.estudos_cursos!.id, titulo: b.estudos_cursos!.titulo, hora: b.hora?.slice(0, 5) ?? null } : null
}
export type Hoje = Awaited<ReturnType<typeof lerHoje>>

export type SimuladoDoCurso = { id: string; titulo: string; questoes: number; ultimo: { certas: number; total: number } | null; aberto: string | null }
/** Os treinos do Início: a última prova do Detran, as palavras de idioma e os cursos com questões. Sem as migrações, vêm vazios. */
export async function lerTreinos() {
  const supabase = await supabaseServidor()
  const [d, idiomas, questoes, sims, cursos] = await Promise.all([
    supabase.from('detran_sessoes').select('certas, total').eq('modo', 'prova').order('terminado_em', { ascending: false }).limit(1).maybeSingle(),
    lerIdiomas(),
    lerTudo<{ curso_id: string }>((de, ate) => supabase.from('estudos_questoes').select('curso_id').eq('rascunho', false).order('id').range(de, ate)).catch(() => []),
    supabase.from('estudos_simulados').select('id, curso_id, certas, total, terminado_em').order('iniciado_em', { ascending: false }).limit(200),
    supabase.from('estudos_cursos').select('id, titulo'),
  ])
  const n = new Map<string, number>()
  for (const q of questoes) n.set(q.curso_id, (n.get(q.curso_id) ?? 0) + 1)
  const simulados: SimuladoDoCurso[] = (cursos.data ?? []).filter(c => n.has(c.id)).map(c => {
    const meus = (sims.data ?? []).filter(s => s.curso_id === c.id), u = meus.find(s => s.terminado_em)
    return { id: c.id, titulo: c.titulo, questoes: n.get(c.id)!, ultimo: u ? { certas: u.certas, total: u.total } : null, aberto: meus.find(s => !s.terminado_em)?.id ?? null }
  })
  const idiomaDe = new Map(idiomas.cursos.map(c => [c.id, c.idioma]))
  return { prova: d.data as { certas: number; total: number } | null, palavras: idiomas.palavras.map(p => ({ palavra: p.palavra, idioma: idiomaDe.get(p.curso_id) ?? '' })), simulados }
}
export type Treinos = Awaited<ReturnType<typeof lerTreinos>>

/** Aula na lista do curso: sem as fontes, só a duração (calculada no servidor) e se tem vídeo. A aula aberta vem inteira (lerAula). */
export type AulaLista = Pick<Aula, 'id' | 'modulo_id' | 'ordem' | 'titulo' | 'requisitos' | 'concluida_em'> & { dur: number; midia: 'video' | 'leitura' | 'nada' }
export type CursoCompleto = { curso: Curso; fases: Fase[]; modulos: Modulo[]; aulas: AulaLista[] }
type AulaComFontes = Omit<AulaLista, 'dur' | 'midia'> & { estudos_fontes: FonteLeve[] }

/** Um curso inteiro, com as aulas em ordem de estudo. As fontes vêm embutidas na mesma consulta (1 pedido a cada 1000 aulas). */
export async function lerCurso(id: string): Promise<CursoCompleto | null> {
  const supabase = await supabaseServidor()
  const [c, fases, modulos, aulas, capas] = await Promise.all([
    supabase.from('estudos_cursos').select('*').eq('id', id).maybeSingle(),
    supabase.from('estudos_fases').select('id, ordem, titulo, porque').eq('curso_id', id).order('ordem'),
    supabase.from('estudos_modulos').select('id, fase_id, ordem, titulo').eq('curso_id', id).order('ordem'),
    lerTudo<AulaComFontes>((de, ate) => supabase.from('estudos_aulas').select('id, modulo_id, ordem, titulo, requisitos, concluida_em, estudos_fontes(tipo, ref, duracao, professor)').eq('curso_id', id).order('ordem').order('id').range(de, ate)).catch(() => null),
    lerCapas(),
  ])
  if (c.error || !c.data || !aulas) return null
  const fs = (fases.data ?? []) as Fase[], ms = (modulos.data ?? []) as Modulo[]
  const lista: AulaLista[] = aulas.map(({ estudos_fontes: f, ...a }) => ({
    ...a, dur: duracaoAula({ fontes: f }), midia: f.some(x => x.tipo === 'youtube' || x.tipo === 'telegram' || x.tipo === 'audio') ? 'video' : f.length ? 'leitura' : 'nada',
  }))
  const ordenadas = emOrdem(lista, ms, fs), videos = new Map(aulas.map(a => [a.id, videoDe(a.estudos_fontes)]))
  const video = ordenadas.map(a => videos.get(a.id)).find(Boolean) ?? null
  return { curso: { ...c.data, capa: capaDoCurso(c.data as Curso, capas, video), capaPropria: Boolean(caminhoDeCapa(capas[id])) } as Curso, fases: fs, modulos: ms, aulas: ordenadas }
}

export type Apostila = { id: string; aula_id: string; titulo: string; paginas: string | null; grifos: number }
/** A lateral do curso: as apostilas, as últimas notas e quanto há no caderno. Sem as migrações, vem vazia. */
export async function lerLadoDoCurso(id: string) {
  const supabase = await supabaseServidor()
  const conta = async (t: string) => (await supabase.from(t).select('id', { count: 'exact', head: true }).eq('curso_id', id)).count ?? 0
  const [aulas, notas, grifos, nNotas, nPalavras] = await Promise.all([
    lerTudo<{ id: string; titulo: string; estudos_fontes: { id: string; tipo: string; titulo: string | null; professor: string | null; paginas: string | null }[] }>((de, ate) =>
      supabase.from('estudos_aulas').select('id, titulo, estudos_fontes!inner(id, tipo, titulo, professor, paginas)').eq('curso_id', id).eq('estudos_fontes.tipo', 'pdf').order('ordem').order('id').range(de, ate)).catch(() => []),
    supabase.from('estudos_notas').select('id, aula_id, segundo, texto').eq('curso_id', id).eq('da_ia', false).order('criado_em', { ascending: false }).limit(3),
    lerTudo<{ fonte_id: string }>((de, ate) => supabase.from('estudos_grifos').select('fonte_id').eq('curso_id', id).order('id').range(de, ate)).catch(() => []),
    conta('estudos_notas'), conta('estudos_palavras'),
  ])
  const n = new Map<string, number>()
  for (const g of grifos) n.set(g.fonte_id, (n.get(g.fonte_id) ?? 0) + 1)
  const apostilas: Apostila[] = aulas.flatMap(a => a.estudos_fontes.map(f => ({ id: f.id, aula_id: a.id, titulo: f.titulo || f.professor || a.titulo, paginas: f.paginas, grifos: n.get(f.id) ?? 0 })))
  return { apostilas, notas: (notas.data ?? []) as { id: string; aula_id: string; segundo: number | null; texto: string }[], palavras: nPalavras, caderno: nNotas + nPalavras + grifos.length }
}
export type LadoDoCurso = Awaited<ReturnType<typeof lerLadoDoCurso>>

/** Fonte da aula aberta; o PDF enviado vem com um link temporário (1 hora) para o leitor. */
export type FonteAberta = Fonte & { pdf?: string | null }
export type AulaInteira = Omit<Aula, 'fontes'> & { texto: string | null; fontes: FonteAberta[] }
const COLS_FONTE = 'id, ordem, tipo, professor, titulo, url, ref, duracao, paginas'
/** A aula aberta: com o texto e todas as fontes. Sem a migração 0034, as fontes vêm sem PDF enviado. */
export async function lerAula(id: string): Promise<AulaInteira | null> {
  const supabase = await supabaseServidor()
  const fontes = async () => {
    const r = await supabase.from('estudos_fontes').select(`${COLS_FONTE}, arquivo, ultima_pagina`).eq('aula_id', id).order('ordem')
    if (!r.error) return (r.data ?? []) as FonteAberta[]
    return ((await supabase.from('estudos_fontes').select(COLS_FONTE).eq('aula_id', id).order('ordem')).data ?? []) as FonteAberta[]
  }
  const [a, f] = await Promise.all([
    supabase.from('estudos_aulas').select('id, curso_id, modulo_id, ordem, titulo, texto, requisitos, concluida_em, posicao, fonte_id').eq('id', id).maybeSingle(),
    fontes(),
  ])
  if (!a.data) return null
  const comArquivo = f.filter(x => x.arquivo)
  if (comArquivo.length) {
    const { data } = await supabase.storage.from('estudos').createSignedUrls(comArquivo.map(x => x.arquivo!), 3600)
    const link = new Map((data ?? []).map(d => [d.path, d.signedUrl]))
    for (const x of comArquivo) x.pdf = link.get(x.arquivo!) ?? null
  }
  return { ...(a.data as Omit<AulaInteira, 'fontes'>), fontes: f }
}

export type GrifosDaAula = { pdfPronto: boolean; grifos: Grifo[] }
/** Grifos dos PDFs desta aula. Sem a migração 0034, volta vazio com pdfPronto = false. */
export async function lerGrifos(aulaId: string): Promise<GrifosDaAula> {
  const supabase = await supabaseServidor()
  const r = await supabase.from('estudos_grifos').select('id, aula_id, fonte_id, pagina, cor, rects, texto, comentario, criado_em').eq('aula_id', aulaId).order('pagina').order('criado_em')
  return r.error ? { pdfPronto: false, grifos: [] } : { pdfPronto: true, grifos: (r.data ?? []) as Grifo[] }
}

export type Nota = { id: string; aula_id: string; fonte_id: string | null; segundo: number | null; texto: string; da_ia: boolean; criado_em: string }
export type Palavra = { id: string; aula_id: string | null; fonte_id: string | null; segundo: number | null; palavra: string; significado: string | null; frase: string | null; criado_em: string }
export type NotasDaAula = { pronto: boolean; notas: Nota[]; palavras: Palavra[] }

/** Notas e palavras de uma aula. Sem a migração 0032, volta vazio com pronto = false. */
export async function lerNotasDaAula(aulaId: string): Promise<NotasDaAula> {
  const supabase = await supabaseServidor()
  const [n, p] = await Promise.all([
    supabase.from('estudos_notas').select('id, aula_id, fonte_id, segundo, texto, da_ia, criado_em').eq('aula_id', aulaId).order('criado_em'),
    supabase.from('estudos_palavras').select('id, aula_id, fonte_id, segundo, palavra, significado, frase, criado_em').eq('aula_id', aulaId).order('criado_em'),
  ])
  if (n.error || p.error) return { pronto: false, notas: [], palavras: [] }
  return { pronto: true, notas: (n.data ?? []) as Nota[], palavras: (p.data ?? []) as Palavra[] }
}

export type Anotacoes = { pronto: boolean; cursos: { id: string; titulo: string; idioma: string | null }[]; aulas: { id: string; curso_id: string; titulo: string; ordem: number }[]; notas: (Nota & { curso_id: string })[]; palavras: (Palavra & { curso_id: string })[]; grifos: (Grifo & { curso_id: string })[] }

/** O caderno: notas, palavras e grifos de todos os cursos, ou de um só. Grifos só com a migração 0034. */
export async function lerAnotacoes(cursoId?: string): Promise<Anotacoes> {
  const supabase = await supabaseServidor()
  const filtro = cursoId ? { curso_id: cursoId } : {}
  const [n, p, g] = await Promise.all([
    lerTudo<Nota & { curso_id: string }>((de, ate) => supabase.from('estudos_notas').select('id, curso_id, aula_id, fonte_id, segundo, texto, da_ia, criado_em').match(filtro).order('criado_em', { ascending: false }).range(de, ate)).catch(() => null),
    lerTudo<Palavra & { curso_id: string }>((de, ate) => supabase.from('estudos_palavras').select('id, curso_id, aula_id, fonte_id, segundo, palavra, significado, frase, criado_em').match(filtro).order('criado_em', { ascending: false }).range(de, ate)).catch(() => null),
    lerTudo<Grifo & { curso_id: string }>((de, ate) => supabase.from('estudos_grifos').select('id, curso_id, aula_id, fonte_id, pagina, cor, rects, texto, comentario, criado_em').match(filtro).order('criado_em', { ascending: false }).range(de, ate)).catch(() => []),
  ])
  if (!n || !p) return { pronto: false, cursos: [], aulas: [], notas: [], palavras: [], grifos: [] }
  const ids = [...new Set([...n.map(x => x.aula_id), ...p.map(x => x.aula_id), ...g.map(x => x.aula_id)].filter(Boolean) as string[])]
  const aulas: Anotacoes['aulas'] = []
  for (let i = 0; i < ids.length; i += 300) aulas.push(...((await supabase.from('estudos_aulas').select('id, curso_id, titulo, ordem').in('id', ids.slice(i, i + 300))).data ?? []) as Anotacoes['aulas'])
  const cursos = ((await supabase.from('estudos_cursos').select('id, titulo, idioma').order('titulo')).data ?? []) as Anotacoes['cursos']
  return { pronto: true, cursos, aulas, notas: n, palavras: p, grifos: g }
}

/** A ponte do PC (endereço e chave), das preferências. pronto = false sem a migração 0035. */
export async function lerPonte(): Promise<{ pronto: boolean; ponte: Ponte | null }> {
  const { pronto, estudos } = await lerPreferencias()
  return { pronto, ponte: pronto ? lerCodigo(estudos.ponte) : null }
}

export type Canal = { id: string; canal: string; titulo: string; padrao: Padrao; curso_id: string | null; indexado_em: string }
export async function lerCanais(): Promise<Canal[]> {
  const supabase = await supabaseServidor()
  const r = await supabase.from('estudos_canais').select('id, canal, titulo, padrao, curso_id, indexado_em').order('indexado_em', { ascending: false })
  return (r.data ?? []) as Canal[]
}

export type Simulado = { id: string; titulo: string; questoes: string[]; tempo_min: number | null; iniciado_em: string; terminado_em: string | null; segundos: number | null; certas: number; total: number }
export type RespostaSalva = { simulado_id: string; questao_id: string; resposta: string; certa: boolean | null }
/** Simulados de um curso: o banco de questões, os simulados e as respostas (para o mapa de erros). Sem a migração 0037, pronto = false. */
export async function lerSimulados(cursoId: string) {
  const supabase = await supabaseServidor()
  const [c, q, s, r] = await Promise.all([
    supabase.from('estudos_cursos').select('id, titulo').eq('id', cursoId).maybeSingle(),
    lerTudo<import('@/lib/estudos-simulado').Questao>((de, ate) => supabase.from('estudos_questoes').select('id, curso_id, aula_id, tema, tipo, enunciado, opcoes, resposta, tolerancia, explicacao, origem, rascunho').eq('curso_id', cursoId).order('criado_em').order('id').range(de, ate)).catch(() => null),
    supabase.from('estudos_simulados').select('id, titulo, questoes, tempo_min, iniciado_em, terminado_em, segundos, certas, total').eq('curso_id', cursoId).order('iniciado_em', { ascending: false }).limit(100),
    lerTudo<RespostaSalva>((de, ate) => supabase.from('estudos_respostas').select('simulado_id, questao_id, resposta, certa, estudos_simulados!inner(curso_id)').eq('estudos_simulados.curso_id', cursoId).order('id').range(de, ate)).catch(() => null),
  ])
  if (!c.data) return null
  const pronto = Boolean(q && !s.error && r)
  return {
    curso: c.data as { id: string; titulo: string }, pronto,
    questoes: q ?? [], simulados: (s.data ?? []) as Simulado[],
    respostas: (r ?? []).map(({ simulado_id, questao_id, resposta, certa }) => ({ simulado_id, questao_id, resposta, certa })),
  }
}

/** Progresso: aulas concluídas com a duração (horas por semana e cursos concluídos) e os certificados. */
export async function lerLinhaDoTempo() {
  const supabase = await supabaseServidor()
  const { data: claims } = await supabase.auth.getClaims()
  const uid = claims?.claims?.sub as string | undefined
  const [cursos, todas, capas, certs] = await Promise.all([
    supabase.from('estudos_cursos').select('id, titulo, idioma').order('titulo'),
    lerTudo<{ id: string; curso_id: string; concluida_em: string | null; estudos_fontes: FonteLeve[] }>((de, ate) => supabase.from('estudos_aulas').select('id, curso_id, concluida_em, estudos_fontes(tipo, ref, duracao, professor)').order('id').range(de, ate)).catch(() => []),
    lerCapas(),
    uid ? supabase.storage.from('estudos').list(`${uid}/certificados`, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } }) : Promise.resolve({ data: [] as { name: string }[] }),
  ])
  const nomes = (certs.data ?? []).filter(f => f.name.toLowerCase().endsWith('.pdf')).map(f => `${uid}/certificados/${f.name}`)
  const links = nomes.length ? (await supabase.storage.from('estudos').createSignedUrls(nomes, 3600)).data ?? [] : []
  return {
    cursos: ((cursos.data ?? []) as { id: string; titulo: string; idioma: string | null }[]).map(c => ({ id: c.id, titulo: c.titulo, capa: capaDoCurso(c, capas, todas.filter(a => a.curso_id === c.id).map(a => videoDe(a.estudos_fontes)).find(Boolean) ?? null) })),
    aulas: todas.map(a => ({ curso_id: a.curso_id, concluida_em: a.concluida_em, segundos: duracaoAula({ fontes: a.estudos_fontes }) })),
    certificados: nomes.map((caminho, i) => ({ caminho, url: links[i]?.signedUrl ?? null })),
  }
}

/** Idiomas (E8): as palavras dos cursos de idioma, com a aula (para ouvir o trecho do vídeo). */
export async function lerIdiomas() {
  const supabase = await supabaseServidor()
  const c = await supabase.from('estudos_cursos').select('id, titulo, idioma').not('idioma', 'is', null).order('titulo')
  const cursos = (c.data ?? []) as { id: string; titulo: string; idioma: string }[]
  if (!cursos.length) return { cursos, palavras: [] as (Palavra & { curso_id: string })[] }
  const palavras = await lerTudo<Palavra & { curso_id: string }>((de, ate) => supabase.from('estudos_palavras').select('id, curso_id, aula_id, fonte_id, segundo, palavra, significado, frase, criado_em').in('curso_id', cursos.map(x => x.id)).order('criado_em', { ascending: false }).range(de, ate)).catch(() => [])
  return { cursos, palavras }
}
