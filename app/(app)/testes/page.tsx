import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { supabaseServidor } from '@/lib/supabase/server'
import { lerTestes } from '@/lib/testes'
import { Roteiro } from './roteiro'
import './testes.css'

export default async function Testes() {
  const fases = lerTestes(await readFile(path.join(process.cwd(), 'TESTES.md'), 'utf8'))
  const supabase = await supabaseServidor()
  const { data, error } = await supabase.from('testes_progresso').select('fase, item, estado, nota')
  return (
    <main data-faixa="hoje">
      <header className="cab-fin"><div><p className="data">Roteiro temporário, passo a passo</p><h1 className="pagina titulo">Testes</h1></div></header>
      {error ? <p className="livre" role="alert">A tabela do roteiro ainda não existe. Rode a migração <code>0011_testes.sql</code> no Supabase e atualize a página.</p>
        : <Roteiro fases={fases} inicial={(data ?? []) as { fase: number; item: number; estado: 'passou' | 'falhou' | 'pulei'; nota: string | null }[]} />}
    </main>
  )
}
