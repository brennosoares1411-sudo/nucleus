# Sala de teclado (M18)
Decisões fechadas no grilling de 18/12/2026 (4 rodadas). Para **aprender piano** com músicas reais: acordes para cantar junto, depois melodia e duas mãos.
Entra na área **Estúdio** (magenta `#ff4fb0`) como item **Teclado** (`/teclado`, atalho `g z`, a última letra livre).

**Reforma de 22/12/2026** (`prompts/estudio-teclado-reforma.md`): telas feitas do zero. "Escopo" e "Telas" abaixo descrevem o que existe hoje; onde "Decisões" falar de Sala, meta, gravações mensais ou importar MIDI, vale o que está aqui.

## Quem usa
- Teclado de **61 teclas com alto-falante**, **sem cabo** no computador (nada de MIDI).
- Começando: do zero a acordes simples, avançando aos poucos para melodia e duas mãos. Não lê partitura e quer aprender.
- Autodidata, com vídeos (Estudos).
- Pratica com o **iPhone na estante** (modelo e iOS mais recentes); às vezes o PC ao lado. Ouve o Nucleus pelo alto-falante do aparelho.
- 10 a 30 min por dia, conforme o dia.
- Músicas de teste: Caju (Liniker), Voltei pra Mim (Marina Sena), Cecília (Anavitória).

## Escopo
- **Início (`/teclado`):** "Continuar" na música e na parte de agora, uma linha de minutos dos últimos 7 dias e a lista das músicas. Duas batidas para começar a tocar.
- **Tocar (`/teclado/[id]`):** uma parte por vez, em três passos que o app escolhe: **Ouça** (ele toca), **Sem pressa** (ele espera o acorde certo), **No ritmo** (toca junto; ao terminar, a parte fica pronta e a velocidade sobe). Um botão só, "Continuar", leva à próxima parte. "Tocar livre" repete a parte ou a música inteira.
- **O que aparece:** acorde gigante com os próximos chegando (padrão), letra com cifra, notas caindo ou partitura. Teclas embaixo, com dedos e nomes. Em pé e deitado.
- **Sem pressa** avança com as teclas da tela, com um toque no palco, com espaço, ou pelo **microfone** (o som não sai do aparelho).
- **Velocidade:** 50% a 100%, contagem e metrônomo. **Ver:** mãos (só a direita, as duas), acordes como na cifra ou mais fáceis, com ou sem melodia, tom e o tom bom para a sua voz.
- **Música nova:** busca pelo nome (letra oficial; os acordes a IA sugere, "a conferir"), ou colar a cifra.
- **Montar:** cifra, tom, BPM, bater no ritmo para marcar as trocas, tocar a melodia nas teclas da tela, faixa do Spotify e o segundo do primeiro acorde.
- **Ligações:** tocar com a original (Spotify no PC; no iPhone abre o app), tutorial do YouTube, minutos na Agenda.
- **Exercícios:** notas, campo harmônico, inversões, escalas, afinador, extensão da voz.
- **Saiu da tela, com os dados guardados:** meta, sequência, gráfico, correção de minutos, gravação mensal, montar a melodia cantando, por prévia, vídeo ou MIDI, arpejo, três níveis de mão, calar uma das mãos, partitura da voz, estrelas e carimbos.

## Decisões
- **Reaproveitar o Estúdio, sem duplicar:**
  - `lib/teoria.ts` (acorde → notas, voicing encadeado, transposição, campo);
  - o componente `Teclado`;
  - o tocador de `motor.ts` com o Salamander de `public/estudio/piano`;
  - `lib/chordpro.ts` e `lib/cifra-site.ts`;
  - o envio ao Drive e o A/B dos áudios.

  O que for comum sai de `app/(app)/estudio/` para `lib/` ou para um componente compartilhado.
- **Linha do tempo em batidas** é o modelo central: acordes (início, duração), notas da melodia (início, duração, nota, mão, dedo), linhas da letra e trechos (tipos de bloco do Estúdio). A cifra com letra, o rolo e a partitura são desenhados a partir dela. As músicas do Estúdio são convertidas na hora, sem gravar cópia.
- **Uma cifra e uma melodia por música**, mais a versão fácil gerada. O tom de estudo é guardado na música.
- **Partitura com abcjs** (MIT), gerada da linha do tempo em texto ABC (lógica pura com teste) e carregada só ao abrir a aba.
- **Detecção de nota com `pitchy`** (MIT, 33 KB). A verificação do acorde usa o croma, como o detector de tom do Estúdio. Ambos rodam no aparelho.
- **Lógica pura com teste** (`lib/*.check.ts`): versão fácil, encaixe das notas no tempo (quantização), sincronia das batidas, dedilhado dos acordes, tom pela extensão vocal, exercícios, geração do ABC, sequência e meta, sugestão do dia.
- **Regra da IA** (Gemini, a pedido, sempre rascunho):
  - vai: título e artista (rascunho dos acordes, "não conferido"); a cifra da música aberta ("explicar esta progressão");
  - nunca vai: gravações, áudio do microfone, prática, metas, pessoas, Diário;
  - a melodia nunca vem da IA.
- **Ligações:**
  - **Música:** "Aprender no teclado" na faixa cria a música na Sala; a faixa toca o karaokê de cifra.
  - **Estúdio:** a Sala lê as músicas de lá; o Estúdio ganha "Praticar na Sala"; o desenho e o tocador são compartilhados.
  - **Estudos:** "Praticar na Sala" na aula, ligada a um exercício ou música.
  - **Agenda:** camada "Teclado" só de leitura (minutos e trechos do dia), sem planejar e sem aviso.
  - **Diário:** fato "Praticou teclado 18 min".
  - **Ctrl K:** músicas da Sala.
  - **"+":** "Música para aprender".
- **Backup:** todas as tabelas da Sala; as gravações já estão no Drive.
- **Visual:** identidade do Nucleus (Archivo, títulos itálicos 900, skewX, `--mola`, claro e escuro, iPhone até 700px, `prefers-reduced-motion`), com faixa magenta no alto de cada tela.

## Telas
Início, Tocar (painéis Partes, Ver, Velocidade, Mais, Tutorial), Montar e Exercícios. Links que valem: `/teclado?nova=1`, `/teclado/[id]?trecho=`, `?semletra=1`; `?gravar=` abre a música.
Código: base comum em `base-musica.tsx/.css` (prefixo `nm-`), Teclado `tq-`; a lógica continua em `lib/teclado*`.

## Dados (proposta)
Música (título, artista, Spotify, tom original e de estudo, BPM, compasso, estado, música do Estúdio opcional), evento de acorde (batida, duração, acorde, acorde fácil), nota da melodia (batida, duração, nota MIDI, mão, dedo), linha de letra (batida, texto), trecho (tipo, nome, início, fim, nota 1–5, andamento alcançado), prática (data, minutos, música, trecho, modo, andamento, acertos), gravação (música, mês, arquivo no Drive, picos), exercício feito (tipo, tom, acertos), preferências (extensão vocal, calibragem do microfone, meta).

## Fora
- Web MIDI e teclado ligado por cabo.
- Basic Pitch e transcrição da música inteira.
- Setlists e fila de prática.
- Exercícios de ouvido.
- Violão e outros instrumentos; cadastro de instrumentos.
- Aulas com professor.
- Compartilhar com outras pessoas.
- Várias versões ou arranjos por música.
- Pedal Bluetooth (pago).
- Avisos no celular.
- Melodia gerada por IA.

## Riscos
- **Microfone no iPhone:** sem números públicos de latência. Há bugs conhecidos: analisador em silêncio em algumas versões e estalos com cancelamento de eco no iOS 27 (WebKit 326286). Medir no aparelho antes do modo microfone; se falhar, o modo aula fica em "esperar e confirmar".
- **Detecção de acorde** pelo croma é aproximada (ruído, harmônicos do alto-falante do teclado): marcada como experimental.
- **Cantar a melodia:** vibrato, deslizes e notas curtas erram. Por isso sempre há a correção no rolo.
- **Cifras de site:** são da comunidade, com qualidade variável. Os termos de uso não foram confirmados: só colar à mão, para uso pessoal, nunca importar sozinho do site.
- **Karaokê no iPhone:** a posição do Spotify chega com atraso (~1 s), e os endpoints do plano Personal podem fechar. Nesse caso fica o tocador do Nucleus.
- **Teclado na tela** pequeno no iPhone: por isso a janela de oitavas.
- **Drive:** a rota que repassa o áudio passa pela Vercel (cota do Hobby).
