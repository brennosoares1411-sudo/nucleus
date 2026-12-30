'use client'
// Estudos · Ponte do PC (E5): estado, código de ligação, "Como funciona" e os canais do Telegram que viram curso.
// Tudo que fala com a ponte sai do aparelho direto para o seu PC (pelo Tailscale); o banco só guarda o código e o curso montado.
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, RefreshCw, Sparkles } from 'lucide-react'
import { useRodar } from '../../mundo-comum'
import { lotes } from '@/lib/estudos-importar'
import { amostraDeLegendas, montarCurso, PADROES, urlCanais, urlMensagens, type Mensagem, type Padrao, type Ponte } from '@/lib/estudos-ponte'
import { matizDe } from '@/lib/estudos'
import type { Canal } from '../dados'
import { Seta, TopoEstudos } from '../comum'
import { fimImportacao, importarAulas, importarCurso } from '../acoes-importar'
import { registrarCanal, salvarPonte, sugerirPadrao } from '../acoes-ponte'
import { TEXTO_ESTADO, useEstadoPonte } from '../ponte-estado'

const FALTA_0035 = 'Falta rodar a migração 0035_estudos_canais.sql no Supabase.'

export function TelaPonte({ pronto, ponte, canais, cursos }: { pronto: boolean; ponte: Ponte | null; canais: Canal[]; cursos: { id: string; titulo: string; origem: string | null }[] }) {
  const { rodar, ocupado } = useRodar()
  const { estado, saude, testar } = useEstadoPonte(ponte)
  const [codigo, setCodigo] = useState('')
  const [trocar, setTrocar] = useState(!ponte)
  const ligada = estado === 'ligada'

  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos />
      <section className="es-1a es-ponte">
        <div><div className="es-cab" style={{ marginBottom: 6 }}><h1 className="titulo es-h2">{TEXTO_ESTADO[estado]}</h1>{ponte && <button className="btn-t cont" onClick={() => testar(true)} disabled={estado === 'testando'}><RefreshCw size={17} />Testar</button>}</div>
          <p className="muted">{saude ? `${saude.telegram ? 'Telegram conectado' : 'Telegram sem login'}, ${saude.pasta ? 'pasta de arquivos encontrada' : 'sem pasta de arquivos'}${saude.deposito ? `, ${saude.deposito} arquivos no depósito` : ''}.` : 'Os vídeos do Telegram e os PDFs do PC só abrem com a ponte ligada. YouTube, PDFs enviados e notas funcionam sem ela.'}</p></div>
        {!pronto && <p className="es-aviso">{FALTA_0035}</p>}
        <section>
          <h2>Código de ligação</h2>
          {ponte && !trocar ? (
            <p className="es-ponte-cod"><code>{ponte.base}</code> <span className="muted">chave guardada</span>
              <button className="btn-t cont peq" onClick={() => setTrocar(true)}>Trocar</button>
              <button className="btn-t cont peq" onClick={() => confirm('Desligar o Nucleus da ponte? Dá para colar o código de novo depois.') && rodar(() => salvarPonte(''), 'Ponte esquecida')}>Esquecer</button></p>
          ) : (
            <form className="es-ponte-form" onSubmit={e => { e.preventDefault(); rodar(() => salvarPonte(codigo), 'Código guardado', () => { setCodigo(''); setTrocar(false) }) }}>
              <input value={codigo} onChange={e => setCodigo(e.target.value)} placeholder="https://seu-pc.algo.ts.net#chave (aparece na janela da ponte)" autoComplete="off" spellCheck={false} />
              <button className="btn-t peq" disabled={!codigo.trim() || ocupado || !pronto}>Guardar</button>
              {ponte && <button type="button" className="btn-t cont peq" onClick={() => setTrocar(false)}>Cancelar</button>}
            </form>
          )}
          {estado === 'desligada' && <p className="muted">Não achei a ponte agora. O PC está ligado e acordado? Para a ponte ligar sozinha com o Windows, rode uma vez o <b>ligar-automatico.bat</b> na pasta da ponte; sem ele, abra o iniciar.bat. O Tailscale está ligado neste aparelho também? No Chrome, se ele perguntar sobre “dispositivos da rede local”, permita.</p>}
          {estado === 'chave' && <p className="muted">A ponte respondeu, mas a chave não bate (rodou o configurar.bat de novo?). Copie o código que aparece agora na janela da ponte e troque aqui.</p>}
        </section>

        {ligada && ponte ? <Canais ponte={ponte} canais={canais} cursos={cursos} pronto={pronto} />
          : <section id="canais"><h2>Canais do Telegram</h2><p className="muted">Com a ponte ligada, escolha aqui um canal de curso e ele vira um curso no Nucleus.</p></section>}

        <ComoFunciona aberto={!ponte} />
      </section>
    </main>
  )
}

type Previa = { canal: string; titulo: string; msgs: Mensagem[] }

function Canais({ ponte, canais, cursos, pronto }: { ponte: Ponte; canais: Canal[]; cursos: { id: string; titulo: string; origem: string | null }[]; pronto: boolean }) {
  const { avisar } = useRodar()
  const router = useRouter()
  const [lista, setLista] = useState<{ id: string; titulo: string }[] | null>(null)
  const [q, setQ] = useState('')
  const [carregando, setCarregando] = useState<string | null>(null)
  const [previa, setPrevia] = useState<Previa | null>(null)
  const cursoDoCanal = (canal: string) => cursos.find(c => c.origem === `telegram:${canal}`) ?? null
  const pedir = async <T,>(url: string, ms: number) => {
    const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(ms) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error((j as { erro?: string }).erro ?? `A ponte respondeu ${r.status}.`)
    return j as T
  }
  const verCanais = async () => {
    setCarregando('lista')
    try { setLista((await pedir<{ canais: { id: string; titulo: string }[] }>(urlCanais(ponte), 60000)).canais) }
    catch (e) { avisar((e as Error).message) } finally { setCarregando(null) }
  }
  const abrir = async (c: { id: string; titulo: string }) => {
    setCarregando(c.id)
    try { setPrevia({ canal: c.id, titulo: c.titulo, msgs: (await pedir<{ mensagens: Mensagem[] }>(urlMensagens(ponte, c.id), 10 * 60000)).mensagens }) }
    catch (e) { avisar((e as Error).name === 'TimeoutError' ? 'O canal demorou demais para ler. Tente de novo.' : (e as Error).message) } finally { setCarregando(null) }
  }
  const busca = q.trim().toLowerCase()
  const vistos = (lista ?? []).filter(c => !busca || c.titulo.toLowerCase().includes(busca))

  return (
    <section id="canais">
      <h2>Canais do Telegram</h2>
      <p className="muted">Escolha um canal de curso: a ponte lê as mensagens, você vê a prévia e cria o curso aqui. Os vídeos ficam no Telegram e tocam pela ponte.</p>
      {canais.length > 0 && <div className="es-ponte-feitos">{canais.map(c => {
        const k = cursoDoCanal(c.canal)
        return <span key={c.id}><Check size={14} />{k ? <Link href={`/estudos/curso/${k.id}`}>{c.titulo}</Link> : c.titulo}</span>
      })}</div>}
      {previa ? <PreviaCanal key={previa.canal} previa={previa} pronto={pronto} jaCurso={cursoDoCanal(previa.canal)} lembrado={canais.find(c => c.canal === previa.canal)?.padrao}
        fechar={() => setPrevia(null)} criado={id => router.push(`/estudos/curso/${id}`)} />
        : lista == null
          ? <button className="btn-t peq" onClick={verCanais} disabled={carregando === 'lista'}>{carregando === 'lista' ? 'Lendo os canais…' : 'Ver meus canais'}</button>
          : <>
            <div className="es-filtros"><input type="search" placeholder="Buscar canal" value={q} onChange={e => setQ(e.target.value)} /></div>
            <div className="es-ponte-canais">{vistos.map(c => {
              const k = cursoDoCanal(c.id)
              return (
                <button key={c.id} onClick={() => abrir(c)} disabled={Boolean(carregando)}>
                  <span>{c.titulo || 'Sem nome'}</span>
                  <small>{carregando === c.id ? 'Lendo as mensagens… (canal grande leva alguns minutos)' : k ? 'já é curso' : ''}</small>
                </button>
              )
            })}{vistos.length === 0 && <p className="muted">Nenhum canal com esse nome.</p>}</div>
          </>}
    </section>
  )
}

function PreviaCanal({ previa, pronto, jaCurso, lembrado, fechar, criado }: { previa: Previa; pronto: boolean; jaCurso: { id: string; titulo: string } | null; lembrado?: Padrao; fechar: () => void; criado: (id: string) => void }) {
  const { avisar } = useRodar()
  const [padrao, setPadrao] = useState<Padrao>(lembrado ?? 'simples')
  const [titulo, setTitulo] = useState(previa.titulo)
  const [porque, setPorque] = useState<string | null>(null)
  const [pensando, setPensando] = useState(false)
  const [criando, setCriando] = useState<string | null>(null)
  const curso = useMemo(() => montarCurso({ canal: previa.canal, titulo: titulo || previa.titulo, padrao, matiz: matizDe(previa.titulo) }, previa.msgs), [previa, padrao, titulo])
  const videos = curso.aulas.reduce((t, a) => t + a.fontes.filter(f => f.tipo === 'telegram').length, 0)
  const arquivos = curso.aulas.reduce((t, a) => t + a.fontes.filter(f => f.tipo !== 'telegram').length, 0)
  const modulo = (k: string | null) => curso.modulos.find(m => m.chave === k)?.titulo

  const sugerir = async () => {
    setPensando(true)
    const r = await sugerirPadrao(amostraDeLegendas(previa.msgs))
    setPensando(false)
    if (r.erro || !r.padrao) return avisar(r.erro ?? 'O Gemini não respondeu.')
    setPadrao(r.padrao as Padrao); setPorque(r.porque ?? null)
  }
  const criar = async () => {
    if (!pronto) return avisar(FALTA_0035)
    if (!curso.aulas.length) return avisar('Nenhuma aula com vídeo nesse canal.')
    const { aulas, ...meta } = curso
    setCriando('Criando o curso…')
    try {
      const r = await importarCurso(meta, false)
      if (r.erro) throw new Error(r.erro)
      if (r.existe) throw new Error('Este canal já virou curso. Apague o curso antigo para montar de novo.')
      const id = r.id!, mods = r.modulos ?? {}
      let feitas = 0
      for (const lote of lotes(aulas)) {
        setCriando(`Aulas ${feitas + 1} a ${feitas + lote.length} de ${aulas.length}…`)
        const x = await importarAulas(id, feitas, lote.map(({ modulo: m, ...a }) => ({ ...a, modulo_id: m ? mods[m] ?? null : null })))
        if (x.erro) throw new Error(x.erro)
        feitas += lote.length
      }
      const g = await registrarCanal({ canal: previa.canal, titulo: previa.titulo, padrao, curso_id: id })
      if (g.erro) avisar(g.erro)
      await fimImportacao()
      avisar('Curso criado')
      criado(id)
    } catch (e) { avisar((e as Error).message) } finally { setCriando(null) }
  }

  return (
    <div className="es-ponte-previa">
      <div className="lin"><h3>{previa.titulo}</h3><button className="btn-t cont peq" onClick={fechar}>Voltar aos canais</button></div>
      <p className="muted">{previa.msgs.length} mensagens, {videos} vídeos{arquivos ? `, ${arquivos} arquivos` : ''}. O curso fica com {curso.modulos.length ? `${curso.modulos.length} módulos, ` : ''}{curso.aulas.length} aulas.</p>
      {jaCurso && <p className="es-aviso">Este canal já é o curso <Link href={`/estudos/curso/${jaCurso.id}`}>{jaCurso.titulo}</Link>.</p>}
      <label className="es-ponte-campo"><span>Como ler as legendas</span>
        <select value={padrao} onChange={e => { setPadrao(e.target.value as Padrao); setPorque(null) }}>
          {Object.entries(PADROES).map(([k, v]) => <option key={k} value={k}>{k}: {v}</option>)}
        </select></label>
      <p><button className="btn-t cont peq" onClick={sugerir} disabled={pensando}><Sparkles size={15} />{pensando ? 'O Gemini está olhando as legendas…' : 'Sugerir com o Gemini'}</button>
        {porque && <span className="muted" style={{ marginLeft: 10 }}>Gemini: {porque}</span>}</p>
      <label className="es-ponte-campo"><span>Nome do curso</span><input value={titulo} maxLength={200} onChange={e => setTitulo(e.target.value)} /></label>
      <ol className="es-ponte-aulas">
        {curso.aulas.slice(0, 25).map((a, i) => (
          <li key={a.chave}>{modulo(a.modulo) && (i === 0 || curso.aulas[i - 1].modulo !== a.modulo) && <b>{modulo(a.modulo)}</b>}
            <span>{a.titulo}<small>{a.fontes.filter(f => f.tipo === 'telegram').length > 1 ? `, ${a.fontes.filter(f => f.tipo === 'telegram').length} partes` : ''}{a.fontes.some(f => f.tipo !== 'telegram') ? ', com arquivo' : ''}</small></span></li>
        ))}
      </ol>
      {curso.aulas.length > 25 && <p className="muted">… e mais {curso.aulas.length - 25} aulas.</p>}
      <p><button className="btn-t" onClick={criar} disabled={Boolean(criando) || Boolean(jaCurso) || !curso.aulas.length}>{criando ?? 'Criar o curso'}</button></p>
    </div>
  )
}

function ComoFunciona({ aberto }: { aberto: boolean }) {
  return (
    <section className="es-ponte-como" id="como-funciona"><details open={aberto}>
      <summary><h2>Como funciona</h2><Seta /></summary>
      <p>A ponte roda no seu PC com Windows. Quando o Nucleus pede um vídeo, ela busca no Telegram só o pedaço que vai tocar e entrega pelo Tailscale, uma rede privada e grátis entre os seus aparelhos. Nada passa pela Vercel e a sua conta do Telegram nunca sai do PC. Só funciona com o PC ligado e acordado; com o PC desligado, o botão “Abrir no Telegram” continua lá.</p>
      <ol>
        <li><b>Node.js no PC.</b> Você já tem (o Trilhas usa). Se não, instale a versão LTS em nodejs.org.</li>
        <li><b>Pegue a pasta da ponte.</b> No GitHub, no repositório do Nucleus: botão verde “Code” → “Download ZIP”. Descompacte e copie a pasta <code>ponte</code> para um lugar fixo, por exemplo <code>Documentos\ponte</code>.</li>
        <li><b>Tailscale no PC.</b> Instale em tailscale.com/download e entre com a sua conta Google. Depois, no site do Tailscale (Admin console → DNS), ligue <b>MagicDNS</b> e <b>HTTPS Certificates</b>. É o que dá o endereço https do seu PC.</li>
        <li><b>Tailscale no iPhone.</b> Instale o app Tailscale, entre com a mesma conta e deixe a VPN ligada quando for estudar pelo iPhone.</li>
        <li><b>configurar.bat</b> (dois cliques, na pasta da ponte). Ele pergunta a pasta do Trilhas (para aproveitar o login do Telegram e não entrar de novo) e a pasta dos PDFs e áudios dos cursos. Se pedir, entre no Telegram com o seu número e o código que chega no app.</li>
        <li><b>iniciar.bat</b>. Liga a ponte e mostra o <b>código de ligação</b> (uma linha que começa com https://). Copie e cole acima, uma vez só. Depois pode fechar a janela.</li>
        <li><b>ligar-automatico.bat</b>, uma vez. A ponte passa a ligar sozinha com o Windows, sem janela, e volta se cair. Para desfazer, <b>desligar-automatico.bat</b>.</li>
        <li><b>Monte os cursos dos canais novos</b> aqui, em “Canais do Telegram”. Os cursos que vieram do Trilhas já tocam pela ponte.</li>
        <li><b>subir-pasta.bat</b> (opcional). Sobe a pasta de PDFs e áudios para um canal privado seu no Telegram (crie antes, por exemplo “Nucleus depósito”). Depois, se um arquivo não estiver no PC, a ponte busca no canal. Vai devagar de propósito e pode parar e continuar depois.</li>
      </ol>
      <h3>Se algo não funcionar</h3>
      <ul>
        <li><b>“Ponte desligada”</b>: o PC está ligado e acordado? O Tailscale está ligado no PC e neste aparelho? Rode o verificar.bat: ele mostra o que falta. O ligar-automatico.bat religa a ponte.</li>
        <li><b>Chrome no PC</b>: se ele perguntar se o site pode “procurar dispositivos na rede local”, permita.</li>
        <li><b>“Chave errada”</b>: rode o desligar-automatico.bat, abra o iniciar.bat, copie de novo o código e use “Trocar”.</li>
        <li><b>Vídeo que não toca</b>: alguns canais postam em formatos que o navegador não toca (só mp4 toca). Use “Abrir no Telegram”.</li>
        <li><b>Limites do Telegram</b>: o Telegram pode frear contas que baixam ou enviam muito rápido. A ponte baixa só o que você assiste; o envio de pastas espera quando o Telegram pede.</li>
      </ul>
      <p className="muted">A pasta <code>ponte\dados</code> guarda a sessão do Telegram e a chave da ponte. Não mande para ninguém.</p>
    </details></section>
  )
}
