// Junta estilo.css, dados.js e app.js em index.html: node montar.mjs
import { readFileSync as l, writeFileSync } from 'node:fs'
const a = f => l(new URL(f, import.meta.url), 'utf8')
writeFileSync(new URL('index.html', import.meta.url), `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Estúdio Lyra e aulas</title>
<meta name="claude:search" content="Protótipo clicável em português de um estúdio de música pessoal: biblioteca, projetos, letra em blocos com métrica e rimas, e um mural livre com notas, imagens e setas. Inclui aulas de teclado feitas a partir de um link de vídeo, com teclas acesas, notas caindo, partitura e explicação por partes. Versões PC e iPhone, claro e escuro.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,400..900;1,62..125,400..900&display=swap">
<style>
${a('estilo.css')}</style></head><body><div id="prot" role="toolbar" aria-label="Controles do protótipo"></div><div id="mesa"><div id="app"></div></div>
<script>
${a('dados.js')}${a('app.js')}</script></body></html>
`)
