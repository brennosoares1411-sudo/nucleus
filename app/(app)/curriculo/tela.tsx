'use client'
// Currículo: Vagas (cola a vaga e sai o currículo dela), Base (os fatos) e Certificados (a pasta do Drive).
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, FileDown, FileText, FolderSync, Upload } from 'lucide-react'
import { dma, useRodar } from '../mundo-comum'
import { PaginaMundo, css } from '../mundo-novo'
import { baseVazia, ESTADOS, semAcento, versaoGeral, type Analise, type Base, type Certificado, type EstadoVaga, type Versao } from '@/lib/curriculo'
import { docx, folhaCurriculo, nomeDoArquivo, pdf } from '@/lib/curriculo-doc'
import { criarVaga } from './acoes'
import { DOCX, entregar } from './arquivo'
import { EditorBase, Importar } from './base'
import { Certificados } from './certificados'
import { TelaVaga } from './vaga'
import './curriculo.css'

export type Aba = 'vagas' | 'base' | 'certificados'
export type Vaga = { id: string; cargo: string; empresa: string; link: string | null; texto: string; estado: EstadoVaga; enviada_em: string | null; analise: Analise | null; versao: Versao | null; criado_em: string }
const COR: Record<EstadoVaga, string> = { montando: 'var(--linha)', enviada: '#5b8cff', entrevista: '#ffb51f', proposta: '#34d27f', encerrada: 'var(--linha)' }

export function TelaCurriculo({ pronto, hoje, base: salva, pasta, lidaEm, leitura, google, certs, vagas, abrir, abaInicial }: {
  pronto: boolean; hoje: string; base: Base; pasta: string | null; lidaEm: string | null; leitura: boolean; google: string | null; certs: Certificado[]; vagas: Vaga[]; abrir: string | null; abaInicial: Aba
}) {
  const router = useRouter()
  const { ocupado, rodar, avisar } = useRodar()
  // A base vive aqui: importar, editar e trocar de aba enxergam sempre a mesma, sem esperar o servidor.
  const [base, setBase] = useState(salva), [importada, setImportada] = useState(0)
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [busca, setBusca] = useState('')
  const [aberta, setAberta] = useState(abrir)
  const [montar, setMontar] = useState<string | null>(null) // vaga recém-criada: começa a análise sozinha
  const [importar, setImportar] = useState(false)
  const [texto, setTexto] = useState(''), [link, setLink] = useState('')
  const certos = useMemo(() => certs.filter(c => c.estado === 'certo'), [certs])
  const vazia = baseVazia(base), q = semAcento(busca)
  const vaga = vagas.find(v => v.id === aberta)
  const lista = vagas.filter(v => !q || semAcento(`${v.cargo} ${v.empresa} ${v.texto}`).includes(q))
  const mudar = (a: Aba) => { setAba(a); setAberta(null); setBusca(''); scrollTo({ top: 0 }) }
  const geral = async (tipo: 'pdf' | 'docx') => {
    if (vazia) return avisar('Preencha a base antes.')
    const l = folhaCurriculo(base, versaoGeral(base, certos), certos), nome = nomeDoArquivo(['CV', base.perfil.nome], tipo)
    try { await (tipo === 'pdf' ? entregar((await pdf(l, nome)).dados, nome, 'application/pdf') : entregar(docx(l), nome, DOCX)) } catch { avisar('Não deu para gerar o arquivo.') }
  }
  const comecar = () => { let id = ''; rodar(async () => { const r = await criarVaga({ texto, link }); id = r.id ?? ''; return r }, undefined, () => { setTexto(''); setLink(''); setMontar(id); setAberta(id); router.refresh(); scrollTo({ top: 0 }) }) }

  return (
    <PaginaMundo titulo="Currículo" dica={aba === 'certificados' ? 'Procurar nos certificados' : 'Procurar nas vagas'} busca={busca} setBusca={v => { setBusca(v); if (v && aba === 'base') setAba('vagas'); if (v) setAberta(null) }}
      menu={[
        { nome: 'Currículo geral em PDF', icone: FileDown, onClick: () => void geral('pdf') },
        { nome: 'Currículo geral em Word', icone: FileText, onClick: () => void geral('docx') },
        { nome: 'Importar currículo', icone: Upload, onClick: () => setImportar(true) },
        { nome: 'Pasta de certificados', icone: FolderSync, onClick: () => mudar('certificados') },
      ]}
      abas={[{ id: 'vagas', nome: 'Vagas' }, { id: 'base', nome: 'Base' }, { id: 'certificados', nome: 'Certificados' }]} aba={aba} mudar={mudar}
      painel={importar && <Importar tem={!vazia} fechar={() => setImportar(false)} pronto={b => { setBase(b); setImportada(n => n + 1); setImportar(false); mudar('base') }} />}>
      <div className="cv" />
      {!pronto && <p className="mn-nada">Falta rodar a migração <b>0059_curriculo.sql</b> no Supabase para o Currículo funcionar.</p>}

      {pronto && aba === 'vagas' && aberta && !vaga && <p className="mn-nada">Abrindo a vaga…</p>}
      {pronto && aba === 'vagas' && vaga && <TelaVaga key={vaga.id} vaga={vaga} base={base} setBase={setBase} certs={certos} hoje={hoje} comecar={montar === vaga.id} comecou={() => setMontar(null)} voltar={() => setAberta(null)} />}

      {pronto && aba === 'vagas' && !aberta && <>
        {vazia ? <section className="cv-colar"><div><h2 className="titulo">Primeiro, a sua base</h2><p>Importe o currículo que você já tem. Ele vira a lista de fatos de onde saem todas as versões.</p>
          <div className="mn-chs"><button className="mn-bt" onClick={() => setImportar(true)}><Upload />Importar currículo</button><button className="mn-bt v" onClick={() => mudar('base')}>Preencher à mão</button></div></div></section>
          : !q && <form className="cv-colar" onSubmit={e => { e.preventDefault(); comecar() }}>
            <div><h2 className="titulo">Cole a vaga</h2><p>O texto inteiro, com requisitos e atividades. Seu nome e contato não vão ao Gemini.</p></div>
            <textarea aria-label="Texto da vaga" value={texto} onChange={e => setTexto(e.target.value)} rows={7} maxLength={20000} placeholder="Coordenador de Projetos. Requisitos: …" />
            <footer><input type="url" aria-label="Link da vaga (opcional)" value={link} onChange={e => setLink(e.target.value)} placeholder="Link da vaga (opcional)" /><button className="mn-bt" disabled={ocupado || texto.trim().length < 60}>Comparar com a minha base<ArrowRight /></button></footer>
          </form>}
        {vagas.length > 0 && <section className="cv-vagas"><h2>{q ? 'Encontradas' : 'Suas vagas'}</h2>
          {lista.map(v => { const n = v.analise?.requisitos ?? [], sim = n.filter(r => r.situacao === 'comprova').length
            return <button key={v.id} onClick={() => { setAberta(v.id); scrollTo({ top: 0 }) }}>
              <span><b>{v.cargo || 'Vaga sem nome'}</b><small>{[v.empresa, v.enviada_em ? `enviada em ${dma(v.enviada_em)}` : `criada em ${dma(v.criado_em.slice(0, 10))}`].filter(Boolean).join(', ')}</small></span>
              {n.length > 0 && <span className="cv-prova"><b>{sim} de {n.length}</b><small>requisitos comprovados</small></span>}
              <em style={css({ '--e': COR[v.estado] })}>{ESTADOS[v.estado]}</em></button> })}
          {!lista.length && <p className="mn-nada">Nenhuma vaga com “{busca}”.</p>}</section>}
      </>}

      {pronto && aba === 'base' && <EditorBase key={importada} b={base} setB={setBase} importar={() => setImportar(true)} />}
      {pronto && aba === 'certificados' && <Certificados certs={certs} pasta={pasta} lidaEm={lidaEm} leitura={leitura} google={google} busca={q} />}
    </PaginaMundo>
  )
}
