import { Big_Shoulders, IBM_Plex_Mono } from 'next/font/google'
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { sugestaoDoDia } from '@/lib/guarda-roupa-dados'
import { TelaGuardaRoupa, type Dados } from './tela'

// Letras só desta página: a de máquina nos rótulos e a estreita nos números grandes.
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--gw-mono' })
const placa = Big_Shoulders({ subsets: ['latin'], variable: '--gw-placa' })

// Guarda-roupa: rodas, looks e calendário. As abas trocam no navegador.
export default async function GuardaRoupa({ searchParams }: { searchParams: Promise<{ aba?: string; revisar?: string; peca?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  const hoje = hojeSP().data
  const d = await sugestaoDoDia(supabase, data!.claims.sub, hoje)
  const dados: Dados = {
    hoje, pecas: d.pecas, looks: d.looks, usados: d.usados, clima: d.clima, ocasiao: d.ocasiao, motivo: d.motivo,
    abaInicial: (['looks', 'calendario'].includes(q.aba ?? '') ? q.aba : 'rodas') as Dados['abaInicial'],
    revisar: Boolean(q.revisar), peca: q.peca ?? null,
  }
  return <TelaGuardaRoupa key={`${q.revisar ?? ''}${q.peca ?? ''}`} fonte={`${mono.variable} ${placa.variable}`} {...dados} />
}
