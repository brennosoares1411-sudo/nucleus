'use client'
// Estudos · Importar do app Trilhas: escolha os arquivos da pasta do Trilhas; a conversão roda aqui no aparelho
// e o resultado vai ao banco em partes (o curso, as aulas em lotes, o progresso).
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, FileUp, TriangleAlert } from 'lucide-react'
import { contar, lerArquivos, lotes, progressoDoCurso, type CursoImp, type Leitura } from '@/lib/estudos-importar'
import { TopoEstudos } from '../comum'
import { desfazerCurso, fimImportacao, importarAulas, importarCurso, importarProgresso, jaImportados } from '../acoes-importar'

const qtd = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`
type Estado = { origem: string; fase: 'esperando' | 'indo' | 'pronto' | 'pulado' | 'erro'; texto: string; id?: string }

export function TelaImportar({ sequencia, cursos }: { sequencia: number; cursos: { id: string; titulo: string }[] }) {
  const router = useRouter()
  const [leitura, setLeitura] = useState<Leitura | null>(null)
  const [lendo, setLendo] = useState(false)
  const [existentes, setExistentes] = useState<string[]>([])
  const [escolhidos, setEscolhidos] = useState<Set<string>>(new Set())
  const [substituir, setSubstituir] = useState<Set<string>>(new Set())
  const [estados, setEstados] = useState<Estado[]>([])
  const [indo, setIndo] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => { jaImportados().then(r => r.erro ? setErro(r.erro) : setExistentes(r.origens ?? [])) }, [])

  const ler = async (lista: FileList | null) => {
    if (!lista?.length) return
    setLendo(true); setErro(''); setEstados([])
    const arquivos: { nome: string; json: unknown }[] = []
    const ruins: string[] = []
    for (const f of Array.from(lista)) {
      try { arquivos.push({ nome: f.name, json: JSON.parse(await f.text()) }) } catch { ruins.push(`${f.name}: não é um JSON válido.`) }
    }
    const r = lerArquivos(arquivos)
    r.avisos.push(...ruins)
    setLeitura(r)
    setEscolhidos(new Set(r.cursos.filter(c => !existentes.includes(c.origem)).map(c => c.origem)))
    setSubstituir(new Set())
    setLendo(false)
  }

  const marcar = (set: Set<string>, setter: (s: Set<string>) => void, k: string) => { const n = new Set(set); if (n.has(k)) n.delete(k); else n.add(k); setter(n) }
  const atualizar = (origem: string, e: Partial<Estado>) => setEstados(xs => xs.map(x => x.origem === origem ? { ...x, ...e } : x))

  async function importarUm(c: CursoImp) {
    const subst = substituir.has(c.origem)
    atualizar(c.origem, { fase: 'indo', texto: 'Criando o curso…' })
    const { aulas, ...meta } = c
    const r = await importarCurso(meta, subst)
    if (r.erro) return atualizar(c.origem, { fase: 'erro', texto: r.erro })
    if (r.existe) return atualizar(c.origem, { fase: 'pulado', texto: 'Já estava importado; ficou como está.' })
    const id = r.id!, mods = r.modulos ?? {}
    const idDe: Record<string, string> = {}
    let feitas = 0
    try {
      for (const lote of lotes(aulas)) {
        atualizar(c.origem, { texto: `Aulas: ${feitas.toLocaleString('pt-BR')} de ${aulas.length.toLocaleString('pt-BR')}…` })
        const x = await importarAulas(id, feitas, lote.map(({ modulo, ...a }) => ({ ...a, modulo_id: modulo ? mods[modulo] ?? null : null })))
        if (x.erro || !x.ids) throw new Error(x.erro ?? 'Falhou um lote de aulas.')
        lote.forEach((a, i) => { idDe[a.chave] = x.ids![i] })
        feitas += lote.length
      }
      let extra = ''
      if (leitura?.progresso) {
        atualizar(c.origem, { texto: 'Progresso…' })
        const p = await importarProgresso(id, idDe, progressoDoCurso(c, leitura.progresso), leitura.progresso.diaFeitas)
        if (p.erro) throw new Error(p.erro)
        const partes = [p.feitas ? qtd(p.feitas, 'concluída', 'concluídas') : '', p.notas ? qtd(p.notas, 'nota', 'notas') : '', p.palavras ? qtd(p.palavras, 'palavra', 'palavras') : ''].filter(Boolean)
        if (partes.length) extra = ` Progresso: ${partes.join(', ')}.`
      }
      atualizar(c.origem, { fase: 'pronto', id, texto: `${aulas.length.toLocaleString('pt-BR')} aulas importadas.${extra}` })
    } catch (e) {
      await desfazerCurso(id)
      atualizar(c.origem, { fase: 'erro', texto: `${(e as Error).message} Nada ficou pela metade: pode tentar de novo.` })
    }
  }

  const importar = async () => {
    if (!leitura) return
    const lista = leitura.cursos.filter(c => escolhidos.has(c.origem))
    setIndo(true)
    setEstados(lista.map(c => ({ origem: c.origem, fase: 'esperando', texto: 'Na fila.' })))
    for (const c of lista) await importarUm(c)
    await fimImportacao()
    const r = await jaImportados()
    if (r.origens) setExistentes(r.origens)
    setIndo(false)
    router.refresh()
  }

  const nomeDe = (o: string) => leitura?.cursos.find(c => c.origem === o)?.titulo ?? o
  const p = leitura?.progresso
  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos sequencia={sequencia} cursos={cursos} />
      <div className="es-heroi"><div className="w" style={{ paddingTop: 44, paddingBottom: 30 }}>
        <div className="es-migalha"><Link href="/estudos">Meu aprendizado</Link> › Importar</div>
        <h1 style={{ marginTop: 12 }}>Importar do app Trilhas</h1>
        <p style={{ color: '#cfd5d9', margin: '10px 0 0', maxWidth: '70ch' }}>Seus cursos do app antigo, com fases, módulos, aulas, professores e PDFs da pasta. Vídeos do Telegram abrem no app do Telegram até a ponte do PC (E5).</p>
      </div></div>
      <div className="w es-importar">
        <section className="es-caixa">
          <h2 className="es-h3">1. Escolha os arquivos</h2>
          <p>Na pasta do Trilhas no PC, selecione de uma vez (segure Ctrl):</p>
          <ul>
            <li><code>data\saude.json</code>: Saúde Completa</li>
            <li><code>data\curriculo.json</code>: Ciência de Dados</li>
            <li><code>data\telegram.json</code>: outros canais do Telegram (se existir)</li>
            <li><code>dados\progresso.json</code>: aulas concluídas, notas e palavras (opcional; fica na pasta escolhida no Perfil do Trilhas)</li>
          </ul>
          <label className="btn-t" style={{ width: 'fit-content' }}><FileUp size={18} />{lendo ? 'Lendo…' : 'Escolher arquivos'}
            <input type="file" accept=".json,application/json" multiple hidden disabled={indo} onChange={e => { ler(e.target.files); e.target.value = '' }} /></label>
          {erro && <p className="es-erro"><TriangleAlert size={16} />{erro}</p>}
        </section>

        {leitura && <section className="es-caixa">
          <h2 className="es-h3">2. Confira o que entra</h2>
          {leitura.avisos.map(a => <p key={a} className="es-erro"><TriangleAlert size={16} />{a}</p>)}
          {leitura.cursos.length === 0 && <p className="muted">Nenhum curso nesses arquivos.</p>}
          {leitura.cursos.map(c => {
            const n = contar(c), ja = existentes.includes(c.origem), pc = progressoDoCurso(c, p ?? null)
            return (
              <div key={c.origem} className="es-imp-curso">
                <label><input type="checkbox" checked={escolhidos.has(c.origem)} disabled={indo} onChange={() => marcar(escolhidos, setEscolhidos, c.origem)} />
                  <span><b>{c.titulo}</b>{ja && <span className="es-selo">já importado</span>}<br />
                    <span className="muted">{[n.fases ? `${n.fases} fases` : '', `${n.modulos} módulos`, `${n.aulas.toLocaleString('pt-BR')} aulas`, `${n.fontes.toLocaleString('pt-BR')} vídeos e materiais`].filter(Boolean).join(' · ')}
                      {p && (pc.feitas.length + pc.notas.length + pc.marcas.length + pc.palavras.length) > 0 && ` · progresso: ${qtd(pc.feitas.length, 'concluída', 'concluídas')}, ${qtd(pc.notas.length + pc.marcas.length, 'nota', 'notas')}, ${qtd(pc.palavras.length, 'palavra', 'palavras')}`}</span></span></label>
                {ja && escolhidos.has(c.origem) && <label className="es-subst"><input type="checkbox" checked={substituir.has(c.origem)} disabled={indo} onChange={() => marcar(substituir, setSubstituir, c.origem)} />
                  Importar de novo, apagando o que já está no Nucleus (aulas, notas e progresso deste curso). Sem marcar, ele fica como está.</label>}
              </div>
            )
          })}
          {p && <p className="muted" style={{ fontSize: 14 }}>Progresso lido.{p.grifos ? ` Os ${p.grifos} grifos de PDF entram com o leitor de PDF (próxima fase).` : ''}</p>}
          {!p && <p className="muted" style={{ fontSize: 14 }}>Sem o progresso.json, os cursos entram sem aulas concluídas nem notas.</p>}
          <button className="btn-t" disabled={indo || escolhidos.size === 0} onClick={importar}>{indo ? 'Importando…' : `Importar ${escolhidos.size === 1 ? '1 curso' : `${escolhidos.size} cursos`}`}</button>
        </section>}

        {estados.length > 0 && <section className="es-caixa">
          <h2 className="es-h3">3. Andamento</h2>
          {estados.map(e => (
            <div key={e.origem} className={`es-imp-est ${e.fase}`}>
              <b>{e.fase === 'pronto' ? <Check size={16} /> : e.fase === 'erro' ? <TriangleAlert size={16} /> : null}{nomeDe(e.origem)}</b>
              <span>{e.texto}</span>
              {e.id && <Link className="btn-t cont peq" href={`/estudos/curso/${e.id}`}>Abrir o curso</Link>}
            </div>
          ))}
          {!indo && <p className="muted" style={{ fontSize: 14, marginBottom: 0 }}>Pode fechar esta página. Para o Saúde Completa, a importação leva por volta de um minuto.</p>}
        </section>}
      </div>
    </main>
  )
}
