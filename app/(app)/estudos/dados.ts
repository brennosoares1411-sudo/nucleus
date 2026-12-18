// Estudos: leitura do banco para as páginas (cursos com progresso, um curso inteiro, uma aula).
import { supabaseServidor } from '@/lib/supabase/server'
import { lerTudo } from '@/lib/mundo-banco'
import type { Grifo } from '@/lib/estudos-grifos'
import { lerCodigo, type Padrao, type Ponte } from '@/lib/estudos-ponte'
import { duracaoAula, emOrdem, progresso, proximaAula, segundosEstudados, sequencia, type Aula, type Fase, type Fonte, type Modulo, type TipoCurso } from '@/lib/estudos'

export type Curso = { id: string; titulo: string; descricao: string | null; tipo: TipoCurso; idioma: string | null; matiz: number; origem: string | null; aberto_em: string | null; criado_em: string }
export type CursoResumo = Curso & { feitas: number; total: number; pct: number; segundos: number; feitosSeg: number; fases: number }
export type Continuar = { aula: { id: string; titulo: string; posicao: number; ordem: number }; curso: { id: string; titulo: string; matiz: number }; modulo: string | null; dur: number; n: number; de: number }

type AulaLeve = { id: string; curso_id: string; modulo_id: string | null; ordem: number; titulo: string; concluida_em: string | null; posicao: number }
type FonteLeve = { duracao: number | null; professor: string | null }

const FALTA = /estudos_|does not exist|schema cache/

/** Meu aprendizado: cursos com progresso, horas, sequência e a aula para continuar. */
export async function lerInicio(hoje: string) {
  const supabase = await supabaseServidor()
  const c = await supabase.from('estudos_cursos').select('*').order('criado_em')
  if (c.error) return { pronto: !FALTA.test(c.error.message), erro: c.error.message, cursos: [] as CursoResumo[], continuar: null, sequencia: 0, segundos: 0, aulasFeitas: 0 }
  const cursos = (c.data ?? []) as Curso[]
  const [comFontes, modulos, fases] = await Promise.all([
    lerTudo<AulaLeve & { estudos_fontes: FonteLeve[] }>((de, ate) => supabase.from('estudos_aulas').select('id, curso_id, modulo_id, ordem, titulo, concluida_em, posicao, estudos_fontes(duracao, professor)').order('id').range(de, ate)),
    lerTudo<Pick<Modulo, 'id' | 'ordem' | 'fase_id' | 'titulo'> & { curso_id: string }>((de, ate) => supabase.from('estudos_modulos').select('id, curso_id, ordem, fase_id, titulo').order('id').range(de, ate)),
    lerTudo<{ id: string; curso_id: string; ordem: number }>((de, ate) => supabase.from('estudos_fases').select('id, curso_id, ordem').order('id').range(de, ate)),
  ])
  const dur = new Map<string, number>()
  const aulas: AulaLeve[] = comFontes.map(({ estudos_fontes: f, ...a }) => { dur.set(a.id, duracaoAula({ fontes: f })); return a })
  const comDur = aulas.map(a => ({ ...a, fontes: [{ duracao: dur.get(a.id) ?? 0 }] }))
  const porCurso = new Map<string, typeof comDur>()
  for (const a of comDur) porCurso.set(a.curso_id, [...(porCurso.get(a.curso_id) ?? []), a])

  const resumos: CursoResumo[] = cursos.map(k => {
    const as = porCurso.get(k.id) ?? []
    return { ...k, ...progresso(as), segundos: as.reduce((t, a) => t + duracaoAula(a), 0), feitosSeg: segundosEstudados(as), fases: fases.filter(f => f.curso_id === k.id).length }
  })

  // Continuar: o último curso aberto (ou o último com aula concluída), na próxima aula dele.
  const ultimaFeita = (id: string) => (porCurso.get(id) ?? []).reduce((m, a) => a.concluida_em && a.concluida_em > m ? a.concluida_em : m, '')
  const vez = (k: Curso) => [k.aberto_em ?? '', ultimaFeita(k.id)].sort().at(-1)!
  const atual = cursos.filter(k => vez(k)).sort((a, b) => vez(b).localeCompare(vez(a)))[0]
  let continuar: Continuar | null = null
  if (atual) {
    const ord = emOrdem(porCurso.get(atual.id) ?? [], modulos.filter(m => m.curso_id === atual.id), fases.filter(f => f.curso_id === atual.id))
    const prox = proximaAula(ord)
    if (prox) continuar = { aula: { id: prox.id, titulo: prox.titulo, posicao: prox.posicao, ordem: prox.ordem }, curso: { id: atual.id, titulo: atual.titulo, matiz: atual.matiz },
      modulo: modulos.find(m => m.id === prox.modulo_id)?.titulo ?? null, dur: dur.get(prox.id) ?? 0, n: ord.indexOf(prox) + 1, de: ord.length }
  }
  const feitas = aulas.filter(a => a.concluida_em)
  return { pronto: true, erro: null, cursos: resumos, continuar, sequencia: sequencia(feitas.map(a => a.concluida_em!), hoje), segundos: segundosEstudados(comDur), aulasFeitas: feitas.length }
}

/** Aula na lista do curso: sem as fontes, só a duração (calculada no servidor) e se tem vídeo. A aula aberta vem inteira (lerAula). */
export type AulaLista = Pick<Aula, 'id' | 'modulo_id' | 'ordem' | 'titulo' | 'requisitos' | 'concluida_em'> & { dur: number; midia: 'video' | 'leitura' | 'nada' }
export type CursoCompleto = { curso: Curso; fases: Fase[]; modulos: Modulo[]; aulas: AulaLista[] }
type AulaComFontes = Omit<AulaLista, 'dur' | 'midia'> & { estudos_fontes: { tipo: string; duracao: number | null; professor: string | null }[] }

/** Um curso inteiro, com as aulas em ordem de estudo. As fontes vêm embutidas na mesma consulta (1 pedido a cada 1000 aulas). */
export async function lerCurso(id: string): Promise<CursoCompleto | null> {
  const supabase = await supabaseServidor()
  const [c, fases, modulos, aulas] = await Promise.all([
    supabase.from('estudos_cursos').select('*').eq('id', id).maybeSingle(),
    supabase.from('estudos_fases').select('id, ordem, titulo, porque').eq('curso_id', id).order('ordem'),
    supabase.from('estudos_modulos').select('id, fase_id, ordem, titulo').eq('curso_id', id).order('ordem'),
    lerTudo<AulaComFontes>((de, ate) => supabase.from('estudos_aulas').select('id, modulo_id, ordem, titulo, requisitos, concluida_em, estudos_fontes(tipo, duracao, professor)').eq('curso_id', id).order('ordem').order('id').range(de, ate)).catch(() => null),
  ])
  if (c.error || !c.data || !aulas) return null
  const fs = (fases.data ?? []) as Fase[], ms = (modulos.data ?? []) as Modulo[]
  const lista: AulaLista[] = aulas.map(({ estudos_fontes: f, ...a }) => ({
    ...a, dur: duracaoAula({ fontes: f }), midia: f.some(x => x.tipo === 'youtube' || x.tipo === 'telegram' || x.tipo === 'audio') ? 'video' : f.length ? 'leitura' : 'nada',
  }))
  return { curso: c.data as Curso, fases: fs, modulos: ms, aulas: emOrdem(lista, ms, fs) }
}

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

/** Só a sequência de dias (o topo das telas), sem ler os cursos. */
export async function lerSequencia(hoje: string) {
  const supabase = await supabaseServidor()
  const r = await lerTudo<{ concluida_em: string }>((de, ate) => supabase.from('estudos_aulas').select('concluida_em').not('concluida_em', 'is', null).order('id').range(de, ate)).catch(() => [])
  return sequencia(r.map(x => x.concluida_em), hoje)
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

export type Anotacoes = { pronto: boolean; cursos: { id: string; titulo: string; matiz: number; idioma: string | null }[]; aulas: { id: string; curso_id: string; titulo: string; ordem: number }[]; notas: (Nota & { curso_id: string })[]; palavras: (Palavra & { curso_id: string })[]; grifos: (Grifo & { curso_id: string })[] }

/** Todas as notas, palavras e grifos, de todos os cursos (página Anotações). Grifos só com a migração 0034. */
export async function lerAnotacoes(): Promise<Anotacoes> {
  const supabase = await supabaseServidor()
  const [n, p, g] = await Promise.all([
    lerTudo<Nota & { curso_id: string }>((de, ate) => supabase.from('estudos_notas').select('id, curso_id, aula_id, fonte_id, segundo, texto, da_ia, criado_em').order('criado_em', { ascending: false }).range(de, ate)).catch(() => null),
    lerTudo<Palavra & { curso_id: string }>((de, ate) => supabase.from('estudos_palavras').select('id, curso_id, aula_id, fonte_id, segundo, palavra, significado, frase, criado_em').order('criado_em', { ascending: false }).range(de, ate)).catch(() => null),
    lerTudo<Grifo & { curso_id: string }>((de, ate) => supabase.from('estudos_grifos').select('id, curso_id, aula_id, fonte_id, pagina, cor, rects, texto, comentario, criado_em').order('criado_em', { ascending: false }).range(de, ate)).catch(() => []),
  ])
  if (!n || !p) return { pronto: false, cursos: [], aulas: [], notas: [], palavras: [], grifos: [] }
  const ids = [...new Set([...n.map(x => x.aula_id), ...p.map(x => x.aula_id), ...g.map(x => x.aula_id)].filter(Boolean) as string[])]
  const aulas: Anotacoes['aulas'] = []
  for (let i = 0; i < ids.length; i += 300) aulas.push(...((await supabase.from('estudos_aulas').select('id, curso_id, titulo, ordem').in('id', ids.slice(i, i + 300))).data ?? []) as Anotacoes['aulas'])
  const cursos = ((await supabase.from('estudos_cursos').select('id, titulo, matiz, idioma').order('titulo')).data ?? []) as Anotacoes['cursos']
  return { pronto: true, cursos, aulas, notas: n, palavras: p, grifos: g }
}

/** A ponte do PC (endereço e chave), das preferências. pronto = false sem a migração 0035. */
export async function lerPonte(): Promise<{ pronto: boolean; ponte: Ponte | null }> {
  const supabase = await supabaseServidor()
  const r = await supabase.from('preferencias').select('estudos').maybeSingle()
  if (r.error) return { pronto: false, ponte: null }
  return { pronto: true, ponte: lerCodigo((r.data?.estudos as { ponte?: string } | null)?.ponte) }
}

export type Canal = { id: string; canal: string; titulo: string; padrao: Padrao; curso_id: string | null; indexado_em: string }
export async function lerCanais(): Promise<Canal[]> {
  const supabase = await supabaseServidor()
  const r = await supabase.from('estudos_canais').select('id, canal, titulo, padrao, curso_id, indexado_em').order('indexado_em', { ascending: false })
  return (r.data ?? []) as Canal[]
}

export type ParaEstudar = { id: string; url: string; titulo: string | null; criado_em: string }
export type BlocoPlanejado = { id: string; curso_id: string; data: string; hora: string | null; minutos: number }
/** O resto do bloco Hoje (E6): links guardados e blocos planejados de hoje em diante. Sem a migração 0036, vazio. */
export async function lerPlanos(hoje: string): Promise<{ planos: boolean; paraEstudar: ParaEstudar[]; blocos: BlocoPlanejado[] }> {
  const supabase = await supabaseServidor()
  const [p, b] = await Promise.all([
    supabase.from('estudos_para_estudar').select('id, url, titulo, criado_em').order('criado_em', { ascending: false }).limit(50),
    supabase.from('estudos_blocos').select('id, curso_id, data, hora, minutos').gte('data', hoje).order('data').order('hora', { nullsFirst: true }).limit(30),
  ])
  if (p.error || b.error) return { planos: false, paraEstudar: [], blocos: [] }
  return { planos: true, paraEstudar: (p.data ?? []) as ParaEstudar[], blocos: ((b.data ?? []) as BlocoPlanejado[]).map(x => ({ ...x, hora: x.hora?.slice(0, 5) ?? null })) }
}

export type Simulado = { id: string; titulo: string; questoes: string[]; tempo_min: number | null; iniciado_em: string; terminado_em: string | null; segundos: number | null; certas: number; total: number }
export type RespostaSalva = { simulado_id: string; questao_id: string; resposta: string; certa: boolean | null }
/** Simulados de um curso: o banco de questões, os simulados e as respostas (para o mapa de erros). Sem a migração 0037, pronto = false. */
export async function lerSimulados(cursoId: string) {
  const supabase = await supabaseServidor()
  const [c, q, s, r] = await Promise.all([
    supabase.from('estudos_cursos').select('id, titulo, matiz').eq('id', cursoId).maybeSingle(),
    lerTudo<import('@/lib/estudos-simulado').Questao>((de, ate) => supabase.from('estudos_questoes').select('id, curso_id, aula_id, tema, tipo, enunciado, opcoes, resposta, tolerancia, explicacao, origem, rascunho').eq('curso_id', cursoId).order('criado_em').order('id').range(de, ate)).catch(() => null),
    supabase.from('estudos_simulados').select('id, titulo, questoes, tempo_min, iniciado_em, terminado_em, segundos, certas, total').eq('curso_id', cursoId).order('iniciado_em', { ascending: false }).limit(100),
    lerTudo<RespostaSalva>((de, ate) => supabase.from('estudos_respostas').select('simulado_id, questao_id, resposta, certa, estudos_simulados!inner(curso_id)').eq('estudos_simulados.curso_id', cursoId).order('id').range(de, ate)).catch(() => null),
  ])
  if (!c.data) return null
  const pronto = Boolean(q && !s.error && r)
  return {
    curso: c.data as { id: string; titulo: string; matiz: number }, pronto,
    questoes: q ?? [], simulados: (s.data ?? []) as Simulado[],
    respostas: (r ?? []).map(({ simulado_id, questao_id, resposta, certa }) => ({ simulado_id, questao_id, resposta, certa })),
  }
}

/** Linha do tempo (E8): aulas concluídas com a duração, cursos concluídos, contagens para as conquistas e os certificados. */
export async function lerLinhaDoTempo() {
  const supabase = await supabaseServidor()
  const { data: claims } = await supabase.auth.getClaims()
  const uid = claims?.claims?.sub as string | undefined
  const conta = (t: string) => supabase.from(t).select('id', { count: 'exact', head: true }).then(r => r.count ?? 0)
  const [cursos, todas, notas, palavras, grifos, simulados, certs] = await Promise.all([
    supabase.from('estudos_cursos').select('id, titulo, matiz').order('titulo'),
    lerTudo<{ id: string; curso_id: string; concluida_em: string | null; estudos_fontes: FonteLeve[] }>((de, ate) => supabase.from('estudos_aulas').select('id, curso_id, concluida_em, estudos_fontes(duracao, professor)').order('id').range(de, ate)).catch(() => []),
    conta('estudos_notas'), conta('estudos_palavras'), conta('estudos_grifos'),
    supabase.from('estudos_simulados').select('id', { count: 'exact', head: true }).not('terminado_em', 'is', null).then(r => r.count ?? 0),
    uid ? supabase.storage.from('estudos').list(`${uid}/certificados`, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } }) : Promise.resolve({ data: [] as { name: string }[] }),
  ])
  const nomes = (certs.data ?? []).filter(f => f.name.toLowerCase().endsWith('.pdf')).map(f => `${uid}/certificados/${f.name}`)
  const links = nomes.length ? (await supabase.storage.from('estudos').createSignedUrls(nomes, 3600)).data ?? [] : []
  return {
    cursos: (cursos.data ?? []) as { id: string; titulo: string; matiz: number }[],
    aulas: todas.map(a => ({ curso_id: a.curso_id, concluida_em: a.concluida_em, segundos: duracaoAula({ fontes: a.estudos_fontes }) })),
    numeros: { notas, palavras, grifos, simulados },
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
