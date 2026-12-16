// Fase 12: barra do protótipo (variantes, tema, iPhone) e aviso. Cada página define window.VARIANTES = [['a','Nome'],...] antes deste script.
(() => {
  const html = document.documentElement, q = new URLSearchParams(location.search)
  html.dataset.tema = q.get('tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro')
  if (q.has('embed')) html.classList.add('embutido')
  const V = window.VARIANTES || []
  html.dataset.v = q.get('v') || (V[0] && V[0][0]) || ''
  window.aviso = t => { let e = document.querySelector('.toast'); if (!e) { e = document.createElement('div'); e.className = 'toast'; document.body.append(e) }
    e.textContent = t; e.classList.remove('v'); void e.offsetWidth; e.classList.add('v'); clearTimeout(aviso.t); aviso.t = setTimeout(() => e.classList.remove('v'), 2200) }
  addEventListener('DOMContentLoaded', () => {
    const bar = document.createElement('div'); bar.className = 'pbar'
    bar.innerHTML = `<a href="index.html">← Fase 12</a><b>${document.title.replace('Nucleus · ', '')}</b>` +
      (V.length ? `<span class="var">${V.map(([id, n]) => `<button data-v="${id}">${n}</button>`).join('')}</span>` : '') +
      `<span class="esp"></span><button data-a="tema">Claro / escuro</button><button data-a="iphone">iPhone</button>`
    document.body.prepend(bar)
    const palco = document.createElement('div'); palco.className = 'palco'; document.body.append(palco)
    const marcar = () => bar.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === html.dataset.v))
    marcar()
    bar.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return
      if (b.dataset.v) { html.dataset.v = b.dataset.v; marcar(); const f = palco.querySelector('iframe'); if (f) f.contentDocument.documentElement.dataset.v = b.dataset.v; document.dispatchEvent(new Event('variante')) }
      if (b.dataset.a === 'tema') { html.dataset.tema = html.dataset.tema === 'escuro' ? 'claro' : 'escuro'; const f = palco.querySelector('iframe'); if (f) f.contentDocument.documentElement.dataset.tema = html.dataset.tema }
      if (b.dataset.a === 'iphone') { const on = html.classList.toggle('modo-iphone'); b.setAttribute('aria-pressed', on)
        palco.innerHTML = on ? `<div class="iphone"><iframe title="iPhone" src="${location.pathname}?embed=1&tema=${html.dataset.tema}&v=${html.dataset.v}"></iframe></div>` : '' }
    })
    window.lucide?.createIcons()
  })
})()
