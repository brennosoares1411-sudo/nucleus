// Código do widget grande do iPhone (Scriptable). É servido por /api/atalho/widget/script e o script
// que você cola só o busca e roda: assim o visual atualiza sem colar nada de novo.
export const SCRIPT_WIDGET = String.raw`
// Argumentos: KEY (chave de Ajustes), ORIGEM (endereço do Nucleus)
const COR = { hoje: "#5b8cff", casa: "#ffb51f", din: "#34d27f", eu: "#ff6d4d", cul: "#d38bff", mun: "#2dd2bf" }
const dyn = (c, e) => Color.dynamic(new Color(c), new Color(e))
const FUNDO = dyn("#f4f4f5", "#000000"), SUP = dyn("#ffffff", "#141416"), TX = dyn("#000000", "#ffffff"), SU = dyn("#6b6b70", "#8e8e94")
const TIT = n => new Font("HelveticaNeue-CondensedBlack", n)

let d = null, erro = null
try {
  const r = new Request(ORIGEM + "/api/atalho/widget"); r.headers = { Authorization: "Bearer " + KEY }
  d = await r.loadJSON()
  if (!d || !d.dia) throw new Error(JSON.stringify(d).slice(0, 80))
} catch (e) { erro = String(e.message || e) }

const w = new ListWidget()
w.backgroundColor = FUNDO
w.setPadding(12, 12, 10, 12)
w.url = ORIGEM + "/"
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000)

if (erro) {
  const t = w.addText("NUCLEUS"); t.font = TIT(22); t.textColor = new Color(COR.eu)
  const m = w.addText("Não consegui carregar: " + erro); m.font = Font.systemFont(12); m.textColor = SU
} else desenhar()

function tracos(cores, lw, lh) {
  const dc = new DrawContext(); dc.size = new Size(cores.length * (lw + 3) + 6, lh); dc.opaque = false; dc.respectScreenScale = true
  cores.forEach((c, i) => {
    const x = i * (lw + 3) + 4, sk = lh * 0.36, p = new Path()
    p.move(new Point(x + sk, 0)); p.addLine(new Point(x + sk + lw, 0)); p.addLine(new Point(x + lw, lh)); p.addLine(new Point(x, lh)); p.closeSubpath()
    dc.setFillColor(new Color(c)); dc.addPath(p); dc.fillPath()
  })
  return dc.getImage()
}
function quadrado(hex, s) {
  const dc = new DrawContext(); dc.size = new Size(s, s); dc.opaque = false; dc.respectScreenScale = true
  const p = new Path(); p.addRoundedRect(new Rect(0, 0, s, s), 6, 6)
  dc.setFillColor(new Color(hex || "#8e8e94")); dc.addPath(p); dc.fillPath()
  return dc.getImage()
}
function reais(v) { return v == null ? "—" : "R$ " + Math.round(v).toLocaleString("pt-BR") }

// Faixa chapada com a cor da área e texto preto
function faixa(pai, cor, rotulo, grande, linhas, tam) {
  const s = pai.addStack(); s.layoutVertically(); s.backgroundColor = new Color(cor); s.cornerRadius = 12; s.setPadding(8, 11, 8, 11)
  const r = s.addText(rotulo.toUpperCase()); r.font = Font.heavySystemFont(8.5); r.textColor = new Color("#000000", 0.65)
  s.addSpacer(2)
  const g = s.addText(grande.toUpperCase()); g.font = TIT(tam || 25); g.textColor = new Color("#000000"); g.lineLimit = 2; g.minimumScaleFactor = 0.6
  for (const l of linhas) { const t = s.addText(l); t.font = Font.boldSystemFont(11); t.textColor = new Color("#000000", 0.75); t.lineLimit = 1; t.minimumScaleFactor = 0.8 }
  return s
}
// Cartão neutro com o traço inclinado da cor da área
function cartao(pai, cor, rotulo) {
  const s = pai.addStack(); s.layoutVertically(); s.backgroundColor = SUP; s.cornerRadius = 12; s.setPadding(7, 11, 7, 11)
  const h = s.addStack(); h.centerAlignContent(); h.spacing = 5
  const im = h.addImage(tracos([cor], 12, 5)); im.imageSize = new Size(17, 5)
  const t = h.addText(rotulo.toUpperCase()); t.font = Font.heavySystemFont(8.5); t.textColor = SU
  s.addSpacer(4)
  return s
}
function desenhar() {
  // Topo: marca das seis áreas, dia grande e clima
  const topo = w.addStack(); topo.bottomAlignContent()
  const esq = topo.addStack(); esq.layoutVertically()
  const m = esq.addImage(tracos(Object.values(COR), 13, 6)); m.imageSize = new Size(100, 6)
  esq.addSpacer(3)
  const dia = esq.addText((d.dia.semana + ", " + d.dia.num).toUpperCase()); dia.font = TIT(31); dia.textColor = TX
  topo.addSpacer()
  const dir = topo.addStack(); dir.layoutVertically()
  if (d.clima) {
    const c = dir.addText(d.clima.min + "°–" + d.clima.max + "°"); c.font = Font.heavySystemFont(12); c.textColor = TX; c.rightAlignText()
    const c2 = dir.addText(d.clima.chuva >= 50 ? "chuva" + (d.clima.hora ? " às " + d.clima.hora : "") : d.dia.mes); c2.font = Font.systemFont(10); c2.textColor = SU; c2.rightAlignText()
  } else { const c = dir.addText(d.dia.mes); c.font = Font.systemFont(10); c.textColor = SU }
  w.addSpacer(7)

  // Banco e treino
  const l1 = w.addStack(); l1.spacing = 7
  const b = d.banco || {}
  const fb = faixa(l1, COR.din, "Banco", reais(b.corrente), b.vr != null ? ["VR " + reais(b.vr)] : [], 25)
  const tr = d.treino
  const ft = tr
    ? faixa(l1, COR.eu, tr.estado === "feito" ? "Treino · feito" : tr.estado === "hoje" ? "Treino de hoje" : "Descanso · próximo " + (tr.quando || ""), tr.titulo, [tr.exercicios + " exercícios"], 17)
    : faixa(l1, COR.eu, "Treino", "Sem treino", ["monte o ABC"], 17)
  w.addSpacer(7)

  // Agenda de hoje
  const ag = cartao(w, COR.hoje, "Hoje")
  const itens = (d.agenda || []).slice(0, 4)
  if (!itens.length) { const t = ag.addText("Nada marcado"); t.font = Font.systemFont(12); t.textColor = SU }
  for (const e of itens) {
    const li = ag.addStack(); li.centerAlignContent(); li.spacing = 8
    const h = li.addText(e.hora); h.font = Font.boldMonospacedSystemFont(11.5); h.textColor = new Color(COR.hoje)
    const t = li.addText(e.titulo); t.font = e.prox ? Font.heavySystemFont(12) : Font.mediumSystemFont(12); t.textColor = TX; t.lineLimit = 1
    if (e.passou) { h.textOpacity = 0.4; t.textOpacity = 0.4 }
    ag.addSpacer(2)
  }
  w.addSpacer(7)

  // Cardápio e look
  const l2 = w.addStack(); l2.spacing = 7
  const ca = cartao(l2, COR.casa, "Cardápio")
  const refs = d.cardapio || []
  if (!refs.length) { const t = ca.addText("Nada planejado"); t.font = Font.systemFont(11); t.textColor = SU }
  for (const r of refs.slice(0, 3)) {
    const li = ca.addStack(); li.spacing = 5
    const a = li.addText(r.tipo); a.font = Font.mediumSystemFont(10.5); a.textColor = SU
    const n = li.addText(r.nome); n.font = Font.semiboldSystemFont(11.5); n.textColor = TX; n.lineLimit = 1
    ca.addSpacer(1)
  }
  const lk = cartao(l2, COR.eu, "Look")
  const pecas = d.look ? d.look.pecas : []
  if (!pecas.length) { const t = lk.addText("Sem sugestão"); t.font = Font.systemFont(11); t.textColor = SU }
  else {
    const q = lk.addStack(); q.spacing = 4
    for (const p of pecas.slice(0, 4)) { const im = q.addImage(quadrado(p.cor, 24)); im.imageSize = new Size(24, 24) }
    lk.addSpacer(3)
    const t = lk.addText(pecas.slice(0, 3).map(p => p.nome).join(" · ")); t.font = Font.systemFont(10); t.textColor = SU; t.lineLimit = 2
  }
  w.addSpacer(7)

  // Compras
  const co = d.compras || { total: 0, itens: [] }
  const cp = cartao(w, COR.casa, "Compras · " + co.total)
  const t = cp.addText(co.total ? co.itens.join("  ·  ") + (co.total > co.itens.length ? "  ·  +" + (co.total - co.itens.length) : "") : "Lista vazia")
  t.font = Font.mediumSystemFont(11.5); t.textColor = co.total ? TX : SU; t.lineLimit = 2
}

if (config.runsInWidget) Script.setWidget(w); else await w.presentLarge()
Script.complete()
`
