# Nucleus: identidade visual

Escolhida na fase 0 (03/12/2026): mistura das direções A (Raia) e C (Faixas). Referência navegável: `prototipos/d-mistura.html`, com o menu de `prototipos/a-raia.html`.
Implementação: `app/globals.css`.

## Ideia
Atitude esportiva nos títulos, calma no resto. Uma coisa grande por tela (a saudação, o título da página); tudo em volta quieto. Cor só onde ela informa a área.

## Tipografia
- Uma família: **Archivo** (variável, eixo de largura `wdth`).
- Títulos (`.titulo`): itálico, peso 900, `wdth` 62, caixa alta, entrelinha 0,84. Saudação do Início até 168px; título de página até 120px; seções 24px.
- Rótulos de área no menu: itálico 800, `wdth` 70, caixa alta, 13px.
- Texto: Archivo normal, 15px; detalhes 13–14px na cor `--suave`.

## Cores
Base neutra, claro e escuro pelo sistema (`light-dark()`), com escolha manual em Ajustes (Sistema, Claro, Escuro).

| Token | Claro | Escuro |
|---|---|---|
| `--fundo` | #f4f4f5 | #000 |
| `--superficie` | #fff | #141416 |
| `--tinta` | #000 | #fff |
| `--suave` | #6b6b70 | #8e8e94 |
| `--linha` | #dcdcdf | #26262a |
| `--slab` (menu) | #000 | #141416 |

Uma cor viva por área, igual nos dois temas, sempre com texto preto por cima (`--sobre-cor`):

| Área | Cor |
|---|---|
| Hoje | #5b8cff |
| Casa | #ffb51f |
| Dinheiro | #34d27f |
| Eu | #ff6d4d |
| Cultura | #d38bff |
| Mundo | #2dd2bf |

## Formas
- Inclinação é o gesto da marca: traços de área com `skewX(-20deg)`, barras do placar `skewX(-12deg)`, botão "+" `skewX(-10deg)`.
- Raios: 10px (itens, botões), 12–14px (faixas, cartões, pista), 18–22px (diálogos, barra do iPhone).
- Itens do dia são **faixas** de cor chapada; o que já passou fica hachurado na pista.

## Hierarquia (pedido na fase 7)
Cada tela nova tem **uma faixa de cor chapada da área no alto** (`.cu-faixa`, `.tr-placar`) com o título grande e 2 a 3 números em tamanho esportivo; o resto fica neutro, com o destaque de cor só no que pede atenção (estado, vencimento, episódio novo). Estados têm cor própria e fixa (quero = azul, vendo = lilás, vi = verde, abandonei = cinza); vencimentos: vermelho até 7 dias, laranja até 30, amarelo até 60. Evitar telas em que tudo tem o mesmo peso. Fase 8: as telas antigas ganham a faixa por CSS (`main[data-faixa]` + `.cab-fin`/`.cab-agenda`/`.mu-cab`).

## Início (fase 8)
Coluna "Hoje" (faixa azul, itens por hora, passado hachurado, próximo com contorno) e um painel por área, cada um com **rótulo de cor no alto** e **formato próprio** (barras de gasto, fichas e etiquetas, régua de temperatura, citação, semana, folha de calendário e régua de vencimento). Sem rótulo e fundo por painel, as áreas se misturam.

## Navegação
- PC: menu preto fixo à esquerda (264px), agrupado por área com traço colorido; recolhe para 84px (só ícones), lembrado por cookie. Busca no topo do menu e em Ctrl K.
- iPhone (até 700px): barra preta flutuante com Início, Agenda, +, Finanças, Tudo. "+" tem as cores das áreas e abre a criação rápida; "Tudo" abre o menu inteiro.
- Módulos não construídos aparecem com "em breve" e avisam ao tocar.

## Movimento
- Curva padrão `cubic-bezier(.2, .9, .25, 1)` (`--mola`).
- Um momento de entrada por tela: a saudação desliza da esquerda ("largada"). Diálogos sobem 16px. Menu recolhe em 0,45s.
- `prefers-reduced-motion` desliga tudo.

## Componentes base
`.titulo`, `.cartao` (superfície com traço da cor da área), `.botao` / `.botao.secundario`, `.segmentos`, `.livre` (vazio tracejado), `.placar`, `.raia` (pista do dia), diálogos `.busca` e `.criar`, `.aviso`.

## Ícone do app
Fundo preto com as seis faixas inclinadas nas cores das áreas (`lib/marca.tsx`).
