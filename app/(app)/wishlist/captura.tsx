'use client'
// Wishlist, lojas que bloqueiam: print lido pelo Gemini, Atalho do Compartilhar e comparar preços pelo nome.
import { useEffect, useRef, useState } from 'react'
import { Check, Copy, ImageUp, Search } from 'lucide-react'
import { Dialogo, brl, useRodar } from '../mundo-comum'
import { prepararFoto } from '../guarda-roupa/dialogos'
import { comparar, lerPrint, salvarLoja, type LidoDoPrint } from './acoes'
import type { Oferta } from '@/lib/comparar'
import './captura.css'

/** Reduz o print para no máx. 1600 px (vai menos coisa ao Gemini) e recorta a foto do produto. */
async function prepararPrint(arquivo: Blob) {
  const bmp = await createImageBitmap(arquivo)
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const recortar = async (b: NonNullable<LidoDoPrint['foto']>) => {
    const [y0, x0, y1, x1] = b.map(n => n / 1000)
    const r = document.createElement('canvas'), w = (x1 - x0) * bmp.width, h = (y1 - y0) * bmp.height
    r.width = Math.round(w); r.height = Math.round(h)
    r.getContext('2d')!.drawImage(bmp, x0 * bmp.width, y0 * bmp.height, w, h, 0, 0, r.width, r.height)
    const blob = await new Promise<Blob | null>(ok => r.toBlob(ok, 'image/jpeg', .9))
    return blob ? prepararFoto(blob) : null
  }
  return { dataUrl: c.toDataURL('image/jpeg', .85), recortar }
}

/** Soltar, colar (Ctrl V) ou escolher o print. Devolve o que a IA leu e a foto recortada. */
export function LerPrint({ aoLer }: { aoLer: (r: LidoDoPrint & { fotoRecortada: string | null }) => void }) {
  const { avisar } = useRodar()
  const [estado, setEstado] = useState<'' | 'lendo' | 'lido'>('')
  const [sobre, setSobre] = useState(false)
  const [previa, setPrevia] = useState<string | null>(null)
  const ler = async (arquivo: Blob | null | undefined) => {
    if (!arquivo || !arquivo.type.startsWith('image/')) return
    setEstado('lendo')
    try {
      const p = await prepararPrint(arquivo)
      setPrevia(p.dataUrl)
      const r = await lerPrint(p.dataUrl)
      if (r.erro) { setEstado(''); return avisar(r.erro) }
      const lido = r as LidoDoPrint
      const fotoRecortada = lido.foto ? await p.recortar(lido.foto).catch(() => null) : null
      aoLer({ ...lido, fotoRecortada })
      setEstado('lido')
    } catch { setEstado(''); avisar('Não consegui abrir essa imagem.') }
  }
  const lerRef = useRef(ler); lerRef.current = ler
  useEffect(() => {
    const colar = (e: ClipboardEvent) => { const f = [...e.clipboardData?.files ?? []].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); lerRef.current(f) } }
    window.addEventListener('paste', colar)
    return () => window.removeEventListener('paste', colar)
  }, [])
  return (
    <label className={`wc-drop${sobre ? ' wc-sobre' : ''}${estado === 'lendo' ? ' wc-lendo' : ''}`}
      onDragOver={e => { e.preventDefault(); setSobre(true) }} onDragLeave={() => setSobre(false)}
      onDrop={e => { e.preventDefault(); setSobre(false); ler(e.dataTransfer.files[0]) }}>
      {previa ? <span className="wc-previa"><img src={previa} alt="Print enviado" /><i className="wc-scan" /></span> : <ImageUp size={22} />}
      <span><b>{estado === 'lendo' ? 'Lendo o print…' : estado === 'lido' ? <>Lido pela IA <em className="wc-ia">IA</em> · confira abaixo</> : 'Print da loja'}</b>
        <small>{estado ? 'Só o print vai ao Gemini.' : 'Solte aqui, cole (Ctrl V) ou toque para escolher. O Gemini lê nome, preço e loja.'}</small></span>
      <input type="file" accept="image/*" hidden onChange={e => { ler(e.target.files?.[0]); e.target.value = '' }} />
    </label>
  )
}

/** Procura o item pelo nome no Zoom e no Buscapé (só o nome sai do Nucleus). */
export function Comparar({ desejoId, nome, atual }: { desejoId: string; nome: string; atual: number | null }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [termo, setTermo] = useState(nome)
  const [r, setR] = useState<{ ofertas: Oferta[]; falhas: string[] } | null>(null)
  const [buscando, setBuscando] = useState(false)
  const [guardadas, setGuardadas] = useState<string[]>([])
  const buscar = async () => {
    setBuscando(true)
    const x = await comparar(termo)
    setBuscando(false)
    if (x.erro) return avisar(x.erro)
    setR({ ofertas: x.ofertas ?? [], falhas: x.falhas ?? [] })
  }
  const menor = r?.ofertas[0]
  return (
    <div className="mu-bloco wc-comparar">
      <div className="mu-rot">Comparar preços<small>Zoom e Buscapé, pelo nome</small></div>
      <form className="wc-busca" onSubmit={e => { e.preventDefault(); buscar() }}>
        <input className="mu-in" value={termo} onChange={e => setTermo(e.target.value)} aria-label="Nome para procurar" />
        <button className="botao secundario" disabled={buscando || !termo.trim()}><Search size={15} />{buscando ? 'Procurando…' : r ? 'De novo' : 'Procurar'}</button>
      </form>
      {menor && atual != null && <p className="wc-resumo">{menor.preco < atual ? <>Achei <b>{brl(menor.preco)}</b>: <b className="wc-verde">{brl(atual - menor.preco)} a menos</b> que o seu menor preço.</> : <>Nada abaixo de {brl(atual)} agora.</>}</p>}
      {r && !r.ofertas.length && <p className="mu-suave">Nenhuma oferta parecida{r.falhas.length ? ` (${r.falhas.join('; ')})` : ''}. Tente um nome mais curto, com marca e modelo.</p>}
      {r && r.ofertas.length > 0 && <div className="wc-ofertas">{r.ofertas.map((o, k) => <div key={o.link + k} className={`wc-of${k === 0 ? ' wc-melhor' : ''}`}>
        <span className="wc-lg">{(o.loja ?? o.fonte).slice(0, 2)}</span>
        <span className="wc-of-t"><b>{o.loja ?? o.nome}</b>{k === 0 && <em className="wc-selo">menor</em>}<small>{o.loja ? o.nome : ''} · via {o.fonte}</small></span>
        <b className="wc-pr titulo">{brl(o.preco)}</b>
        <span className="wc-of-b"><a className="mu-chip" href={o.link} target="_blank" rel="noreferrer">Abrir</a>
          <button className="mu-chip" disabled={ocupado || guardadas.includes(o.link)} onClick={() => rodar(() => salvarLoja(desejoId, { nome: (o.loja ?? o.fonte).slice(0, 60), link: o.link, preco: String(o.preco).replace('.', ','), favorita: false }), 'Loja guardada: entra na conferência diária', () => setGuardadas(g => [...g, o.link]))}>
            {guardadas.includes(o.link) ? <><Check size={13} />guardada</> : 'Guardar'}</button></span>
      </div>)}</div>}
      {r && r.falhas.length > 0 && r.ofertas.length > 0 && <p className="mu-suave wc-peq">{r.falhas.join(' · ')}</p>}
    </div>
  )
}

/** Código que o Atalho roda na página aberta no Safari: lê nome, preço e foto do que está na tela. */
export const CODIGO_ATALHO = `var q=function(s){var e=document.querySelector(s);return e?(e.getAttribute('content')||e.textContent||'').trim():''};
var nome=q('meta[property="og:title"]')||document.title,preco=q('meta[property="product:price:amount"]')||q('meta[itemprop="price"]')||q('[itemprop="price"]'),img=q('meta[property="og:image"]');
try{document.querySelectorAll('script[type="application/ld+json"]').forEach(function(s){var d=JSON.parse(s.textContent);[].concat(d['@graph']||d).forEach(function(x){if(x&&/Product/.test(x['@type'])){nome=x.name||nome;var o=[].concat(x.offers||[])[0];if(o&&!preco)preco=String(o.price||o.lowPrice||'');var i=[].concat(x.image||[])[0];if(i&&!img)img=i.url||i}})})}catch(e){}
if(!preco){var m=document.body.innerText.match(/R\\$\\s?([\\d.]+,\\d{2})/);if(m)preco=m[1]}
completion(JSON.stringify({url:location.href,nome:nome,preco:preco,imagem:img}));`

export function GuiaAtalho({ fechar }: { fechar: () => void }) {
  const [copiado, setCopiado] = useState(false)
  const origem = typeof location === 'undefined' ? 'https://nucleus-sv1r.vercel.app' : location.origin
  return (
    <Dialogo titulo="Lojas que bloqueiam" fechar={fechar}>
      <p className="wc-intro">O Nucleus não consegue abrir Mercado Livre e Shopee pelo servidor. Você, sim: o Atalho lê o preço na página que <u>você</u> já abriu no Safari, com a sua conexão. A loja não vê um robô.</p>
      <ol className="wc-passos">
        <li><b>Gere a chave</b><span>Em Ajustes › Atalho do iPhone (a mesma dos atalhos Mercado e Diário).</span></li>
        <li><b>No app Atalhos, toque no + e chame de "Guardar na Wishlist"</b><span>Toque no ⓘ e ligue <b>Mostrar na Folha de Compartilhamento</b>; em tipos, deixe só <b>Páginas Web do Safari</b>.</span></li>
        <li><b>Adicione "Executar JavaScript na Página Web"</b><span>Apague o código de exemplo e cole este:</span>
          <pre className="wc-codigo">{CODIGO_ATALHO}</pre>
          <button type="button" className="mu-chip" onClick={() => navigator.clipboard.writeText(CODIGO_ATALHO).then(() => setCopiado(true))}>{copiado ? <><Check size={13} />Copiado</> : <><Copy size={13} />Copiar código</>}</button></li>
        <li><b>Adicione "Obter Conteúdo de URL"</b><span>URL: <code>{origem}/api/atalho/wishlist</code>. Na setinha: Método <b>POST</b>; cabeçalho <code>Authorization</code> = <code>Bearer </code> + a chave; Corpo da Solicitação <b>Arquivo</b> com <b>Resultado do JavaScript</b>.</span></li>
        <li><b>Adicione "Mostrar Notificação"</b><span>com o <b>Conteúdo do URL</b>: aparece “Na Wishlist: Fone Sony · R$ 1.389”.</span></li>
      </ol>
      <p className="mu-suave wc-peq">Na loja: Compartilhar › <b>Guardar na Wishlist</b>. O preço só atualiza quando você compartilha de novo; para acompanhar sozinho, use “Comparar preços” na ficha do item. Se a página não tiver preço legível, mande um print em “+ Item”.</p>
    </Dialogo>
  )
}
