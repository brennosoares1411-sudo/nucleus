'use client'
// "O que aconteceu" (formato A · por hora): só leitura dos outros módulos, nada duplicado.
// Treino (Hevy), filmes e séries vistos, música ouvida e livros lidos entram na linha do dia.
import { Book, CalendarDays, CircleCheck, Clapperboard, Dumbbell, MapPin, Music, Shirt, Users, Utensils, Wrench, type LucideIcon } from 'lucide-react'
import { itensDeEvento, minutos, OFFSET, type Evento } from '@/lib/agenda'
import { HORARIOS, REFEICOES } from '@/lib/casa'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { ordemDaHora } from '@/lib/diario'
import { banco, useCache } from '@/lib/loja'
import { hhmm, useItens } from '../itens'

type Fato = { hora: string; tipo: 'evento' | 'tarefa' | 'refeicao' | 'casa' | 'look' | 'lugar' | 'pessoa' | 'treino' | 'filme' | 'musica' | 'livro'; titulo: string; detalhe: string }
const ICONES: Record<Fato['tipo'], [LucideIcon, string]> = {
  evento: [CalendarDays, 'hoje'], tarefa: [CircleCheck, 'hoje'], refeicao: [Utensils, 'casa'], casa: [Wrench, 'casa'], look: [Shirt, 'casa'], lugar: [MapPin, 'mundo'], pessoa: [Users, 'mundo'], treino: [Dumbbell, 'eu'], filme: [Clapperboard, 'cultura'], musica: [Music, 'cultura'], livro: [Book, 'cultura'],
}

export function Aconteceu({ dia }: { dia: string }) {
  const { agendas } = useItens()
  const fatos = useCache(`dia:${dia}`, async () => {
    const sb = banco(), ini = `${dia}T00:00:00${OFFSET}`, fim = `${somarDias(dia, 1)}T00:00:00${OFFSET}`
    const agora = hojeSP()
    const [ev, tf, ref, rot, pend, look, vis, enc, gente, trn, fil, alb, liv] = await Promise.all([
      sb.from('eventos').select('*').or(`and(inicio.lt.${fim},fim.gt.${ini}),and(dia_inicio.lte.${dia},dia_fim.gt.${dia})`),
      sb.from('tarefas').select('titulo, concluida_em').gte('concluida_em', ini).lt('concluida_em', fim),
      sb.from('refeicoes').select('tipo, nome_extra, hora_extra, espaco, texto, receitas(nome)').eq('data', dia),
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
    ])
    const pecas = look.data?.pecas?.length ? (await sb.from('pecas').select('nome').in('id', look.data.pecas)).data ?? [] : []
    const ligadas = new Set(agendas.filter(a => a.ligada).map(a => a.google_id))
    const nomes = Object.fromEntries(REFEICOES)
    const lista: Fato[] = [
      ...((ev.data ?? []) as Evento[]).filter(e => ligadas.has(e.agenda_id) && e.minha_resposta !== 'declined').flatMap(e => itensDeEvento(e, agendas, dia, dia))
        .filter(i => i.data === dia && !(dia === agora.data && i.ini != null && i.ini > agora.minuto))
        .map(i => ({ hora: hhmm(i.ini), tipo: 'evento' as const, titulo: i.titulo, detalhe: i.evento?.local || 'Compromisso' })),
      ...(tf.data ?? []).map(t => ({ hora: hhmm(hojeSP(new Date(t.concluida_em)).minuto), tipo: 'tarefa' as const, titulo: t.titulo, detalhe: 'Tarefa feita' })),
      ...(ref.data ?? []).map(r => {
        const receita = (r.receitas as unknown as { nome: string } | null)?.nome
        const min = minutos(r.tipo === 'extra' ? r.hora_extra : HORARIOS[r.tipo as keyof typeof HORARIOS])
        return { hora: hhmm(min), tipo: 'refeicao' as const, titulo: receita ?? r.texto ?? { delivery: 'Delivery', fora: 'Comer fora', sobra: 'Sobra' }[r.espaco as string] ?? 'Refeição',
          detalhe: r.tipo === 'extra' ? r.nome_extra ?? 'Refeição' : nomes[r.tipo] }
      }).filter(r => !(dia === agora.data && (minutos(r.hora || null) ?? 0) > agora.minuto)),
      ...(rot.data ?? []).map(r => ({ hora: '', tipo: 'casa' as const, titulo: (r.rotinas as unknown as { nome: string } | null)?.nome ?? 'Rotina', detalhe: 'Casa · rotina feita' })),
      ...(pend.data ?? []).map(p => ({ hora: '', tipo: 'casa' as const, titulo: p.nome, detalhe: 'Casa · pendência resolvida' })),
      ...(pecas.length ? [{ hora: '', tipo: 'look' as const, titulo: pecas.map(p => p.nome).join(' + '), detalhe: look.data!.ocasiao ? `Vesti · ${look.data!.ocasiao}` : 'Vesti' }] : []),
    ]
    lista.push(
      ...(trn.data ?? []).map(t => { const i = hojeSP(new Date(t.inicio)), min = t.fim ? Math.round((Date.parse(t.fim) - Date.parse(t.inicio)) / 60000) : null
        return { hora: hhmm(i.minuto), tipo: 'treino' as const, titulo: t.titulo, detalhe: `Treino${min ? ` · ${min} min` : ''}` } }).filter(t => !(dia === agora.data && (minutos(t.hora || null) ?? 0) > agora.minuto)),
      ...(fil.data ?? []).map(f => ({ hora: '', tipo: 'filme' as const, titulo: f.titulo, detalhe: `${f.tipo === 'serie' ? 'Série' : 'Filme'} visto${f.nota ? ` · ${f.nota}★` : ''}` })),
      ...(alb.data ?? []).map(a => ({ hora: '', tipo: 'musica' as const, titulo: a.titulo, detalhe: `${a.estado === 'ouvindo' ? 'Comecei a ouvir' : 'Ouvi'} · ${a.artista}` })),
      ...(liv.data ?? []).map(l => ({ hora: '', tipo: 'livro' as const, titulo: l.titulo, detalhe: `Terminei de ler${l.autor ? ` · ${l.autor}` : ''}` })),
    )
    const nomeDe = (id: string) => gente.data?.find(p => p.id === id)?.nome.split(' ')[0]
    lista.push(
      ...(vis.data ?? []).map(v => { const com = (v.pessoas as string[]).map(nomeDe).filter(Boolean).join(', ')
        return { hora: '', tipo: 'lugar' as const, titulo: (v.lugares as unknown as { nome: string } | null)?.nome ?? 'Lugar', detalhe: [com && `com ${com}`, v.comida].filter(Boolean).join(' · ') || 'Fui' } }),
      ...(enc.data ?? []).map(e => ({ hora: '', tipo: 'pessoa' as const, titulo: (e.pessoas as unknown as { nome: string } | null)?.nome ?? 'Alguém', detalhe: e.nota ?? 'Nos vimos' })),
    )
    // Sem hora primeiro; depois, na ordem do dia.
    return lista.sort((a, b) => (a.hora ? ordemDaHora(a.hora) : '').localeCompare(b.hora ? ordemDaHora(b.hora) : ''))
  })

  if (!fatos) return <p className="oculta">Aparece quando houver internet.</p>
  if (!fatos.length) return <p className="oculta">Nada registrado nos outros módulos neste dia.</p>
  return (
    <ol className="tempo">{fatos.map((f, i) => {
      const [Icone, area] = ICONES[f.tipo]
      return <li key={i} style={{ '--c': `var(--${area})` } as React.CSSProperties}>
        <time>{f.hora || 'dia'}</time><span className="marco-dia"><Icone size={15} /></span><div><b>{f.titulo}</b><small>{f.detalhe}</small></div></li>
    })}</ol>
  )
}
