import { AppWindow } from 'lucide-react'
import { Topo } from '../topo'
import './programas.css'

// Atalhos para programas do PC. Só abrem no Windows com os links instalados (scripts/atalhos-programas.reg).
const PROGRAMAS = [
  { nome: 'Lyra', cor: 'cultura', texto: 'Gerenciador de carreira musical: músicas, projetos, letras e moodboard.', href: 'nucleus-lyra://abrir', botao: 'Abrir o Lyra' },
  { nome: 'Trilha de Dados', cor: 'hoje', texto: 'Guia de estudos de ciência de dados. Liga o servidor sozinho e abre numa janela própria.', href: 'nucleus-trilha://abrir', botao: 'Abrir a Trilha', alt: 'http://localhost:5180' },
]

export default function Programas() {
  return (
    <main style={{ '--cor': 'var(--hoje)' } as React.CSSProperties}>
      <Topo icone={AppWindow} titulo="Programas" resumo="Atalhos para os programas do PC" />
      <div className="pg-grade">
        {PROGRAMAS.map(p => (
          <section key={p.nome} className="pg-prog" style={{ '--cor': `var(--${p.cor})` } as React.CSSProperties}>
            <h2 className="titulo">{p.nome}</h2>
            <p>{p.texto}</p>
            <div className="pg-acoes">
              <a className="btn-hoje" href={p.href}>{p.botao}</a>
              {p.alt && <a className="pg-alt" href={p.alt} target="_blank" rel="noreferrer">ou {p.alt}</a>}
            </div>
          </section>
        ))}
      </div>
      <section className="pg-ajuda">
        <h2 className="titulo">Primeira vez</h2>
        <ol>
          <li>No Explorador de Arquivos, abra <code>C:\Users\Brenno\Desktop\Nucleus\scripts</code> e dê dois cliques em <code>atalhos-programas.reg</code>. Confirme as perguntas do Windows. Só mexe no seu usuário e desfaz com <code>remover-atalhos-programas.reg</code>.</li>
          <li>Volte aqui e clique no botão. O navegador pergunta se pode abrir o aplicativo: marque &quot;Sempre permitir&quot; e confirme.</li>
          <li>Funciona só no PC. No iPhone os botões não fazem nada.</li>
        </ol>
      </section>
    </main>
  )
}
