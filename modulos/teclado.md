# Sala de teclado (M18)
Decisões fechadas no grilling de 18/12/2026 (4 rodadas). Para **aprender piano** com músicas reais: acordes para cantar junto, depois melodia e duas mãos.
Entra na área **Estúdio** (magenta `#ff4fb0`) como item **Teclado** (`/teclado`, atalho `g z`, a última letra livre).

**Aula por link, 22/12/2026** (protótipo em `prototipos/estudio-lyra`): "Escopo" e "Telas" descrevem o que existe hoje; onde "Decisões" disser outra coisa (Sala, meta, MIDI, melodia nunca vem da IA), vale o que está aqui.

## Quem usa
- Teclado de **61 teclas com alto-falante**, **sem cabo** no computador (nada de MIDI).
- Começando: do zero a acordes simples, avançando aos poucos para melodia e duas mãos. Não lê partitura e quer aprender.
- Autodidata, com vídeos (Estudos).
- Pratica com o **iPhone na estante** (modelo e iOS mais recentes); às vezes o PC ao lado. Ouve o Nucleus pelo alto-falante do aparelho.
- 10 a 30 min por dia, conforme o dia.
- Músicas de teste: Caju (Liniker), Voltei pra Mim (Marina Sena), Cecília (Anavitória).

## Escopo
- **Início (`/teclado`):** campo para link do YouTube ou nome da música, "Continuar", suas aulas com o progresso de cada parte, cifra e Exercícios.
- **Montar a aula:** o Gemini assiste ao vídeo público, acha as partes e depois lê uma por vez (acordes, melodia, mão esquerda, explicação). Tudo nasce "a conferir". Pelo nome, ele procura vídeos e você escolhe. Pela cifra, a aula usa explicações prontas até você pedir as da IA. A cifra que vem do vídeo não traz a letra.
- **Aula (`/teclado/[id]`):** vídeo em cima (troca por notas caindo, letra ou cifra, partitura), teclas embaixo, explicação ao lado. Cada parte tem Acordes, Melodia e Juntas. Você avança com um toque.
- **Teclas:** esquerda azul, direita laranja, nomes Dó Ré Mi, a próxima nota mais fraca.
- **Nível:** Fácil ou Como no vídeo ("Completo" sem vídeo). Velocidade 50, 75 e 100%, repetir.
- **Corrigir:** na própria aula, tocando na tecla certa ou escolhendo o acorde.
- **Ouvir com precisão (só PC):** o som da aba é ouvido no aparelho (Basic Pitch) e corrige as notas da parte. Nada é enviado nem guardado.
- **Perguntar** sobre o trecho e **ouvir a explicação** na voz do aparelho.
- **Mais:** tom, tom bom para a voz, contagem, metrônomo, ler a parte de novo, Montar, tocar com a original, vídeo, cor.
- **Exercícios:** notas, campo harmônico, inversões, escalas, afinador, extensão da voz.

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
  - na aula: o link público do vídeo, título, artista, acordes, melodia e a pergunta escrita.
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
Início, Aula (painéis Mais e Vídeo), Montar e Exercícios. Links que valem: `/teclado?nova=1`, `/teclado?link=`, `/teclado/[id]?trecho=`; `?gravar=` abre a música.
Código: `lib/aula.ts` (lógica pura, com teste), `teclado/acoes-aula.ts` (Gemini e banco), `[id]/video.ts` (player do YouTube), `[id]/ouvir.ts` (Basic Pitch, modelo em `public/estudio/ouvido`). CSS `tq-`, base `nm-`. A aula fica na coluna `teclado_musicas.aula` (migração 0056).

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
