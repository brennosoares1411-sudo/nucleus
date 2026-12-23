'use client'
// A base: os fatos do currículo. Salva sozinha um instante depois de você parar de escrever.
import { useEffect, useRef, useState } from 'react'
import { Plus, Upload, X } from 'lucide-react'
import { Campo, Dialogo, useRodar } from '../mundo-comum'
import { baseVazia, lerBase, novoId, semContato, type Base, type Ponto } from '@/lib/curriculo'
import { organizarTexto, salvarBase } from './acoes'
import { textoDoArquivo } from './arquivo'

/** Campo de texto que cresce com o que está escrito. */
export function Cresce({ valor, mudar, rotulo, classe, sair, dica }: { valor: string; mudar: (v: string) => void; rotulo: string; classe?: string; sair?: () => void; dica?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current!, ajustar = () => { el.style.height = '0'; el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px` }
    ajustar(); let w = el.clientWidth
    const o = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; ajustar() } }); o.observe(el); return () => o.disconnect()
  }, [valor])
  return <textarea ref={ref} className={`cv-cresce ${classe ?? ''}`} rows={1} aria-label={rotulo} placeholder={dica} value={valor} onChange={e => mudar(e.target.value.replace(/\n/g, ' '))} onBlur={sair} />
}

export function EditorBase({ b, setB, importar }: { b: Base; setB: (b: Base) => void; importar: () => void }) {
  const [estado, setEstado] = useState<'salvo' | 'salvando' | string>('salvo')
  const sujo = useRef<Base | null>(null), fila = useRef(Promise.resolve())
  const gravar = () => {
    const x = sujo.current; if (!x) return
    sujo.current = null; setEstado('salvando')
    fila.current = fila.current.then(async () => { const r = await salvarBase(x).catch(() => ({ erro: 'Sem conexão: não salvou.' })); if (r.erro) { sujo.current ??= x; setEstado(r.erro) } else if (!sujo.current) setEstado('salvo') })
  }
  const g = useRef(gravar); g.current = gravar
  useEffect(() => { if (!sujo.current) return; const t = setTimeout(() => g.current(), 900); return () => clearTimeout(t) }, [b])
  useEffect(() => () => g.current(), [])
  const mudar = (x: Partial<Base>) => { const n = { ...b, ...x }; sujo.current = n; setEstado('salvando'); setB(n) }
  const perfil = (k: keyof Base['perfil'], rotulo: string, tipo = 'text') => <Campo nome={rotulo}><input type={tipo} value={b.perfil[k]} maxLength={200} onChange={e => mudar({ perfil: { ...b.perfil, [k]: e.target.value } })} /></Campo>
  const datas = (x: { inicio: string; fim: string }, por: (d: { inicio?: string; fim?: string }) => void, vazio: string) => <div className="cv-datas">
    <Campo nome="Início"><Mes valor={x.inicio} mudar={inicio => por({ inicio })} /></Campo><Campo nome={vazio}><Mes valor={x.fim} mudar={fim => por({ fim })} /></Campo></div>
  const troca = <T extends { id: string }>(l: T[], id: string, d: Partial<T>) => l.map(i => i.id === id ? { ...i, ...d } : i)
  const falhou = estado !== 'salvo' && estado !== 'salvando'

  return <div className="cv-base">
    <p className="cv-salvo" role="status">{estado === 'salvo' ? 'Tudo salvo.' : estado === 'salvando' ? 'Salvando…' : estado}{falhou && <button className="mn-lnk" onClick={gravar}>Tentar de novo</button>}</p>
    {baseVazia(b) && <p className="mn-nada">Você pode preencher aqui ou <button className="mn-lnk" onClick={importar}>importar o currículo que já tem</button>.</p>}
    <section><h2>Você</h2><p className="mn-sv">Só aparece no arquivo final. Nada desta parte vai ao Gemini, fora o título.</p>
      <div className="cv-campos">{perfil('nome', 'Nome')}{perfil('titulo', 'Título profissional')}{perfil('telefone', 'Telefone', 'tel')}{perfil('email', 'E-mail', 'email')}{perfil('cidade', 'Cidade')}{perfil('linkedin', 'LinkedIn')}</div></section>
    <section><h2>Resumo</h2><Cresce rotulo="Resumo" valor={b.resumo} mudar={resumo => mudar({ resumo })} dica="Três ou quatro frases sobre o que você faz." /></section>
    <section><h2>Experiências</h2><p className="mn-sv">Escreva o que você fez e o resultado, com número quando houver: quantos projetos, pessoas ou horas.</p>
      {b.experiencias.map(e => { const por = (d: Partial<typeof e>) => mudar({ experiencias: troca(b.experiencias, e.id, d) })
        return <article key={e.id}>
          <div className="cv-campos"><Campo nome="Cargo"><input value={e.cargo} maxLength={300} onChange={x => por({ cargo: x.target.value })} /></Campo><Campo nome="Empresa"><input value={e.empresa} maxLength={300} onChange={x => por({ empresa: x.target.value })} /></Campo></div>
          {datas(e, por, 'Fim (vazio = atual)')}
          <Pontos l={e.pontos} tipo="p" nome="ponto" mudar={pontos => por({ pontos })} />
          <button className="mn-lnk" onClick={() => { if (confirm(`Tirar "${e.cargo || 'esta experiência'}" da base?`)) mudar({ experiencias: b.experiencias.filter(i => i.id !== e.id) }) }}>Tirar experiência</button></article> })}
      <button className="mn-bt s" onClick={() => mudar({ experiencias: [{ id: novoId('e'), cargo: '', empresa: '', inicio: '', fim: '', pontos: [] }, ...b.experiencias] })}><Plus />Experiência</button></section>
    <section><h2>Formação</h2>
      {b.formacao.map(f => { const por = (d: Partial<typeof f>) => mudar({ formacao: troca(b.formacao, f.id, d) })
        return <article key={f.id}><div className="cv-campos"><Campo nome="Curso"><input value={f.curso} maxLength={300} onChange={x => por({ curso: x.target.value })} /></Campo><Campo nome="Instituição"><input value={f.instituicao} maxLength={300} onChange={x => por({ instituicao: x.target.value })} /></Campo></div>
          {datas(f, por, 'Conclusão')}<button className="mn-lnk" onClick={() => { if (confirm(`Tirar "${f.curso || 'esta formação'}" da base?`)) mudar({ formacao: b.formacao.filter(i => i.id !== f.id) }) }}>Tirar formação</button></article> })}
      <button className="mn-bt s" onClick={() => mudar({ formacao: [...b.formacao, { id: novoId('f'), curso: '', instituicao: '', inicio: '', fim: '' }] })}><Plus />Formação</button></section>
    <section><h2>Habilidades</h2><Pontos l={b.habilidades} tipo="h" nome="habilidade" mudar={habilidades => mudar({ habilidades })} /></section>
    <section><h2>Idiomas</h2><Pontos l={b.idiomas} tipo="i" nome="idioma" mudar={idiomas => mudar({ idiomas })} /></section>
    <section><h2>Publicações</h2><Pontos l={b.publicacoes} tipo="b" nome="publicação" mudar={publicacoes => mudar({ publicacoes })} /></section>
  </div>
}

/** AAAA-MM ou só o ano, escrito como mm/aaaa: o seletor de mês não existe no Firefox nem no Safari do Mac. */
function Mes({ valor, mudar }: { valor: string; mudar: (v: string) => void }) {
  const mostrar = (v: string) => v.length === 7 ? `${v.slice(5)}/${v.slice(0, 4)}` : v
  const [t, setT] = useState(mostrar(valor)), [ruim, setRuim] = useState(false)
  const sair = () => {
    const m = t.trim().match(/^(?:(\d{1,2})\s*[/.-]\s*)?((?:19|20)\d{2})$/), bom = !t.trim() || (m && (!m[1] || (+m[1] >= 1 && +m[1] <= 12)))
    setRuim(!bom); if (!bom) return
    const v = m ? (m[1] ? `${m[2]}-${m[1].padStart(2, '0')}` : m[2]) : ''
    setT(mostrar(v)); if (v !== valor) mudar(v)
  }
  return <><input value={t} placeholder="mm/aaaa" maxLength={9} aria-invalid={ruim} onChange={e => setT(e.target.value)} onBlur={sair} />{ruim && <small className="cv-erro">Use mm/aaaa ou só o ano.</small>}</>
}

function Pontos({ l, tipo, nome, mudar }: { l: Ponto[]; tipo: 'p' | 'h' | 'i' | 'b'; nome: string; mudar: (l: Ponto[]) => void }) {
  const caixa = useRef<HTMLDivElement>(null)
  const novo = () => { mudar([...l, { id: novoId(tipo), texto: '' }]); setTimeout(() => caixa.current?.querySelector<HTMLTextAreaElement>('div:last-of-type > textarea')?.focus(), 30) }
  return <div className={`cv-pontos${tipo === 'h' || tipo === 'i' ? ' curtos' : ''}`} ref={caixa}>
    {l.map(p => <div key={p.id}><Cresce rotulo={nome} valor={p.texto} mudar={texto => mudar(l.map(i => i.id === p.id ? { ...i, texto } : i))} /><button className="mn-x" aria-label={`Tirar ${nome}`} onClick={() => mudar(l.filter(i => i.id !== p.id))}><X size={18} /></button></div>)}
    <button className="mn-lnk" onClick={novo}>+ {nome}</button></div>
}

/** PDF, Word ou texto → base. Um .json salvo antes entra direto; o resto o Gemini organiza, já sem nome e contato. */
export function Importar({ tem, fechar, pronto }: { tem: boolean; fechar: () => void; pronto: (b: Base) => void }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [t, setT] = useState(''), [proposta, setProposta] = useState<Base | null>(null), [lendo, setLendo] = useState(false)
  const organizar = async (cv: string) => {
    setLendo(true)
    try {
      const linhas = cv.split('\n').map(l => l.trim()).filter(Boolean), nome = linhas[0] && linhas[0].length < 70 && !/\d|@/.test(linhas[0]) ? linhas[0] : ''
      const r = await organizarTexto(semContato(cv, nome), nome)
      if (!r.base) return avisar(r.erro ?? 'Não deu para ler o currículo.')
      setProposta({ ...r.base, perfil: { ...r.base.perfil, nome, email: cv.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/)?.[0] ?? '', telefone: cv.match(/\(?\b\d{2}\)?\s*9?\d{4}[-\s]\d{4}\b/)?.[0] ?? '', linkedin: cv.match(/linkedin\.com\/in\/[\w-]+/i)?.[0] ?? '' } })
    } finally { setLendo(false) }
  }
  const abrir = async (f: File) => {
    try {
      const s = await textoDoArquivo(f)
      if (!/\.json$/i.test(f.name)) { setT(s); return void organizar(s) }
      const b = lerBase(JSON.parse(s)); if (baseVazia(b)) throw new Error('Esse arquivo não tem uma base de currículo.')
      setProposta(b)
    } catch (e) { avisar(e instanceof SyntaxError ? 'Esse arquivo .json está com erro.' : (e as Error).message || 'O arquivo não abriu.') }
  }
  return <Dialogo titulo="Importar currículo" fechar={fechar}>
    {!proposta ? <div className="cv-imp">
      <p>Escolha um PDF, Word ou o arquivo .json da base. O Gemini separa o texto em experiências e formação; nome, telefone, e-mail e links ficam no aparelho.</p>
      <label className="mn-bt s">{lendo ? 'Lendo…' : 'Escolher arquivo'}<input type="file" hidden disabled={lendo} accept=".pdf,.docx,.json,.txt" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void abrir(f) }} /></label>
      <Campo nome="Ou cole o texto"><textarea rows={7} value={t} onChange={e => setT(e.target.value)} /></Campo>
      <button className="mn-bt" disabled={lendo || t.trim().length < 80} onClick={() => void organizar(t)}>{lendo ? 'Organizando…' : 'Organizar o texto'}</button></div>
    : <div className="cv-imp"><p>Encontrei {proposta.experiencias.length} experiências, {proposta.formacao.length} formações e {proposta.habilidades.length} habilidades.</p>
      <ul>{proposta.experiencias.map(e => <li key={e.id}><b>{e.cargo}</b>, {e.empresa} ({e.pontos.length} pontos)</li>)}{proposta.formacao.map(f => <li key={f.id}>{f.curso}, {f.instituicao}</li>)}</ul>
      {tem && <p><b>Isto substitui a base que você já tem.</b> As vagas e os certificados continuam.</p>}
      <div className="mn-chs"><button className="mn-bt" disabled={ocupado} onClick={() => rodar(() => salvarBase(proposta), 'Base salva. Confira os detalhes.', () => pronto(proposta))}>{tem ? 'Substituir a base' : 'Usar esta base'}</button><button className="mn-bt s" onClick={() => setProposta(null)}>Voltar</button></div></div>}
  </Dialogo>
}
