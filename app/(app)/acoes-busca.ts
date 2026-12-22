'use server'
// Busca global (Ctrl K): registros dos módulos prontos. Pelo cliente do usuário (RLS).
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { mesFinanceiro } from '@/lib/financas'
import { trecho } from '@/lib/diario'
import type { Tarefa } from '@/lib/agenda'

export type Achado =
  | { tipo: 'tarefa'; tarefa: Tarefa }
  | { tipo: 'evento'; titulo: string; data: string }
  | { tipo: 'transacao'; descricao: string; valor: number; data: string; mes: string }
  | { tipo: 'receita'; id: string; nome: string; colecao: string | null }
  | { tipo: 'pendencia'; id: string; nome: string; status: string }
  | { tipo: 'peca'; id: string; nome: string; cor: string | null }
  | { tipo: 'look'; id: string; nome: string; ocasiao: string | null }
  | { tipo: 'diario'; data: string; trecho: string }
  | { tipo: 'mundo'; modulo: 'pessoas' | 'lugares' | 'wishlist'; id: string; nome: string; detalhe: string | null }
  | { tipo: 'cultura'; modulo: 'filmes' | 'musica' | 'livros' | 'exercicio'; id: string; nome: string; detalhe: string | null }
  | { tipo: 'estudo'; nome: string; detalhe: string; href: string }
  | { tipo: 'estudio'; nome: string; detalhe: string; href: string }

export async function buscarRegistros(termo: string): Promise<Achado[]> {
  const t = termo.trim().slice(0, 60).replace(/[%_\,()]/g, ' ')
  if (t.length < 2) return []
  const supabase = await supabaseServidor()
  const [{ data: tarefas }, { data: eventos }, { data: transacoes }, { data: pref }, { data: receitas }, { data: pendencias }, { data: pecas }, { data: looks }, { data: registros }] = await Promise.all([
    supabase.from('tarefas').select('*').ilike('titulo', `%${t}%`).order('concluida_em', { nullsFirst: true }).order('data', { ascending: false }).limit(5),
    supabase.from('eventos').select('titulo, inicio, dia_inicio').ilike('titulo', `%${t}%`).order('inicio', { ascending: false, nullsFirst: false }).limit(5),
    supabase.from('transacoes').select('descricao, valor, data').ilike('descricao', `%${t}%`).order('data', { ascending: false }).limit(5),
    supabase.from('preferencias').select('salarios').maybeSingle(),
    supabase.from('receitas').select('id, nome, colecao').ilike('nome', `%${t}%`).order('nome').limit(5),
    supabase.from('pendencias').select('id, nome, status').ilike('nome', `%${t}%`).order('criado_em', { ascending: false }).limit(5),
    supabase.from('pecas').select('id, nome, cor_nome').eq('rascunho', false).is('saiu_em', null).or(`nome.ilike.%${t}%,cor_nome.ilike.%${t}%`).order('nome').limit(5),
    supabase.from('looks').select('id, nome, ocasiao').ilike('nome', `%${t}%`).order('nome').limit(5),
    supabase.from('registros').select('data, texto').ilike('texto', `%${t}%`).order('data', { ascending: false }).limit(5),
  ])
  const [{ data: gente }, { data: lugares }, { data: desejos }, { data: gruposP }] = await Promise.all([
    supabase.from('pessoas').select('id, nome, grupos').or(`nome.ilike.%${t}%,apelido.ilike.%${t}%`).order('nome').limit(5),
    supabase.from('lugares').select('id, nome, bairro').or(`nome.ilike.%${t}%,bairro.ilike.%${t}%`).order('nome').limit(5),
    supabase.from('desejos').select('id, nome, categoria').ilike('nome', `%${t}%`).order('nome').limit(5),
    supabase.from('grupos_pessoas').select('id, nome'),
  ])
  const nomeGrupo = new Map((gruposP ?? []).map(g => [g.id as string, g.nome as string]))
  const [{ data: titulos }, { data: albuns }, { data: livros }, { data: exs }] = await Promise.all([
    supabase.from('titulos').select('id, titulo, tipo, ano').ilike('titulo', `%${t}%`).order('titulo').limit(5),
    supabase.from('albuns').select('id, titulo, artista').or(`titulo.ilike.%${t}%,artista.ilike.%${t}%`).order('titulo').limit(5),
    supabase.from('livros').select('id, titulo, autor').or(`titulo.ilike.%${t}%,autor.ilike.%${t}%`).order('titulo').limit(5),
    supabase.from('hevy_exercicios').select('template_id, nome').ilike('nome', `%${t}%`).order('nome').limit(3),
  ])
  // Estudos: aulas, notas, grifos e palavras. Sem as tabelas (migrações não rodadas), nada.
  const [{ data: aulasE }, { data: notasE }, { data: grifosE }, { data: palavrasE }] = await Promise.all([
    supabase.from('estudos_aulas').select('id, titulo, estudos_cursos(titulo)').ilike('titulo', `%${t}%`).order('ordem').limit(5),
    supabase.from('estudos_notas').select('aula_id, texto, segundo').ilike('texto', `%${t}%`).order('criado_em', { ascending: false }).limit(4),
    supabase.from('estudos_grifos').select('aula_id, fonte_id, pagina, texto, comentario').or(`texto.ilike.%${t}%,comentario.ilike.%${t}%`).order('criado_em', { ascending: false }).limit(4),
    supabase.from('estudos_palavras').select('aula_id, palavra, significado').or(`palavra.ilike.%${t}%,significado.ilike.%${t}%`).order('palavra').limit(4),
  ])
  const estudos = [
    ...(aulasE ?? []).map(a => ({ tipo: 'estudo' as const, nome: a.titulo as string, detalhe: `Aula · ${(a.estudos_cursos as unknown as { titulo: string } | null)?.titulo ?? ''}`, href: `/estudos/aula/${a.id}` })),
    ...(notasE ?? []).map(n => ({ tipo: 'estudo' as const, nome: trecho(n.texto as string, t, 30) ?? (n.texto as string).slice(0, 60), detalhe: 'Nota de estudo', href: `/estudos/aula/${n.aula_id}${n.segundo != null ? `?t=${n.segundo}` : ''}` })),
    ...(grifosE ?? []).map(g => ({ tipo: 'estudo' as const, nome: trecho(`${g.texto ?? ''} ${g.comentario ?? ''}`, t, 30) ?? 'Grifo', detalhe: `Grifo · p. ${g.pagina}`, href: `/estudos/aula/${g.aula_id}?pdf=${g.fonte_id}&p=${g.pagina}` })),
    ...(palavrasE ?? []).filter(p => p.aula_id).map(p => ({ tipo: 'estudo' as const, nome: p.palavra as string, detalhe: `Palavra${p.significado ? ` · ${p.significado}` : ''}`, href: `/estudos/aula/${p.aula_id}` })),
  ]
  // Estúdio e Mural: músicas, gravações, trechos da letra e itens do mural.
  const [{ data: musE }, { data: fitE }, { data: bloE }, { data: murE }] = await Promise.all([
    supabase.from('estudio_musicas').select('id, titulo').ilike('titulo', `%${t}%`).order('titulo').limit(5),
    supabase.from('estudio_fitas').select('id, titulo, texto').or(`titulo.ilike.%${t}%,texto.ilike.%${t}%`).order('criada_em', { ascending: false }).limit(5),
    supabase.from('estudio_blocos').select('musica_id, nome, letra').ilike('letra', `%${t}%`).limit(5),
    supabase.from('mural_itens').select('parede_id, tipo, texto, titulo').or(`texto.ilike.%${t}%,titulo.ilike.%${t}%,autor.ilike.%${t}%`).limit(5),
  ])
  const estudio = [
    ...(musE ?? []).map(m => ({ tipo: 'estudio' as const, nome: m.titulo as string, detalhe: 'Música', href: `/estudio/musica/${m.id}` })),
    ...(fitE ?? []).map(f => ({ tipo: 'estudio' as const, nome: f.titulo as string, detalhe: 'Gravação', href: `/estudio/fitas?fita=${f.id}` })),
    ...(bloE ?? []).map(b => ({ tipo: 'estudio' as const, nome: trecho((b.letra as string).replace(/\[[^\]]*\]/g, ''), t, 30) ?? (b.nome as string), detalhe: `Letra · ${b.nome}`, href: `/estudio/musica/${b.musica_id}` })),
    ...(murE ?? []).map(i => ({ tipo: 'estudio' as const, nome: trecho(String(i.texto ?? i.titulo ?? ''), t, 30) ?? String(i.titulo ?? i.texto ?? ''), detalhe: 'Mural', href: i.parede_id ? `/estudio?aba=mural&m=p:${i.parede_id}` : '/estudio?aba=mural' })),
  ]
  const salarios = (pref?.salarios ?? {}) as Record<string, string>
  return [
    ...estudio,
    ...estudos,
    ...(titulos ?? []).map(x => ({ tipo: 'cultura' as const, modulo: 'filmes' as const, id: x.id, nome: x.titulo, detalhe: `${x.tipo === 'serie' ? 'Série' : 'Filme'}${x.ano ? ` · ${x.ano}` : ''}` })),
    ...(albuns ?? []).map(x => ({ tipo: 'cultura' as const, modulo: 'musica' as const, id: x.id, nome: x.titulo, detalhe: x.artista })),
    ...(livros ?? []).map(x => ({ tipo: 'cultura' as const, modulo: 'livros' as const, id: x.id, nome: x.titulo, detalhe: x.autor })),
    ...(exs ?? []).map(x => ({ tipo: 'cultura' as const, modulo: 'exercicio' as const, id: `ex:${x.nome}`, nome: x.nome, detalhe: 'Exercício' })),
    ...(gente ?? []).map(p => ({ tipo: 'mundo' as const, modulo: 'pessoas' as const, id: p.id, nome: p.nome, detalhe: (p.grupos as string[]).map(g => nomeGrupo.get(g)).filter(Boolean).join(' · ') || null })),
    ...(lugares ?? []).map(l => ({ tipo: 'mundo' as const, modulo: 'lugares' as const, id: l.id, nome: l.nome, detalhe: l.bairro })),
    ...(desejos ?? []).map(d => ({ tipo: 'mundo' as const, modulo: 'wishlist' as const, id: d.id, nome: d.nome, detalhe: d.categoria })),
    ...(tarefas ?? []).map(x => ({ tipo: 'tarefa' as const, tarefa: x as Tarefa })),
    ...(eventos ?? []).map(e => ({ tipo: 'evento' as const, titulo: e.titulo, data: e.inicio ? hojeSP(new Date(e.inicio)).data : e.dia_inicio })),
    ...(receitas ?? []).map(r => ({ tipo: 'receita' as const, id: r.id, nome: r.nome, colecao: r.colecao })),
    ...(pendencias ?? []).map(p => ({ tipo: 'pendencia' as const, id: p.id, nome: p.nome, status: p.status })),
    ...(pecas ?? []).map(p => ({ tipo: 'peca' as const, id: p.id, nome: p.nome, cor: p.cor_nome })),
    ...(looks ?? []).map(l => ({ tipo: 'look' as const, id: l.id, nome: l.nome, ocasiao: l.ocasiao })),
    ...(registros ?? []).map(r => ({ tipo: 'diario' as const, data: r.data, trecho: trecho(r.texto, t, 30) ?? r.texto.slice(0, 60) })),
    ...(transacoes ?? []).map(x => ({ tipo: 'transacao' as const, descricao: x.descricao, valor: Number(x.valor), data: x.data, mes: mesFinanceiro(x.data, salarios) })),
  ]
}
