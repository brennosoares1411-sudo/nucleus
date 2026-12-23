'use client'
// O que os outros módulos dizem de um dia (e de um mês): só leitura, nada duplicado no diário.
// Fica em cache no aparelho (useCache) para abrir sem internet.
import { Book, CalendarDays, GraduationCap, CircleCheck, Clapperboard, Dumbbell, MapPin, Music, Shirt, Users, Utensils, Wallet, Wrench, type LucideIcon } from 'lucide-react'
import { itensDeEvento, minutos, OFFSET, type Evento } from '@/lib/agenda'
import { HORARIOS, juntarPratos, NOME_REFEICAO } from '@/lib/casa'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { nomeDe } from '@/lib/financas'
import { ordemDaHora } from '@/lib/diario'
import { fatoDoDia } from '@/lib/estudos-hoje'
import { banco, useCache } from '@/lib/loja'
import { hhmm, useItens } from '../itens'

export type TipoFato = 'evento' | 'tarefa' | 'refeicao' | 'casa' | 'look' | 'lugar' | 'pessoa' | 'treino' | 'filme' | 'musica' | 'livro' | 'gasto' | 'estudo'
export type Fato = { hora: string; tipo: TipoFato; titulo: string; detalhe: string; quem?: string[] }
export type DoDia = { fatos: Fato[]; gasto: number; compras: string[] }

export const ICONES: Record<TipoFato, [LucideIcon, string]> = {
  evento: [CalendarDays, 'hoje'], tarefa: [CircleCheck, 'hoje'], refeicao: [Utensils, 'casa'], casa: [Wrench, 'casa'], look: [Shirt, 'casa'], lugar: [MapPin, 'mundo'],
  pessoa: [Users, 'mundo'], treino: [Dumbbell, 'eu'], filme: [Clapperboard, 'cultura'], musica: [Music, 'cultura'], livro: [Book, 'cultura'], gasto: [Wallet, 'dinheiro'], estudo: [GraduationCap, 'estudos'],
}

type Tx = { valor: number; descricao: string; nome: string | null; contas: { tipo: string } | null; categorias: { grupo: string; pai: { grupo: string } | null } | null }
/** Gasto do dia como na Finanças: saída, fora VR e poupança, sem "movimento" (transferências, fatura). */
const ehGasto = (t: Tx) => t.valor < 0 && t.contas?.tipo !== 'vr' && t.contas?.tipo !== 'poupanca'
  && (t.categorias?.pai?.grupo ?? t.categorias?.grupo) !== 'movimento'

export function useDoDia(dia: string): DoDia | undefined {
  const { agendas } = useItens()
  return useCache(`dia2:${dia}`, async () => {
    const sb = banco(), ini = `${dia}T00:00:00${OFFSET}`, fim = `${somarDias(dia, 1)}T00:00:00${OFFSET}`
    const agora = hojeSP()
    const [ev, tf, ref, rot, pend, look, vis, enc, gente, trn, fil, alb, liv, tx, est] = await Promise.all([
      sb.from('eventos').select('*').or(`and(inicio.lt.${fim},fim.gt.${ini}),and(dia_inicio.lte.${dia},dia_fim.gt.${dia})`),
      sb.from('tarefas').select('titulo, concluida_em').gte('concluida_em', ini).lt('concluida_em', fim),
      sb.from('refeicoes').select('tipo, nome_extra, hora_extra, espaco, texto, receitas(nome)').eq('data', dia).order('criado_em'),
      sb.from('rotina_feitas').select('rotinas(nome)').eq('feita_em', dia),
      sb.from('pendencias').select('nome').eq('feito_em', dia),
      sb.from('looks_usados').select('pecas, ocasiao').eq('data', dia).maybeSingle(),
      sb.from('visitas').select('pessoas, comida, lugares(nome)').eq('data', dia),
      sb.from('encontros').select('nota, pessoas(nome)').eq('data', dia),
      sb.from('pessoas').select('id, nome'),
      sb.from('treinos').select('titulo, inicio, fim').gte('inicio', ini).lt('inicio', fim),
      sb.from('titulos').select('titulo, tipo, nota').eq('visto_em', dia),
      sb.from('albuns').select('titulo, artista, estado').eq('ouvido_em', dia),
      sb.from('livros').select('titulo, autor').eq('terminado_em', dia),
      sb.from('transacoes').select('valor, descricao, nome, contas(tipo), categorias(grupo, pai:pai_id(grupo))').eq('data', dia).lt('valor', 0),
      sb.from('estudos_aulas').select('concluida_em, estudos_cursos(titulo)').gte('concluida_em', ini).lt('concluida_em', fim).limit(500),
    ])
    const pecas = look.data?.pecas?.length ? (await sb.from('pecas').select('nome').in('id', look.data.pecas)).data ?? [] : []
    const ligadas = new Set(agendas.filter(a => a.ligada).map(a => a.google_id))
    const nomes = NOME_REFEICAO
    const futuro = (hora: string) => dia === agora.data && (minutos(hora || null) ?? 0) > agora.minuto
    const nomeDaPessoa = (id: string) => gente.data?.find(p => p.id === id)?.nome.split(' ')[0]
    const lista: Fato[] = [
      ...((ev.data ?? []) as Evento[]).filter(e => ligadas.has(e.agenda_id) && e.minha_resposta !== 'declined').flatMap(e => itensDeEvento(e, agendas, dia, dia))
        .filter(i => i.data === dia && !(dia === agora.data && i.ini != null && i.ini > agora.minuto))
        .map(i => ({ hora: hhmm(i.ini), tipo: 'evento' as const, titulo: i.titulo, detalhe: i.evento?.local || 'Compromisso' })),
      ...(tf.data ?? []).map(t => ({ hora: hhmm(hojeSP(new Date(t.concluida_em)).minuto), tipo: 'tarefa' as const, titulo: t.titulo, detalhe: 'Tarefa feita' })),
      ...juntarPratos(ref.data ?? []).map(l => {
        const r = l[0], titulo = l.map(x => (x.receitas as unknown as { nome: string } | null)?.nome ?? x.texto ?? { delivery: 'Delivery', fora: 'Comer fora', sobra: 'Sobra' }[x.espaco as string]).filter(Boolean).join(', ')
        const min = minutos(r.tipo === 'extra' ? r.hora_extra : HORARIOS[r.tipo as keyof typeof HORARIOS])
        return { hora: hhmm(min), tipo: 'refeicao' as const, titulo: titulo || 'Refeição',
          detalhe: r.tipo === 'extra' ? r.nome_extra ?? 'Refeição' : nomes[r.tipo] }
      }).filter(r => !futuro(r.hora)),
      ...(rot.data ?? []).map(r => ({ hora: '', tipo: 'casa' as const, titulo: (r.rotinas as unknown as { nome: string } | null)?.nome ?? 'Rotina', detalhe: 'Casa · rotina feita' })),
      ...(pend.data ?? []).map(p => ({ hora: '', tipo: 'casa' as const, titulo: p.nome, detalhe: 'Casa · pendência resolvida' })),
      ...(pecas.length ? [{ hora: '', tipo: 'look' as const, titulo: pecas.map(p => p.nome).join(' + '), detalhe: look.data!.ocasiao ? `Vesti · ${look.data!.ocasiao}` : 'Vesti' }] : []),
      ...(trn.data ?? []).map(t => { const i = hojeSP(new Date(t.inicio)), min = t.fim ? Math.round((Date.parse(t.fim) - Date.parse(t.inicio)) / 60000) : null
        return { hora: hhmm(i.minuto), tipo: 'treino' as const, titulo: t.titulo, detalhe: min ? `${min} min` : 'Treino' } }).filter(t => !futuro(t.hora)),
      ...(fil.data ?? []).map(f => ({ hora: '', tipo: 'filme' as const, titulo: f.titulo, detalhe: `${f.tipo === 'serie' ? 'Série' : 'Filme'} visto${f.nota ? ` · ${f.nota}★` : ''}` })),
      ...(alb.data ?? []).map(a => ({ hora: '', tipo: 'musica' as const, titulo: a.titulo, detalhe: `${a.estado === 'ouvindo' ? 'Comecei a ouvir' : 'Ouvi'} · ${a.artista}` })),
      ...fatoDoDia((est.data ?? []).map(a => ({ curso: (a.estudos_cursos as unknown as { titulo: string } | null)?.titulo ?? 'um curso', concluida_em: a.concluida_em as string })))
        .map(f => ({ hora: '', tipo: 'estudo' as const, titulo: f.texto, detalhe: 'Estudos' })),
      ...(liv.data ?? []).map(l => ({ hora: '', tipo: 'livro' as const, titulo: l.titulo, detalhe: `Terminei de ler${l.autor ? ` · ${l.autor}` : ''}` })),
      ...(vis.data ?? []).map(v => { const quem = (v.pessoas as string[]).map(nomeDaPessoa).filter((x): x is string => !!x)
        return { hora: '', tipo: 'lugar' as const, titulo: (v.lugares as unknown as { nome: string } | null)?.nome ?? 'Lugar', detalhe: [quem.length && `com ${quem.join(', ')}`, v.comida].filter(Boolean).join(' · ') || 'Fui', quem } }),
      ...(enc.data ?? []).map(e => ({ hora: '', tipo: 'pessoa' as const, titulo: (e.pessoas as unknown as { nome: string } | null)?.nome.split(' ')[0] ?? 'Alguém', detalhe: e.nota ?? 'Nos vimos' })),
    ]
    const gastos = ((tx.data ?? []) as unknown as Tx[]).filter(ehGasto)
    return {
      fatos: lista.sort((a, b) => (a.hora ? ordemDaHora(a.hora) : '~').localeCompare(b.hora ? ordemDaHora(b.hora) : '~')),
      gasto: gastos.reduce((s, t) => s - t.valor, 0),
      compras: [...new Set(gastos.sort((a, b) => a.valor - b.valor).map(t => nomeDe(t)))].slice(0, 4),
    }
  })
}

export type DoMes = { treinos: number; pessoas: [string, number][]; lugares: [string, number][]; novos: string[]; vistos: string[]; lidos: string[]; ouvidos: string[] }

/** Destaques de um mês para o capítulo da Linha do tempo. */
export function useDoMes(mes: string): DoMes | undefined {
  return useCache(`mes:${mes}`, async () => {
    const sb = banco(), de = `${mes}-01`, ate = `${somarDias(`${mes}-28`, 4).slice(0, 7)}-01`
    const [enc, vis, gente, trn, fil, alb, liv, antes] = await Promise.all([
      sb.from('encontros').select('data, pessoa_id').gte('data', de).lt('data', ate),
      sb.from('visitas').select('data, pessoas, lugar_id, lugares(nome)').gte('data', de).lt('data', ate),
      sb.from('pessoas').select('id, nome'),
      sb.from('treinos').select('id', { count: 'exact', head: true }).gte('inicio', `${de}T00:00:00${OFFSET}`).lt('inicio', `${ate}T00:00:00${OFFSET}`),
      sb.from('titulos').select('titulo').gte('visto_em', de).lt('visto_em', ate),
      sb.from('albuns').select('titulo').gte('ouvido_em', de).lt('ouvido_em', ate),
      sb.from('livros').select('titulo').gte('terminado_em', de).lt('terminado_em', ate),
      sb.from('visitas').select('lugar_id').lt('data', de),
    ])
    const nome = (id: string) => gente.data?.find(p => p.id === id)?.nome.split(' ')[0]
    // Dias com cada pessoa: encontros e visitas, um por dia.
    const dias = new Map<string, Set<string>>()
    const marcar = (id: string, d: string) => { const n = nome(id); if (n) dias.set(n, (dias.get(n) ?? new Set()).add(d)) }
    for (const e of enc.data ?? []) marcar(e.pessoa_id as string, e.data as string)
    for (const v of vis.data ?? []) for (const p of (v.pessoas as string[]) ?? []) marcar(p, v.data as string)
    const lug = new Map<string, number>()
    for (const v of vis.data ?? []) { const n = (v.lugares as unknown as { nome: string } | null)?.nome; if (n) lug.set(n, (lug.get(n) ?? 0) + 1) }
    const ja = new Set((antes.data ?? []).map(v => v.lugar_id))
    const ord = <T,>(m: Map<string, T>, n: (v: T) => number) => [...m].map(([k, v]) => [k, n(v)] as [string, number]).sort((a, b) => b[1] - a[1])
    return {
      treinos: trn.count ?? 0,
      pessoas: ord(dias, s => s.size).slice(0, 3),
      lugares: ord(lug, n => n).slice(0, 3),
      novos: [...new Set((vis.data ?? []).filter(v => !ja.has(v.lugar_id)).map(v => (v.lugares as unknown as { nome: string } | null)?.nome).filter((x): x is string => !!x))],
      vistos: (fil.data ?? []).map(f => f.titulo), lidos: (liv.data ?? []).map(l => l.titulo), ouvidos: (alb.data ?? []).map(a => a.titulo),
    }
  })
}
