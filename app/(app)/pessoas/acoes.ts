'use server'
// Pessoas. Nada daqui vai para o Gemini nem para outro serviço externo.
import { hojeSP } from '@/lib/linguagem'
import { normal, reconhecer, type Contato } from '@/lib/mundo'
import type { Ligacao } from './tela'
import { lerTudo, apagarCom, dataOuNull, ok, tentar, texto, trocarFotoDe, usuario, uuidOuNull } from '@/lib/mundo-banco'

export type DadosPessoa = {
  id?: string; nome: string; apelido: string; aniversario: string; grupo: string; relacao: string; telefone: string; email: string
  instagram: string; cidade: string; como_conheci: string; gostos: string; notas: string; lembrar_dias: string; pai_id: string; mae_id: string; datas: { nome: string; data: string }[]
}

export async function salvarPessoa(p: DadosPessoa) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const nome = texto(p.nome)
    if (!nome) throw new Error('Escreva o nome.')
    const dias = Math.round(Number(p.lembrar_dias))
    const linha = {
      nome, apelido: texto(p.apelido, 40), aniversario: dataOuNull(p.aniversario), grupo: texto(p.grupo, 40), relacao: texto(p.relacao, 60),
      telefone: texto(p.telefone, 40), email: texto(p.email), instagram: texto(p.instagram?.replace(/^@/, ''), 60), cidade: texto(p.cidade, 60), como_conheci: texto(p.como_conheci, 1000),
      gostos: texto(p.gostos, 1000), notas: texto(p.notas, 4000), lembrar_dias: dias >= 1 && dias <= 730 ? dias : null,
      pai_id: uuidOuNull(p.pai_id) === p.id ? null : uuidOuNull(p.pai_id), mae_id: uuidOuNull(p.mae_id) === p.id ? null : uuidOuNull(p.mae_id),
      datas: (p.datas ?? []).filter(d => dataOuNull(d.data) && texto(d.nome)).slice(0, 20),
    }
    const r = ok<{ id: string }>(p.id ? await supabase.from('pessoas').update(linha).eq('id', p.id).select('id').single() : await supabase.from('pessoas').insert(linha).select('id').single())
    return { id: r.id }
  })
}
export const apagarPessoa = async (id: string) => tentar(() => apagarCom('pessoas', id))
export const fotoPessoa = async (id: string, dataUrl: string | null) => tentar(() => trocarFotoDe('pessoas', id, dataUrl))

export async function anotarEncontro(pessoa_id: string, data: string, nota: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    ok(await supabase.from('encontros').insert({ pessoa_id, data: dataOuNull(data) ?? hojeSP().data, nota: texto(nota, 500) }))
  })
}
export async function salvarPresente(p: { id?: string; pessoa_id: string; nome: string; dado_em: string | null; desejo_id?: string | null }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const linha = { pessoa_id: p.pessoa_id, nome: texto(p.nome), dado_em: dataOuNull(p.dado_em), desejo_id: uuidOuNull(p.desejo_id) }
    if (!linha.nome) throw new Error('Escreva o presente.')
    ok(p.id ? await supabase.from('presentes').update(linha).eq('id', p.id) : await supabase.from('presentes').insert(linha))
  })
}
export async function apagarDe(tabela: 'presentes' | 'encontros' | 'ligacoes' | 'encontros_grupo', id: string) {
  return tentar(async () => {
    if (!['presentes', 'encontros', 'ligacoes', 'encontros_grupo'].includes(tabela)) throw new Error('Não dá para apagar isso.')
    const { supabase } = await usuario()
    ok(await supabase.from(tabela).delete().eq('id', id))
  })
}
export async function ligar(a_id: string, b_id: string, tipo: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!uuidOuNull(b_id) || a_id === b_id) throw new Error('Escolha a outra pessoa.')
    ok(await supabase.from('ligacoes').insert({ a_id, b_id, tipo: texto(tipo, 40) ?? 'conhece' }))
  })
}

export type Momento = { data: string; tipo: 'encontro' | 'visita' | 'evento' | 'tarefa' | 'acerto' | 'diario' | 'indicacao'; titulo: string; detalhe: string; href?: string; id?: string }
/** Tudo o que está ligado à pessoa, do mais novo ao mais antigo. */
export async function linhaDoTempo(id: string) {
  return tentar<{ momentos: Momento[] }>(async () => {
    const { supabase } = await usuario()
    const p = ok<{ nome: string; email: string | null }>(await supabase.from('pessoas').select('nome, email').eq('id', id).single())
    const termo = p.nome.replace(/[%_\\,()"]/g, ' ').trim()
    const [enc, vis, tar, ace, ind, ev, conv, reg, mIndFilme, mIndAlbum, mIndLivro, mParaFilme, mParaAlbum, mParaLivro] = await Promise.all([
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
    return { momentos: momentos.sort((a, b) => b.data.localeCompare(a.data)) }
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
export type MudancaRevisao = Partial<Record<'nome' | 'grupo' | 'relacao' | 'aniversario' | 'cidade' | 'instagram' | 'notas' | 'pai_id' | 'mae_id', string>>
  & { foto?: string; novas?: { b_id: string; tipo: string }[]; tiradas?: string[] }
export async function revisarPessoa(id: string, manter: boolean, m?: MudancaRevisao): Promise<{ erro?: string; foto?: string | null; ligacoes?: Ligacao[] }> {
  try {
    const { supabase } = await usuario()
    if (!manter) { await apagarCom('pessoas', id); return {} }
    const linha: Record<string, unknown> = { revisada: true }
    if (m) {
      if ('nome' in m) { const n = texto(m.nome); if (!n) throw new Error('Escreva o nome.'); linha.nome = n }
      if ('grupo' in m) linha.grupo = texto(m.grupo, 40)
      if ('relacao' in m) linha.relacao = texto(m.relacao, 60)
      if ('aniversario' in m) linha.aniversario = dataOuNull(m.aniversario)
      if ('cidade' in m) linha.cidade = texto(m.cidade, 60)
      if ('instagram' in m) linha.instagram = texto(m.instagram?.replace(/^@/, ''), 60)
      if ('notas' in m) linha.notas = texto(m.notas, 4000)
      for (const k of ['pai_id', 'mae_id'] as const) if (k in m) { const v = uuidOuNull(m[k]); linha[k] = v === id ? null : v }
    }
    ok(await supabase.from('pessoas').update(linha).eq('id', id))
    const tiradas = (m?.tiradas ?? []).filter(x => uuidOuNull(x))
    if (tiradas.length) ok(await supabase.from('ligacoes').delete().in('id', tiradas).or(`a_id.eq.${id},b_id.eq.${id}`))
    let ligacoes: Ligacao[] | undefined
    const novas = (m?.novas ?? []).filter(n => uuidOuNull(n.b_id) && n.b_id !== id).slice(0, 20).map(n => ({ a_id: id, b_id: n.b_id, tipo: texto(n.tipo, 40) ?? 'conhece' }))
    if (novas.length) ligacoes = ok<Ligacao[]>(await supabase.from('ligacoes').insert(novas).select('id, a_id, b_id, tipo'))
    let foto: string | null | undefined
    if (m?.foto) { await trocarFotoDe('pessoas', id, m.foto); foto = ok<{ foto: string | null }>(await supabase.from('pessoas').select('foto').eq('id', id).single()).foto }
    return { foto, ligacoes }
  } catch (e) { return { erro: (e as Error).message } }
}

// ---------- Encontros de grupo ----------

export async function salvarEncontroGrupo(e: { grupo: string; nome: string; data: string; local: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const grupo = texto(e.grupo, 40), nome = texto(e.nome, 80), data = dataOuNull(e.data)
    if (!grupo || !nome || !data) throw new Error('Escolha o grupo, o nome e o dia.')
    ok(await supabase.from('encontros_grupo').insert({ grupo, nome, data, local: texto(e.local, 120) }))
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
