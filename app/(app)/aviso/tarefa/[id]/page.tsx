// Aberta pelo toque no aviso de tarefa. O iPhone não põe botões na notificação, então a página faz esse papel:
// Feito, +1h e Amanhã, grandes e no alto. Adiar muda a hora da tarefa; o lembrete volta sozinho na hora nova.
import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { Botoes } from './botoes'
import '../../aviso.css'

export default async function AvisoTarefa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await supabaseServidor()
  const { data: t } = await supabase.from('tarefas').select('id, titulo, data, hora, notas, concluida_em').eq('id', id).maybeSingle()
  if (!t) notFound()
  const hoje = hojeSP().data
  const quando = !t.data ? 'Sem data' : `${t.data === hoje ? 'Hoje' : t.data < hoje ? 'Atrasada' : new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'short' }).format(Date.parse(`${t.data}T12:00:00Z`))}${t.hora ? `, ${t.hora.slice(0, 5)}` : ''}`
  return (
    <div className="aviso-acao">
      <p className="aviso-area">✅ Tarefa</p>
      <h1>{t.titulo}</h1>
      <p className="aviso-quando">{quando}</p>
      {t.notas && <p className="aviso-notas">{t.notas}</p>}
      <Botoes id={t.id} data={t.data} hora={t.hora} feita={Boolean(t.concluida_em)} />
    </div>
  )
}
