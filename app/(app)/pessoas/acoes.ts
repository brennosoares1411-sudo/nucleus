'use server'
// Pessoas. Nada daqui vai para o Gemini nem para outro serviço externo.
import { hojeSP } from '@/lib/linguagem'
import { normal, reconhecer, type Contato } from '@/lib/mundo'
import type { Papel } from '@/lib/familia'
import { STATUS, sortearAmigo, type Status } from '@/lib/presentes'
import { supabaseAdmin } from '@/lib/supabase/server'
import { novoToken } from '@/lib/trocas-servidor'
import { lerTudo, apagarCom, dataOuNull, ok, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

export type DadosPessoa = {
  id?: string; nome: string; apelido: string; aniversario: string; grupos: string[]; sexo: '' | 'm' | 'f'; telefone: string; email: string
  instagram: string; cidade: string; como_conheci: string; gostos: string; lembrar_dias: string; datas: { nome: string; data: string }[]
}
/** Uma pessoa só com o nome (e o que mais vier): para cadastros feitos em outras telas. */
export const pessoaSo = async (nome: string, extra: Partial<DadosPessoa> = {}) => salvarPessoa({ nome, apelido: '', aniversario: '', grupos: [], sexo: '', telefone: '', email: '', instagram: '', cidade: '', como_conheci: '', gostos: '', lembrar_dias: '', datas: [], ...extra })

const gruposValidos = (l: string[] | undefined) => [...new Set((l ?? []).map(uuidOuNull).filter((x): x is string => Boolean(x)))].slice(0, 20)
const sexoOuNull = (s: string | null | undefined) => s === 'm' || s === 'f' ? s : null

export async function salvarPessoa(p: DadosPessoa) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const nome = texto(p.nome)
    if (!nome) throw new Error('Escreva o nome.')
    const dias = Math.round(Number(p.lembrar_dias))
    // Pai, mãe e par não passam por aqui: são gravados pelos parentes da ficha.
    const linha = {
      nome, apelido: texto(p.apelido, 40), aniversario: dataOuNull(p.aniversario), grupos: gruposValidos(p.grupos), sexo: sexoOuNull(p.sexo),
      telefone: texto(p.telefone, 40), email: texto(p.email), instagram: texto(p.instagram?.replace(/^@/, ''), 60), cidade: texto(p.cidade, 60), como_conheci: texto(p.como_conheci, 1000),
      gostos: texto(p.gostos, 1000), lembrar_dias: dias >= 1 && dias <= 730 ? dias : null,
      datas: (p.datas ?? []).filter(d => dataOuNull(d.data) && texto(d.nome)).slice(0, 20),
    }
    const r = ok<{ id: string }>(p.id ? await supabase.from('pessoas').update(linha).eq('id', p.id).select('id').single() : await supabase.from('pessoas').insert(linha).select('id').single())
    return { id: r.id }
  })
}
export const apagarPessoa = async (id: string) => tentar(() => apagarCom('pessoas', id))

// ---------- Grupos ----------

export async function salvarGrupo(g: { id?: string; nome: string; cor: string; lembrar_dias: number | null; discreto: boolean }) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const nome = texto(g.nome, 40)
    if (!nome) throw new Error('Escreva o nome do grupo.')
    const dias = Math.round(Number(g.lembrar_dias))
    const linha = { nome, cor: /^#[0-9a-f]{6}$/i.test(g.cor) ? g.cor : '#7fe0cf', lembrar_dias: dias >= 1 && dias <= 730 ? dias : null, discreto: Boolean(g.discreto) }
    const r = g.id ? await supabase.from('grupos_pessoas').update(linha).eq('id', g.id).select('id').single() : await supabase.from('grupos_pessoas').insert(linha).select('id').single()
    if (r.error?.code === '23505') throw new Error(`Já existe um grupo “${nome}”.`)
    return { id: ok<{ id: string }>(r).id }
  })
}
/** Apaga o grupo; ele sai de todo mundo (gatilho no banco) e os encontros dele vão junto. */
export const apagarGrupo = async (id: string) => tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('grupos_pessoas').delete().eq('id', id)) })

// ---------- Parentes: por baixo só pai, mãe e par ----------

type Linha = { id: string; nome: string; sexo: 'm' | 'f' | null; pai_id: string | null; mae_id: string | null; par_id: string | null; grupos: string[] }
const primeiro = (n: string) => n.split(' ')[0]

/** Liga `outro` a `id` no papel escolhido (do ponto de vista de `id`: "o outro é meu pai/mãe/filho/irmão/par").
 *  `sexo` é o de `id`, quando ainda não se sabe e o papel é filho (para gravar como pai ou como mãe). Os dois entram em Família. */
export async function adicionarParente(id: string, papel: Papel, outro: string, sexo?: 'm' | 'f') {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!uuidOuNull(outro) || outro === id) throw new Error('Escolha a outra pessoa.')
    const [eu, ele] = await Promise.all([id, outro].map(async x => ok<Linha>(await supabase.from('pessoas').select('id, nome, sexo, pai_id, mae_id, par_id, grupos').eq('id', x).single())))
    const mudar = async (x: string, campos: Partial<Linha>) => { ok(await supabase.from('pessoas').update(campos).eq('id', x)) }
    if (papel === 'pai' || papel === 'mae') {
      if (ele.pai_id === id || ele.mae_id === id) throw new Error(`${primeiro(ele.nome)} já é filho(a) de ${primeiro(eu.nome)}.`)
      await mudar(id, papel === 'pai' ? { pai_id: outro } : { mae_id: outro })
      if (!ele.sexo) await mudar(outro, { sexo: papel === 'pai' ? 'm' : 'f' })
    } else if (papel === 'filho') {
      const s = eu.sexo ?? sexoOuNull(sexo)
      if (!s) throw new Error(`Diga se ${primeiro(eu.nome)} é pai ou mãe.`)
      if (eu.pai_id === outro || eu.mae_id === outro) throw new Error(`${primeiro(ele.nome)} já é pai ou mãe de ${primeiro(eu.nome)}.`)
      if (!eu.sexo) await mudar(id, { sexo: s })
      await mudar(outro, s === 'm' ? { pai_id: id } : { mae_id: id })
    } else if (papel === 'irmao') {
      // Irmãos = ao menos um dos pais em comum. Completa o que falta de um com o do outro.
      const [com, sem] = eu.pai_id || eu.mae_id ? [eu, ele] : [ele, eu]
      if (!com.pai_id && !com.mae_id) throw new Error(`Para ligar irmãos, cadastre antes o pai ou a mãe de ${primeiro(eu.nome)} ou de ${primeiro(ele.nome)} (só o nome já basta).`)
      const campos: Partial<Linha> = {}
      if (com.pai_id && !sem.pai_id && com.pai_id !== sem.id) campos.pai_id = com.pai_id
      if (com.mae_id && !sem.mae_id && com.mae_id !== sem.id) campos.mae_id = com.mae_id
      const pai = campos.pai_id ?? sem.pai_id, mae = campos.mae_id ?? sem.mae_id
      if (!((pai && pai === com.pai_id) || (mae && mae === com.mae_id))) throw new Error(`${primeiro(sem.nome)} já tem outros pais cadastrados.`)
      if (Object.keys(campos).length) await mudar(sem.id, campos)
    } else {
      // Par: um só de cada vez. Quem era par de um dos dois deixa de ser.
      ok(await supabase.from('pessoas').update({ par_id: null }).in('par_id', [id, outro]))
      await mudar(id, { par_id: outro }); await mudar(outro, { par_id: id })
    }
    // Os dois entram em Família (se o grupo existir); dá para tirar depois.
    const familia = ok<{ id: string; nome: string }[]>(await supabase.from('grupos_pessoas').select('id, nome')).find(g => normal(g.nome) === 'familia')
    if (familia) for (const x of [eu, ele]) if (!x.grupos.includes(familia.id)) await mudar(x.id, { grupos: [...x.grupos, familia.id] })
  })
}

/** Desfaz um vínculo gravado (pai, mãe, filho ou par). Irmãos e o resto saem sozinhos, porque são deduzidos. */
export async function tirarParente(id: string, papel: Papel, outro: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (papel === 'pai') ok(await supabase.from('pessoas').update({ pai_id: null }).eq('id', id).eq('pai_id', outro))
    else if (papel === 'mae') ok(await supabase.from('pessoas').update({ mae_id: null }).eq('id', id).eq('mae_id', outro))
    else if (papel === 'filho') {
      ok(await supabase.from('pessoas').update({ pai_id: null }).eq('id', outro).eq('pai_id', id))
      ok(await supabase.from('pessoas').update({ mae_id: null }).eq('id', outro).eq('mae_id', id))
    } else if (papel === 'par') {
      ok(await supabase.from('pessoas').update({ par_id: null }).eq('id', id).eq('par_id', outro))
      ok(await supabase.from('pessoas').update({ par_id: null }).eq('id', outro).eq('par_id', id))
    } else throw new Error('Irmãos saem quando o pai ou a mãe em comum sai.')
  })
}

export async function anotarEncontro(pessoa_id: string, data: string, nota: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    ok(await supabase.from('encontros').insert({ pessoa_id, data: dataOuNull(data) ?? hojeSP().data, nota: texto(nota, 500) }))
  })
}
export type DadosPresente = { id?: string; pessoa_id: string; nome: string; dado_em: string | null; desejo_id?: string | null
  /** Migração 0026: só vão ao banco quando vêm preenchidos (a ficha antiga continua funcionando sem eles). */
  status?: Status; ocasiao?: string; para_data?: string | null; preco?: number | null; link?: string; direcao?: 'dei' | 'recebi'; agradeci?: boolean; notas?: string }
export async function salvarPresente(p: DadosPresente) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const status = p.status && STATUS.includes(p.status) ? p.status : undefined
    const link = texto(p.link, 600)
    const linha = { pessoa_id: p.pessoa_id, nome: texto(p.nome), dado_em: status ? (status === 'entregue' ? dataOuNull(p.dado_em) ?? hojeSP().data : null) : dataOuNull(p.dado_em), desejo_id: uuidOuNull(p.desejo_id),
      ...(status ? { status } : p.dado_em ? { status: 'entregue' } : {}),
      ...(p.ocasiao !== undefined ? { ocasiao: texto(p.ocasiao, 40) ?? 'Aniversário' } : {}),
      ...(p.para_data !== undefined ? { para_data: dataOuNull(p.para_data) } : {}),
      ...(p.preco !== undefined ? { preco: p.preco != null && p.preco >= 0 && p.preco < 1e7 ? p.preco : null } : {}),
      ...(p.link !== undefined ? { link: link?.match(/^https?:\/\//) ? link : null } : {}),
      ...(p.direcao ? { direcao: p.direcao === 'recebi' ? 'recebi' : 'dei' } : {}),
      ...(p.agradeci !== undefined ? { agradeci: Boolean(p.agradeci) } : {}),
      ...(p.notas !== undefined ? { notas: texto(p.notas, 1000) } : {}) }
    if (!linha.nome) throw new Error('Escreva o presente.')
    ok(p.id ? await supabase.from('presentes').update(linha).eq('id', p.id) : await supabase.from('presentes').insert(linha))
  })
}
export async function apagarDe(tabela: 'presentes' | 'encontros' | 'encontros_grupo', id: string) {
  return tentar(async () => {
    if (!['presentes', 'encontros', 'encontros_grupo'].includes(tabela)) throw new Error('Não dá para apagar isso.')
    const { supabase } = await usuario()
    ok(await supabase.from(tabela).delete().eq('id', id))
  })
}
export type Momento = { data: string; tipo: 'encontro' | 'visita' | 'evento' | 'tarefa' | 'acerto' | 'diario' | 'indicacao'; titulo: string; detalhe: string; href?: string; id?: string }
export type Junto = { id: string; titulo: string; poster: string | null; foto: string | null }
/** Tudo o que está ligado à pessoa, do mais novo ao mais antigo, e o que vocês viram juntos. */
export async function linhaDoTempo(id: string) {
  return tentar<{ momentos: Momento[]; juntos: Junto[] }>(async () => {
    const { supabase } = await usuario()
    const p = ok<{ nome: string; email: string | null }>(await supabase.from('pessoas').select('nome, email').eq('id', id).single())
    const termo = p.nome.replace(/[%_\\,()"]/g, ' ').trim()
    const [enc, vis, tar, ace, ind, ev, conv, reg, mIndFilme, mIndAlbum, mIndLivro, mParaFilme, mParaAlbum, mParaLivro, mJuntos] = await Promise.all([
      supabase.from('encontros').select('id, data, nota').eq('pessoa_id', id),
      supabase.from('visitas').select('data, comida, lugares(id, nome)').contains('pessoas', [id]),
      supabase.from('tarefas').select('titulo, data, concluida_em').eq('pessoa_id', id),
      supabase.from('acertos').select('descricao, valor, data, quitado_em').eq('pessoa_id', id),
      supabase.from('lugares').select('id, nome, criado_em').eq('indicou_id', id),
      supabase.from('eventos').select('titulo, inicio, dia_inicio').ilike('titulo', `%${termo}%`).limit(50),
      p.email ? supabase.from('eventos').select('titulo, inicio, dia_inicio').contains('convidados', JSON.stringify([{ email: p.email }])).limit(50) : Promise.resolve({ data: [] }),
      supabase.from('registros').select('data, texto').or(`texto.ilike.%${termo}%,texto.ilike.%/pessoas?p=${id}%`).order('data', { ascending: false }).limit(30),
      supabase.from('titulos').select('id, titulo, criado_em').eq('indicou_id', id),
      supabase.from('albuns').select('id, titulo, criado_em').eq('indicou_id', id),
      supabase.from('livros').select('id, titulo, criado_em').eq('indicou_id', id),
      supabase.from('titulos').select('id, titulo, criado_em').contains('indicado_para', [id]),
      supabase.from('albuns').select('id, titulo, criado_em').contains('indicado_para', [id]),
      supabase.from('livros').select('id, titulo, criado_em').contains('indicado_para', [id]),
      supabase.from('titulos').select('id, titulo, poster, foto').contains('com_quem', [id]).order('visto_em', { ascending: false, nullsFirst: false }).limit(60),
    ])
    const dinheiro = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Math.abs(v))
    const eventos = new Map([...(ev.data ?? []), ...(conv.data ?? [])].map(e => [`${e.titulo}${e.inicio ?? e.dia_inicio}`, e]))
    const momentos: Momento[] = [
      ...(enc.data ?? []).map(e => ({ id: e.id, data: e.data, tipo: 'encontro' as const, titulo: 'Nos vimos', detalhe: e.nota ?? '' })),
      ...(vis.data ?? []).map(v => { const l = v.lugares as unknown as { id: string; nome: string }
        return { data: v.data, tipo: 'visita' as const, titulo: l.nome, detalhe: v.comida ?? 'Lugares', href: `/lugares?l=${l.id}` } }),
      ...[...eventos.values()].map(e => { const data = e.inicio ? hojeSP(new Date(e.inicio)).data : e.dia_inicio!
        return { data, tipo: 'evento' as const, titulo: e.titulo, detalhe: 'Agenda', href: `/?d=${data}&v=dia` } }),
      ...(tar.data ?? []).map(t => ({ data: t.data ?? t.concluida_em?.slice(0, 10) ?? '', tipo: 'tarefa' as const, titulo: t.titulo, detalhe: t.concluida_em ? 'Tarefa feita' : 'Tarefa', href: '/' })),
      ...(ace.data ?? []).map(a => ({ data: a.data, tipo: 'acerto' as const, titulo: a.descricao || 'Acerto',
        detalhe: `${a.quitado_em ? 'quitado' : Number(a.valor) > 0 ? 'me deve' : 'devo'} ${dinheiro(Number(a.valor))}`, href: '/financas?aba=pessoas' })),
      ...(ind.data ?? []).map(l => ({ data: l.criado_em.slice(0, 10), tipo: 'indicacao' as const, titulo: l.nome, detalhe: 'Indicou este lugar', href: `/lugares?l=${l.id}` })),
      ...(mIndFilme.data ?? []).map(x => ({ data: x.criado_em.slice(0, 10), tipo: 'indicacao' as const, titulo: x.titulo, detalhe: 'Indicou este filme ou série', href: `/filmes?t=${x.id}` })),
      ...(mIndAlbum.data ?? []).map(x => ({ data: x.criado_em.slice(0, 10), tipo: 'indicacao' as const, titulo: x.titulo, detalhe: 'Indicou este álbum', href: `/musica?a=${x.id}` })),
      ...(mIndLivro.data ?? []).map(x => ({ data: x.criado_em.slice(0, 10), tipo: 'indicacao' as const, titulo: x.titulo, detalhe: 'Indicou este livro', href: `/livros?l=${x.id}` })),
      ...(mParaFilme.data ?? []).map(x => ({ data: x.criado_em.slice(0, 10), tipo: 'indicacao' as const, titulo: x.titulo, detalhe: 'Indiquei este filme ou série', href: `/filmes?t=${x.id}` })),
      ...(mParaAlbum.data ?? []).map(x => ({ data: x.criado_em.slice(0, 10), tipo: 'indicacao' as const, titulo: x.titulo, detalhe: 'Indiquei este álbum', href: `/musica?a=${x.id}` })),
      ...(mParaLivro.data ?? []).map(x => ({ data: x.criado_em.slice(0, 10), tipo: 'indicacao' as const, titulo: x.titulo, detalhe: 'Indiquei este livro', href: `/livros?l=${x.id}` })),
      ...(reg.data ?? []).map(r => ({ data: r.data, tipo: 'diario' as const, titulo: 'No diário', detalhe: r.texto.replace(/@\[([^\]]*)\]\([^)]*\)/g, '$1').slice(0, 90), href: `/diario?d=${r.data}` })),
    ]
    return { momentos: momentos.sort((a, b) => b.data.localeCompare(a.data)), juntos: mJuntos.data ?? [] }
  })
}

/** Importação: só os marcados chegam aqui. Quem já existe (mesmo nome ou @) só tem os campos vazios completados. */
export async function importarPessoas(lista: Contato[]) {
  return tentar<{ novas: number; completadas: number }>(async () => {
    const { supabase } = await usuario()
    const atuais = await lerTudo<Record<string, string | null>>((de, ate) => supabase.from('pessoas').select('id, nome, apelido, telefone, email, instagram, aniversario, cidade').order('id').range(de, ate))
    const novas: Record<string, unknown>[] = []
    const vistas = new Set<string>()
    let completadas = 0
    for (const c of lista.slice(0, 2000)) {
      const nome = texto(c.nome)
      if (!nome || vistas.has(normal(nome))) continue
      vistas.add(normal(nome))
      const campos = { telefone: texto(c.telefone, 40), email: texto(c.email), instagram: texto(c.instagram, 60), aniversario: dataOuNull(c.aniversario), cidade: texto(c.cidade, 60) }
      const ja = atuais.find(a => normal(a.nome!) === normal(nome) || (campos.instagram && a.instagram === campos.instagram))
      if (!ja) { novas.push({ nome, ...campos }); continue }
      const faltando = Object.fromEntries(Object.entries(campos).filter(([k, v]) => v && !ja[k]))
      if (Object.keys(faltando).length) { ok(await supabase.from('pessoas').update(faltando).eq('id', ja.id!)); completadas++ }
    }
    if (novas.length) ok(await supabase.from('pessoas').insert(novas))
    return { novas: novas.length, completadas }
  })
}

/** Liga perfis do Instagram a pessoas que já existem (só preenche o @; não cria ninguém). */
export async function ligarInstagram(pares: { id: string; instagram: string }[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    for (const p of pares.slice(0, 500)) ok(await supabase.from('pessoas').update({ instagram: texto(p.instagram, 60) }).eq('id', p.id))
  })
}

// ---------- Textos antigos que agora viram ligação ----------
export type Solto = { origem: 'tarefa' | 'acerto' | 'look'; texto: string; ids: string[]; pessoa: string | null; lugar: string | null }

/** Textos ainda sem ligação, agrupados, com o palpite (quando o nome bate com um só cadastro). */
export async function textosSoltos() {
  const { supabase } = await usuario()
  const [p, l, t, a, u] = await Promise.all([
    supabase.from('pessoas').select('id, nome, apelido'),
    supabase.from('lugares').select('id, nome'),
    supabase.from('tarefas').select('id, vinculo').not('vinculo', 'is', null).is('pessoa_id', null).is('lugar_id', null),
    supabase.from('acertos').select('id, pessoa').is('pessoa_id', null),
    supabase.from('looks_usados').select('id, lugar').not('lugar', 'is', null).is('lugar_id', null),
  ])
  const grupos = new Map<string, Solto>()
  const juntar = (origem: Solto['origem'], txt: string, id: string) => {
    if (!txt?.trim()) return
    const chave = `${origem}:${normal(txt)}`
    const g = grupos.get(chave) ?? { origem, texto: txt.trim(), ids: [], pessoa: origem === 'look' ? null : reconhecer(txt, p.data ?? []), lugar: origem === 'acerto' ? null : reconhecer(txt, l.data ?? []) }
    g.ids.push(id); grupos.set(chave, g)
  }
  for (const x of t.data ?? []) juntar('tarefa', x.vinculo, x.id)
  for (const x of a.data ?? []) juntar('acerto', x.pessoa, x.id)
  for (const x of u.data ?? []) juntar('look', x.lugar, x.id)
  return [...grupos.values()]
}

/** Grava as ligações escolhidas. O texto antigo continua onde estava. */
export async function ligarSoltos(lista: { origem: Solto['origem']; ids: string[]; pessoa?: string; lugar?: string }[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    for (const s of lista) {
      const pessoa_id = uuidOuNull(s.pessoa), lugar_id = uuidOuNull(s.lugar)
      if (s.origem === 'tarefa' && (pessoa_id || lugar_id)) ok(await supabase.from('tarefas').update(pessoa_id ? { pessoa_id } : { lugar_id }).in('id', s.ids))
      if (s.origem === 'acerto' && pessoa_id) ok(await supabase.from('acertos').update({ pessoa_id }).in('id', s.ids))
      if (s.origem === 'look' && lugar_id) ok(await supabase.from('looks_usados').update({ lugar_id }).in('id', s.ids))
    }
  })
}

/** Revisar (estilo Tinder): manter marca como revisada (gravando o que foi editado no cartão); não manter apaga.
 *  Sem revalidar: a fila fica no aparelho e não recarrega a lista de mil pessoas a cada deslize. */
export type MudancaRevisao = Partial<Record<'nome' | 'apelido' | 'aniversario' | 'cidade' | 'instagram' | 'sexo' | 'telefone' | 'email' | 'como_conheci' | 'gostos' | 'lembrar_dias', string>>
  & { grupos?: string[]; datas?: { nome: string; data: string }[] }
export async function revisarPessoa(id: string, manter: boolean, m?: MudancaRevisao): Promise<{ erro?: string }> {
  try {
    const { supabase } = await usuario()
    if (!manter) { await apagarCom('pessoas', id); return {} }
    const linha: Record<string, unknown> = { revisada: true }
    if (m) {
      if ('nome' in m) { const n = texto(m.nome); if (!n) throw new Error('Escreva o nome.'); linha.nome = n }
      if ('grupos' in m) linha.grupos = gruposValidos(m.grupos)
      if ('sexo' in m) linha.sexo = sexoOuNull(m.sexo)
      if ('aniversario' in m) linha.aniversario = dataOuNull(m.aniversario)
      if ('cidade' in m) linha.cidade = texto(m.cidade, 60)
      if ('instagram' in m) linha.instagram = texto(m.instagram?.replace(/^@/, ''), 60)
      if ('apelido' in m) linha.apelido = texto(m.apelido, 40)
      if ('telefone' in m) linha.telefone = texto(m.telefone, 40)
      if ('email' in m) linha.email = texto(m.email)
      if ('como_conheci' in m) linha.como_conheci = texto(m.como_conheci, 1000)
      if ('gostos' in m) linha.gostos = texto(m.gostos, 1000)
      if ('lembrar_dias' in m) { const d = Math.round(Number(m.lembrar_dias)); linha.lembrar_dias = d >= 1 && d <= 730 ? d : null }
      if ('datas' in m) linha.datas = (m.datas ?? []).filter(d => dataOuNull(d.data) && texto(d.nome)).slice(0, 20)
    }
    ok(await supabase.from('pessoas').update(linha).eq('id', id))
    return {}
  } catch (e) { return { erro: (e as Error).message } }
}

// ---------- Encontros de grupo ----------

export async function salvarEncontroGrupo(e: { grupo_id: string; nome: string; data: string; local: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const grupo_id = uuidOuNull(e.grupo_id), nome = texto(e.nome, 80), data = dataOuNull(e.data)
    if (!grupo_id || !nome || !data) throw new Error('Escolha o grupo, o nome e o dia.')
    ok(await supabase.from('encontros_grupo').insert({ grupo_id, nome, data, local: texto(e.local, 120) }))
  })
}

/** Alterna a resposta de uma pessoa: sem resposta → vem → não vem → sem resposta. */
export async function responderEncontro(id: string, pessoa_id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const atual = ok<{ confirmados: Record<string, string> }>(await supabase.from('encontros_grupo').select('confirmados').eq('id', id).single()).confirmados ?? {}
    const prox = atual[pessoa_id] === 'sim' ? 'nao' : atual[pessoa_id] === 'nao' ? null : 'sim'
    const novo = { ...atual }
    if (prox) novo[pessoa_id] = prox; else delete novo[pessoa_id]
    ok(await supabase.from('encontros_grupo').update({ confirmados: novo }).eq('id', id))
  })
}

// ---------- Presentes: orçamento e amigo secreto (migração 0026) ----------
export async function salvarOrcamento(ano: number, ocasiao: string, valor: number | null) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const oc = texto(ocasiao, 40)
    if (!oc || !Number.isInteger(ano)) throw new Error('Orçamento inválido.')
    if (valor == null || !(valor >= 0)) ok(await supabase.from('presente_orcamentos').delete().eq('ano', ano).eq('ocasiao', oc))
    else ok(await supabase.from('presente_orcamentos').upsert({ ano, ocasiao: oc, valor: Math.min(valor, 1e7) }, { onConflict: 'user_id,ano,ocasiao' }))
  })
}

/** Cria o amigo secreto e já sorteia. O resultado é gravado só pelo servidor; o app nunca lê quem tirou quem. */
export async function criarAmigoSecreto(a: { nome: string; data: string; valor: number | null; participantes: { nome: string; pessoa_id: string | null }[] }) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const nome = texto(a.nome, 80)
    if (!nome) throw new Error('Dê um nome ao amigo secreto.')
    const ps = a.participantes.map(p => ({ nome: texto(p.nome, 60), pessoa_id: uuidOuNull(p.pessoa_id) })).filter((p): p is { nome: string; pessoa_id: string | null } => Boolean(p.nome)).slice(0, 60)
    if (ps.length < 3) throw new Error('Precisa de pelo menos 3 participantes.')
    if (new Set(ps.map(p => normal(p.nome))).size !== ps.length) throw new Error('Tem dois participantes com o mesmo nome.')
    const s = ok<{ id: string }>(await supabase.from('amigos_secretos').insert({ nome, data: dataOuNull(a.data), valor: a.valor != null && a.valor >= 0 ? a.valor : null }).select('id').single())
    ok(await supabase.from('amigo_participantes').insert(ps.map(p => ({ sorteio_id: s.id, nome: p.nome, pessoa_id: p.pessoa_id, token: novoToken() }))))
    await sortear(s.id)
    return { id: s.id }
  })
}
async function sortear(sorteioId: string) {
  const { supabase } = await usuario()
  const ps = ok<{ id: string }[]>(await supabase.from('amigo_participantes').select('id').eq('sorteio_id', sorteioId)) // RLS: só os seus
  if (!ps.length) throw new Error('Amigo secreto não encontrado.')
  const par = sortearAmigo(ps.map(p => p.id))
  const admin = supabaseAdmin()
  for (const [quem, tirou] of par) ok(await admin.from('amigo_participantes').update({ tirou_id: tirou, visto_em: null }).eq('id', quem).eq('sorteio_id', sorteioId))
  ok(await supabase.from('amigos_secretos').update({ sorteado_em: new Date().toISOString() }).eq('id', sorteioId))
}
/** Sorteia de novo (os links continuam os mesmos; quem já viu verá o novo resultado). */
export const resortearAmigo = async (id: string) => tentar(() => sortear(id))
export const apagarAmigoSecreto = async (id: string) => tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('amigos_secretos').delete().eq('id', id)) })
