'use client'
// Widget do iPhone pelo app Scriptable: o código abaixo desenha o resumo do dia na tela de início.
import { useState } from 'react'
import { Copy } from 'lucide-react'

export function WidgetIphone() {
  const [copiado, setCopiado] = useState(false)
  const codigo = () => `// Nucleus: resumo do dia (cole sua chave de Ajustes em CHAVE)
const CHAVE = "COLE_A_CHAVE_AQUI"
const r = new Request("${location.origin}/api/atalho/widget")
r.headers = { Authorization: "Bearer " + CHAVE }
const d = await r.loadJSON()
const w = new ListWidget()
w.backgroundColor = new Color("#14110f")
const t = w.addText("HOJE"); t.font = Font.heavyItalicSystemFont(12); t.textColor = new Color("#ff6d4d")
for (const c of d.compromissos.slice(0, 3)) { const x = w.addText(c.hora + " " + c.titulo); x.font = Font.systemFont(12); x.textColor = Color.white(); x.lineLimit = 1 }
if (!d.compromissos.length) { const x = w.addText("Sem compromissos"); x.font = Font.systemFont(12); x.textColor = Color.gray() }
w.addSpacer(4)
const y = w.addText(d.tarefas.total + " tarefa(s) · " + (d.agua_ml / 1000).toFixed(1).replace(".", ",") + " L de água"); y.font = Font.systemFont(11); y.textColor = Color.gray()
w.url = "${location.origin}/"
if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium()
Script.complete()`
  return (
    <details>
      <summary>Widget na tela de início (Scriptable)</summary>
      <p className="mensagem">Instale o app gratuito Scriptable, crie um script novo, cole o código abaixo, troque COLE_A_CHAVE_AQUI pela chave deste cartão e adicione o widget Scriptable na tela de início.</p>
      <button className="botao secundario" onClick={() => navigator.clipboard.writeText(codigo()).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000) })}><Copy size={16} />{copiado ? 'Copiado' : 'Copiar o código'}</button>
    </details>
  )
}
