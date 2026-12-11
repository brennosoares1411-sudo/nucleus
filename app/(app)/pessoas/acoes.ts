'use server'
// Pessoas. Nada daqui vai para o Gemini nem para outro serviço externo.
import { hojeSP } from '@/lib/linguagem'
import { normal, reconhecer, type Contato } from '@/lib/mundo'
import { lerTudo, apagarCom, dataOuNull, ok, tentar, texto, trocarFotoDe, usuario, uuidOuNull } from '@/lib/mundo-banco'

export type DadosPessoa = {
  id?: string; nome: string; apelido: string; aniversario: string; grupo: string; relacao: string; telefone: string; email: string
  instagram: string; cidade: string; gostos: string; notas: string; lembrar_dias: string; pai_id: string; mae_id: string; datas: { nome: string; data: string }[]
}

export async function salvarPessoa(p: DadosPessoa) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const nome = texto(p.nome)
    if (!nome) throw new Error('Escreva o nome.')
    const dias = Math.round(Number(p.lembrar_dias))
    const linha = {
      nome, apelido: texto(p.apelido, 40), aniversario: dataOuNull(p.aniversario), grupo: texto(p.grupo, 40), relacao: texto(p.relacao, 60),
      telefone: texto(p.telefone, 40), email: texto(p.email), instagram: texto(p.instagram?.replace(/^@/, ''), 60), cidade: texto(p.cidade, 60),
      gostos: texto(p.gostos, 1000), notas: texto(p.notas, 4000), lembrar_dias: dias >= 1 && dias <= 730 ? dias : null,
      pai_id: uuidOuNull(p.pai_id) === p.id ? null : uuidOuNull(p.pai_id), mae_id: uuidOuNull(p.mae_id) === p.id ? null : uuidOuNull(p.mae_id),
      datas: (p.datas ?? []).filter(d => dataOuNull(d.data) && texto(d.nome)).slice(0, 20),
    }
    const r = ok<{ id: string }>(p.id ? await supabase.from('pessoas').update(linha).eq('id', p.id).select('id').single() : await supabase.from('pessoas').insert(linha).select('id').single())
    return { id: r.id }
  })
}
export const apagarPessoa = async (id: string) => tentar(() => apagarCom('pessoas', id))

const ids = (lista: string[]) => [...new Set(lista.map(uuidOuNull).filter((x): x is string => Boolean(x)))].slice(0, 2000)

/** Apaga várias de uma vez (com presentes, encontros e fotos). */
export async function apagarPessoas(lista: string[]) {
  return tentar<{ apagadas: number }>(async () => {
    const { supabase } = await usuario()
    const alvo = ids(lista)
    let apagadas = 0
    for (let i = 0; i < alvo.length; i += 200) {
      const bloco = alvo.slice(i, i + 200)
      const fotos = ok<{ foto: string | null }[]>(await supabase.from('pessoas').select('foto').in('id', bloco)).map(x => x.foto).filter((f): f is string => Boolean(f))
      ok(await supabase.from('pessoas').delete().in('id', bloco))
      if (fotos.length) await supabase.storage.from('mundo').remove(fotos)
      apagadas += bloco.length
    }
    return { apagadas }
  })
}

/** Muda o mesmo campo em várias (grupo, relação, cidade, lembrete). Vazio tira. */
export async function editarPessoas(lista: string[], mudar: { grupo?: string; relacao?: string; cidade?: string; lembrar_dias?: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const linha: Record<string, unknown> = {}
    if (mudar.grupo !== undefined) linha.grupo = texto(mudar.grupo, 40)
    if (mudar.relacao !== undefined) linha.relacao = texto(mudar.relacao, 60)
    if (mudar.cidade !== undefined) linha.cidade = texto(mudar.cidade, 60)
    if (mudar.lembrar_dias !== undefined) { const d = Math.round(Number(mudar.lembrar_dias)); linha.lembrar_dias = d >= 1 && d <= 730 ? d : null }
    if (!Object.keys(linha).length) throw new Error('Nada para mudar.')
    const alvo = ids(lista)
    for (let i = 0; i < alvo.length; i += 200) ok(await supabase.from('pessoas').update(linha).in('id', alvo.slice(i, i + 200)))
  })
}

const CAMPOS_RAPIDOS = { nome: 120, apelido: 40, grupo: 40, relacao: 60, telefone: 40, cidade: 60, aniversario: 10 } as const
/** Um campo só, direto da lista (salva ao sair do campo). */
export async function salvarCampo(id: string, campo: keyof typeof CAMPOS_RAPIDOS, valor: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!(campo in CAMPOS_RAPIDOS) || !uuidOuNull(id)) throw new Error('Campo desconhecido.')
    const v = campo === 'aniversario' ? dataOuNull(valor) : texto(valor, CAMPOS_RAPIDOS[campo])
    if (campo === 'nome' && !v) throw new Error('O nome não pode ficar vazio.')
    ok(await supabase.from('pessoas').update({ [campo]: v }).eq('id', id))
  })
}
export const fotoPessoa = async (id: string, dataUrl: string | null) => tentar(() => trocarFotoDe('pessoas', id, dataUrl))

export async function anotarEncontro(pessoa_id: string, data: string, nota: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    ok(await supabase.from('encontros').insert({ pessoa_id, data: dataOuNull(data) ?? hojeSP().data, nota: texto(nota, 500) }))
  })
}
export async function salvarPresente(p: { id?: string; pessoa_id: string; nome: string; dado_em: string | null }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const linha = { pessoa_id: p.pessoa_id, nome: texto(p.nome), dado_em: dataOuNull(p.dado_em) }
    if (!linha.nome) throw new Error('Escreva o presente.')
    ok(p.id ? await supabase.from('presentes').update(linha).eq('id', p.id) : await supabase.from('presentes').insert(linha))
  })
}
export async function apagarDe(tabela: 'presentes' | 'encontros' | 'ligacoes', id: string) {
  return tentar(async () => {
    if (!['presentes', 'encontros', 'ligacoes'].includes(tabela)) throw new Error('Não dá para apagar isso.')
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
        return { data, tipo: 'evento' as const, titulo: e.titulo, detalhe: 'Agenda', href: `/agenda?d=${data}&v=dia` } }),
      ...(tar.data ?? []).map(t => ({ data: t.data ?? t.concluida_em?.slice(0, 10) ?? '', tipo: 'tarefa' as const, titulo: t.titulo, detalhe: t.concluida_em ? 'Tarefa feita' : 'Tarefa', href: '/tarefas' })),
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

/** Revisar (estilo Tinder): manter marca como revisada; não manter apaga. Sem revalidar: a fila fica no aparelho e não recarrega a lista de mil pessoas a cada deslize. */
export async function revisarPessoa(id: string, manter: boolean): Promise<{ erro?: string }> {
  try {
    const { supabase } = await usuario()
    if (manter) ok(await supabase.from('pessoas').update({ revisada: true }).eq('id', id))
    else await apagarCom('pessoas', id)
    return {}
  } catch (e) { return { erro: (e as Error).message } }
}
