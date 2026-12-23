'use client'
// Certificados: lê a pasta do Drive, extrai os dados no aparelho e pede a sua conferência. Só os conferidos entram nos currículos.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ExternalLink, FolderSync, RefreshCw } from 'lucide-react'
import { dma, useRodar } from '../mundo-comum'
import { Dobrado } from '../mundo-novo'
import { hojeSP } from '@/lib/linguagem'
import { lerCertificado, repetidos, semAcento, type Certificado } from '@/lib/curriculo'
import { definirPasta, estadoDosCertificados, guardarLidos, lerPasta, salvarCertificado, type DadosCertificado } from './acoes'
import { textoDoPdf } from './arquivo'

export function Certificados({ certs, pasta, lidaEm, leitura, google, busca }: { certs: Certificado[]; pasta: string | null; lidaEm: string | null; leitura: boolean; google: string | null; busca: string }) {
  const router = useRouter()
  const { ocupado, rodar, avisar } = useRodar()
  const [link, setLink] = useState(''), [trocar, setTrocar] = useState(false)
  const [lendo, setLendo] = useState<{ n: number; de: number } | null>(null)
  const parar = useRef(false), rodando = useRef(false)
  useEffect(() => { parar.current = false; return () => { parar.current = true } }, [])

  const passa = (c: Certificado) => !busca || semAcento(`${c.titulo} ${c.instituicao} ${c.arquivo} ${c.pasta}`).includes(busca)
  const novos = certs.filter(c => c.estado === 'novo' && !c.sumiu)
  const conferir = certs.filter(c => c.estado === 'conferir' && passa(c)), certos = certs.filter(c => c.estado === 'certo' && passa(c)), fora = certs.filter(c => c.estado === 'fora' && passa(c))
  const dup = useMemo(() => repetidos([...certs.filter(c => c.estado === 'certo'), ...certs.filter(c => c.estado === 'conferir')]), [certs])
  const completos = conferir.filter(c => c.titulo && c.instituicao && c.data && !dup.has(c.id))
  const vazios = conferir.filter(c => !c.instituicao && !c.data && c.mime === 'application/pdf' && !c.sumiu)
  const horas = certos.reduce((s, c) => s + (c.horas ?? 0), 0)

  /** Baixa e lê os "novos", três por vez; guarda de seis em seis, então dá para sair e continuar depois. */
  const lerNovos = async (l: Certificado[]) => {
    if (rodando.current || !l.length) return
    rodando.current = true; setLendo({ n: 0, de: l.length })
    const hoje = hojeSP().data; let feitos = 0, falhas = 0, i = 0, lote: DadosCertificado[] = []
    const guardar = async () => { const x = lote; lote = []; if (x.length) { const r = await guardarLidos(x); if (r.erro) throw new Error(r.erro) } }
    const operario = async () => {
      while (i < l.length && !parar.current) {
        const c = l[i++]
        try {
          let t = ''
          if (c.mime === 'application/pdf') {
            const r = await fetch(`/api/curriculo/arquivo/${c.id}`)
            if (!r.ok) throw new Error()
            const dados = await r.arrayBuffer()
            t = await textoDoPdf(dados).catch(e => { if (/Password|InvalidPDF/.test(e?.name)) return ''; throw e }) // com senha ou quebrado: fica o nome do arquivo
          }
          lote.push({ id: c.id, ...lerCertificado(c.arquivo, t, hoje) })
        } catch { falhas++ }
        setLendo({ n: ++feitos, de: l.length })
        if (lote.length >= 6) await guardar()
      }
    }
    try { await Promise.all([operario(), operario(), operario()]); await guardar() } catch (e) { avisar((e as Error).message) }
    rodando.current = false
    if (!parar.current) { setLendo(null); if (falhas) avisar(`${falhas} ${falhas === 1 ? 'arquivo não abriu' : 'arquivos não abriram'}. Toque em "Ler o que falta" para tentar de novo.`) }
    router.refresh()
  }
  // Chegou arquivo novo na lista (depois de ler a pasta): começa a leitura sozinha, uma vez por leitura da pasta.
  const auto = useRef(false)
  useEffect(() => { if (auto.current && novos.length) { auto.current = false; void lerNovos(novos) } })
  const buscar = () => { let n = 0; rodar(async () => { const r = await lerPasta(); n = r.novos ?? 0; return r }, undefined, () => { auto.current = true; avisar(n ? `${n} ${n === 1 ? 'arquivo novo' : 'arquivos novos'} na pasta.` : 'Nenhum arquivo novo na pasta.'); router.refresh() }) }

  return <div className="cv-certs">
    {google === 'erro' && !leitura && <p className="mn-nada">O Google não liberou a leitura. Tente de novo e marque a caixa do Drive na tela do Google.</p>}
    {!leitura ? <section className="cv-colar"><div><h2 className="titulo">Ligue a sua pasta</h2><p>O Google só tem permissão de leitura para o Drive inteiro. O Nucleus consulta apenas a pasta que você escolher e não muda nada nela.</p>
      <a className="mn-bt" href="/api/drive/conectar?para=curriculo">Autorizar no Google</a><p>Se aparecer &quot;app não verificado&quot;, toque em Avançado e continue.</p></div></section>
      : !pasta || trocar ? <form className="cv-colar" onSubmit={e => { e.preventDefault(); rodar(() => definirPasta(link), undefined, () => { setTrocar(false); setLink(''); buscar() }) }}>
        <div><h2 className="titulo">Qual é a pasta?</h2><p>Abra a pasta no Drive, copie o endereço e cole aqui. As subpastas entram junto.</p></div>
        <footer><input required aria-label="Link da pasta" value={link} onChange={e => setLink(e.target.value)} placeholder="https://drive.google.com/drive/folders/…" /><button className="mn-bt" disabled={ocupado}>Ler a pasta</button>{pasta && <button type="button" className="mn-bt v" onClick={() => setTrocar(false)}>Cancelar</button>}</footer></form>
      : <div className="cv-barra"><p>{certos.length} {certos.length === 1 ? 'conferido' : 'conferidos'}{horas > 0 && `, ${Math.round(horas).toLocaleString('pt-BR')} horas`}. {lidaEm ? `Pasta lida em ${dma(new Date(lidaEm).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }))}.` : 'Pasta ainda não lida.'}</p>
        <div className="mn-chs"><button className="mn-bt" disabled={ocupado || Boolean(lendo)} onClick={buscar}><RefreshCw />{ocupado ? 'Olhando a pasta…' : 'Procurar novos'}</button><button className="mn-bt s" onClick={() => setTrocar(true)}><FolderSync />Trocar pasta</button></div></div>}
    {lendo && <div className="cv-lendo" role="status"><p>Lendo {lendo.n} de {lendo.de}. Pode sair daqui: o que já foi lido fica guardado.</p><progress max={lendo.de} value={lendo.n} /></div>}
    {!lendo && leitura && novos.length > 0 && !ocupado && <p className="mn-nada">{novos.length} {novos.length === 1 ? 'arquivo ainda não foi lido' : 'arquivos ainda não foram lidos'}. <button className="mn-lnk" onClick={() => void lerNovos(novos)}>Ler o que falta</button></p>}

    {conferir.length > 0 && <section><div className="mn-volta"><h2>Para conferir<small>{conferir.length}</small></h2>
      {completos.length > 1 && <button className="mn-bt s" disabled={ocupado} onClick={() => { if (confirm(`Marcar ${completos.length} certificados completos como certos, sem olhar um por um?`)) rodar(() => estadoDosCertificados(completos.map(c => c.id), 'certo'), 'Marcados como certos.') }}><Check />Aceitar os {completos.length} completos</button>}</div>
      <p className="mn-sv">Os dados saíram do texto do arquivo. Só os conferidos entram nos currículos.</p>
      {vazios.length > 0 && !lendo && leitura && <p className="mn-nada">{vazios.length} {vazios.length === 1 ? 'veio' : 'vieram'} sem instituição e sem data. <button className="mn-lnk" disabled={ocupado} onClick={() => rodar(() => estadoDosCertificados(vazios.map(c => c.id), 'novo'), undefined, () => void lerNovos(vazios))}>Ler de novo</button></p>}
      {conferir.map(c => <Ficha key={c.id} c={c} igual={dup.has(c.id)} />)}</section>}
    {certos.length > 0 && <section><div className="mn-volta"><h2>Conferidos<small>{certos.length}</small></h2></div>
      {certos.map(c => <Ficha key={c.id} c={c} fechada igual={dup.has(c.id)} />)}</section>}
    {fora.length > 0 && <Dobrado titulo="Fora do currículo" sub={fora.length}>{fora.map(c => <div key={c.id} className="cv-fora"><span>{c.titulo || c.arquivo}<small>{c.arquivo}</small></span><button className="mn-lnk" disabled={ocupado} onClick={() => rodar(() => estadoDosCertificados([c.id], 'conferir'))}>Trazer de volta</button></div>)}</Dobrado>}
    {busca && !conferir.length && !certos.length && !fora.length && <p className="mn-nada">Nenhum certificado com essa busca.</p>}
  </div>
}

function Ficha({ c, fechada, igual }: { c: Certificado; fechada?: boolean; igual?: boolean }) {
  const { ocupado, rodar } = useRodar()
  const [aberta, setAberta] = useState(!fechada)
  const [d, setD] = useState({ titulo: c.titulo, instituicao: c.instituicao, data: c.data ?? '', horas: c.horas == null ? '' : String(c.horas) })
  const abrir = <a className="mn-lnk" href={`https://drive.google.com/file/d/${c.drive_id}/view`} target="_blank" rel="noreferrer">Abrir arquivo <ExternalLink size={14} /></a>
  const avisos = [igual && 'Parece repetido: há outro igual.', c.sumiu && 'Não está mais na pasta.'].filter(Boolean).join(' ')
  if (!aberta) return <div className="cv-linha"><span><b>{c.titulo}</b><small>{[c.instituicao, c.data && dma(c.data), c.horas && `${c.horas} h`].filter(Boolean).join(', ')}</small>{avisos && <small className="cv-erro">{avisos}</small>}</span>{abrir}<button className="mn-lnk" onClick={() => setAberta(true)}>Editar</button></div>
  return <form className="cv-ficha" onSubmit={e => { e.preventDefault(); rodar(() => salvarCertificado({ id: c.id, titulo: d.titulo, instituicao: d.instituicao, data: d.data || null, horas: Number(d.horas.replace(',', '.')) || null }), undefined, () => setAberta(false)) }}>
    <label className="t">Nome<input required value={d.titulo} maxLength={300} onChange={e => setD({ ...d, titulo: e.target.value })} /></label>
    <label className="i">Instituição<input value={d.instituicao} maxLength={200} onChange={e => setD({ ...d, instituicao: e.target.value })} /></label>
    <label>Data<input type="date" value={d.data} onChange={e => setD({ ...d, data: e.target.value })} /></label>
    <label>Horas<input inputMode="decimal" value={d.horas} onChange={e => setD({ ...d, horas: e.target.value })} /></label>
    <footer><small>{[c.pasta, c.arquivo].filter(Boolean).join(' / ')}</small>{avisos && <small className="cv-erro">{avisos}</small>}
      <div className="mn-chs">{abrir}<button type="button" className="mn-lnk" disabled={ocupado} onClick={() => rodar(() => estadoDosCertificados([c.id], 'fora'), 'Fora do currículo.')}>Não usar</button><button className="mn-bt" disabled={ocupado}><Check />Certo</button></div></footer></form>
}
