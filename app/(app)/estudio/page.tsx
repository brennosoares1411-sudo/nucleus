import { hojeSP } from '@/lib/linguagem'
import { lerMural } from '../mural/dados'
import { Mural } from '../mural/canvas'
import { Biblioteca } from './biblioteca'
import { Alto, type Aba } from './comuns'
import { lerInicio } from './dados'
import { Projetos } from './projetos'

type Busca = { novo?: string; escrever?: string; gravar?: string; fita?: string; aba?: string; m?: string }
export default async function PaginaEstudio({ searchParams }: { searchParams: Promise<Busca> }) {
  const q = await searchParams, aba: Aba = q.aba === 'mural' || q.aba === 'projetos' ? q.aba : 'biblioteca'
  const chave = /^[mjp]:[0-9a-f-]{36}$/i.test(q.m ?? '') ? q.m! : ''
  const [d, mural] = await Promise.all([lerInicio(), aba === 'mural' ? lerMural(chave) : null])
  return (
    <Alto aba={aba} outras={d.linhas.filter(l => !l.solta).map(l => ({ id: l.id, titulo: l.titulo }))} gravar={q.gravar === '1'} escrever={q.novo === '1' || q.escrever === '1'}>
      {!d.pronto ? <div className="nm-vazio"><p>Falta rodar as migrações do Estúdio (0038 em diante) no Supabase.</p></div>
        : mural ? mural.pronto ? <div className="nm-vazio"><h2 className="titulo">Mural</h2><p>{mural.pronto}</p></div> : <Mural key={chave} d={mural} geral />
          : aba === 'projetos' ? <Projetos projetos={d.projetos} linhas={d.linhas} />
            : <Biblioteca linhas={d.linhas} projetos={d.projetos} hoje={hojeSP().data} fita={q.fita ?? null} />}
    </Alto>
  )
}
