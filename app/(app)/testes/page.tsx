import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { supabaseServidor } from '@/lib/supabase/server'
import { lerTestes } from '@/lib/testes'
import { ClipboardCheck } from 'lucide-react'
import { Topo } from '../topo'
import { Roteiro } from './roteiro'
import './testes.css'

export default async function Testes() {
  const fases = lerTestes(await readFile(path.join(process.cwd(), 'TESTES.md'), 'utf8'))
  const supabase = await supabaseServidor()
  const { data, error } = await supabase.from('testes_progresso').select('fase, item, estado, nota')
  return (
    <main style={{ '--cor': 'var(--hoje)' } as React.CSSProperties}>
      <Topo icone={ClipboardCheck} titulo="Roteiro de testes" resumo="Passo a passo para conferir cada parte do app" />
      {error ? <p className="livre" role="alert">O roteiro ainda não está pronto para guardar o progresso.</p>
        : <Roteiro fases={fases} inicial={(data ?? []) as { fase: number; item: number; estado: 'passou' | 'falhou' | 'pulei'; nota: string | null }[]} />}
    </main>
  )
}
