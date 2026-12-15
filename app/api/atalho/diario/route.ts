import { randomUUID } from 'node:crypto'
import { supabaseAdmin } from '@/lib/supabase/server'
import { donoDaChave, texto } from '@/lib/atalho'
import { lerTexto } from '@/lib/atalho-corpo'
import { hojeSP } from '@/lib/linguagem'

// Diário pelo iPhone (Atalho "Diário", com a chave de Ajustes): POST { texto } vira um registro de hoje, na hora de agora.
// O texto vai só para o seu banco; nada passa pela IA.
export async function POST(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const t = (await lerTexto(req)).slice(0, 20000)
  if (!t) return texto('Nada para guardar: dite ou escreva o que aconteceu.', 400)
  const { data, minuto } = hojeSP()
  const hora = `${String(Math.floor(minuto / 60)).padStart(2, '0')}:${String(minuto % 60).padStart(2, '0')}`
  const { error } = await supabaseAdmin().from('registros').insert({ id: randomUUID(), user_id: dono.userId, data, hora, texto: t })
  if (error) return texto(`Não salvou: ${error.message}`, 500)
  return texto(`Guardado no diário às ${hora}.`)
}
