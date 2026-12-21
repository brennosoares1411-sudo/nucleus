'use client'
// OpenStreetMap com os selos por cima. Os blocos do mapa vêm do servidor público da OSM (uso pessoal, com o crédito visível).
import { useEffect, useRef, useState } from 'react'
import type * as Leaflet from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type Pino = { id: string; lat: number; lng: number; letra: string; cor: string; quero: boolean; nome: string
  /** Mostra o nome no pino em vez da letra. */ placa?: boolean }
const SAO_PAULO: [number, number] = [-23.575, -46.62]

export default function Mapa({ pinos, aoAbrir, aoMarcar }: { pinos: Pino[]; aoAbrir?: (id: string) => void; aoMarcar?: (lat: number, lng: number) => void }) {
  const div = useRef<HTMLDivElement>(null)
  const [m, setM] = useState<{ L: typeof Leaflet; mapa: Leaflet.Map; camada: Leaflet.LayerGroup } | null>(null)
  const acoes = useRef({ aoAbrir, aoMarcar })
  acoes.current = { aoAbrir, aoMarcar }
  const enquadrado = useRef('')

  useEffect(() => {
    let mapa: Leaflet.Map | undefined, vivo = true
    import('leaflet').then(L => {
      if (!vivo || !div.current) return
      mapa = L.map(div.current).setView(SAO_PAULO, 11)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(mapa)
      mapa.on('click', e => acoes.current.aoMarcar?.(e.latlng.lat, e.latlng.lng))
      setM({ L, mapa, camada: L.layerGroup().addTo(mapa) })
    })
    return () => { vivo = false; mapa?.remove() }
  }, [])

  useEffect(() => {
    if (!m) return
    m.camada.clearLayers()
    for (const p of pinos) {
      const giro = [...p.id].reduce((s, c) => s + c.charCodeAt(0), 0) % 17 - 8
      const span = document.createElement('span')
      span.className = p.quero ? 'quero' : ''
      span.style.setProperty('--c', p.cor); span.style.setProperty('--r', `${giro}deg`)
      span.textContent = p.placa ? p.nome.length > 22 ? `${p.nome.slice(0, 21).trim()}…` : p.nome : p.letra
      m.L.marker([p.lat, p.lng], { icon: m.L.divIcon(p.placa ? { html: span, className: 'mn-pino', iconSize: [0, 0] } : { html: span, className: 'selo-pino', iconSize: [46, 46], iconAnchor: [23, 23] }), title: p.nome, alt: p.nome })
        .on('click', () => acoes.current.aoAbrir?.(p.id)).addTo(m.camada)
    }
    // Só reenquadra quando o conjunto de pontos muda (não a cada atualização da tela).
    const chave = pinos.map(p => `${p.id}${p.lat}${p.lng}`).join()
    if (chave !== enquadrado.current && pinos.length) m.mapa.fitBounds(pinos.map(p => [p.lat, p.lng] as [number, number]), pinos[0].placa ? { paddingTopLeft: [80, 110], paddingBottomRight: [80, 30], maxZoom: 15 } : { padding: [40, 40], maxZoom: 15 })
    enquadrado.current = chave
  }, [m, pinos])

  return <div ref={div} className="mapa" />
}
