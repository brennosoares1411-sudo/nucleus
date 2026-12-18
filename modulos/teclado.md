# Sala de teclado (M18)
Decisões fechadas no grilling de 18/12/2026 (4 rodadas). Para **aprender piano** com músicas reais: acordes para cantar junto, depois melodia e duas mãos.
Entra na área **Estúdio** (magenta `#ff4fb0`) como item **Teclado** (`/teclado`, atalho `g z`, a última letra livre).

## Quem usa
- Teclado de **61 teclas com alto-falante**, **sem cabo** no computador (nada de MIDI).
- Começando: do zero a acordes simples, avançando aos poucos para melodia e duas mãos. Não lê partitura e quer aprender.
- Autodidata, com vídeos (Estudos).
- Pratica com o **iPhone na estante** (modelo e iOS mais recentes); às vezes o PC ao lado. Ouve o Nucleus pelo alto-falante do aparelho.
- 10 a 30 min por dia, conforme o dia.
- Músicas de teste: Caju (Liniker), Voltei pra Mim (Marina Sena), Cecília (Anavitória).

## Escopo
- **Repertório:** músicas para aprender (título, artista, faixa do Spotify como referência, tom original e tom de estudo, BPM, compasso). Estado de domínio da música: aprendendo → acordes ok → com melodia → de cor. Os trechos têm nota de 1 a 5, e a música mostra a média. As músicas do **Estúdio** aparecem na Sala **lidas de lá**, sem cópia.
- **Acordes:**
  - **colar** a cifra de site (acordes na linha de cima; o conversor do Estúdio) ou **digitar** (`[Am]`);
  - a **IA pelo título** gera um rascunho marcado "não conferido";
  - **tempo dos acordes:** cada acorde começa com 1 compasso; depois você **bate na tela a cada troca** ouvindo a música e ajusta arrastando no rolo;
  - **versão fácil automática** (tira extensões e baixos: F#m7(11) vira F#m), ajustável à mão, com a troca "original ↔ fácil" num toque.
- **Melodia:** **cantar no microfone** (a nota é detectada, encaixada no tempo e corrigida no rolo) ou **tocar nota a nota no teclado da tela**. Nunca vem da IA.
- **Mãos:**
  - acordes em três níveis: 1, acorde na direita; 2, baixo na esquerda e acorde na direita; 3, acorde em ritmo. Arpejo como opção;
  - melodia: só a melodia, ou melodia na direita e acordes na esquerda;
  - volume de cada mão e "mudo da mão que estou tocando".
- **Reprodução** (Tone.js, piano Salamander do Estúdio):
  - modo **só acordes** (para cantar) e modo **acordes + melodia**;
  - andamento de 40% a 100%, contagem de 1 compasso;
  - loop por trecho ou A–B livre, e "**subir aos poucos**" (+5% a cada volta marcada como limpa);
  - transpor ± e **tom fácil pela sua extensão vocal**, medida uma vez no microfone (menos teclas pretas desempata);
  - metrônomo; baixo, pad e batida do Estúdio como opções, desligados.
- **Karaokê de cifra com o Spotify:** a cifra sincronizada rola com a posição da faixa (PC no player do Nucleus; iPhone pelo app, com ~1 s de imprecisão avisado). O áudio do Spotify nunca é processado.
- **Visualização:**
  - a visão segue o modo: **cifra com letra** e teclado em "só acordes", **rolo de notas** em "acordes + melodia", **partitura** na terceira aba;
  - iPhone **em pé na cifra, deitado no rolo e no teclado**;
  - teclado na tela numa **janela de 2 a 3 oitavas que acompanha o trecho**, com botão para as 61;
  - rolo em duas direções para escolher no protótipo: notas caindo, ou pista da direita para a esquerda;
  - nomes **Dó Ré Mi** nas notas e cifra americana nos acordes;
  - **números dos dedos** automáticos nos acordes (1-3-5 / 5-3-1) e à mão na melodia;
  - mão esquerda azul, direita magenta (como no Estúdio).
- **Partitura:** primeiro **só a melodia na clave de sol com a cifra em cima**; depois duas pautas. Nome da nota dentro da cabeça, desligável.
- **Modo aula:**
  - (1) seguir o andamento;
  - (2) **esperar e confirmar**: cada acorde ou cada nota, conforme o modo, avança com um toque em qualquer lugar da tela;
  - (3) **microfone**: melodia nota a nota e acordes como "experimental"; o app fica mudo enquanto ouve. Começa por uma calibragem de afinação e latência.
- **Prática:**
  - cronômetro **automático** (conta enquanto toca ou no modo aula, pausa depois de 2 min parado), com correção dos minutos;
  - registro com música, trecho, minutos, andamento alcançado, modo e acertos;
  - **meta mínima de 10 min por dia** mantém a sequência; "**dia bom**" com 25 min;
  - **sugestão do dia** no topo: o trecho mais fraco, uma música parada há dias, um exercício curto.
- **Gravações mensais:** uma por música por mês, no **Google Drive** (pasta "Nucleus Teclado", mesma fila e envio das fitas do Estúdio). Cartão "falta a gravação de dezembro" na Sala. Comparação A/B (a primeira contra a mais recente, no mesmo ponto).
- **Exercícios** gerados por lógica pura em qualquer tom:
  - leitura de notas (cartões na pauta);
  - acordes do campo harmônico (I–IV–V–vi);
  - inversões;
  - escalas maiores e menores com dedilhado.

  Usam o modo aula e entram na prática. Cada exercício tem uma explicação curta de teoria ao lado.
- **Sala:** 2D completa no início. **Sala 3D no PC como fundo**, na última fase, com cinco objetos:
  - **teclado**: abre a música do dia;
  - **estante de partituras**: o repertório, uma pasta por música na cor do estado;
  - **metrônomo**;
  - **parede com calendário**: sequência e minutos;
  - **gravador**: gravações mensais.

  No iPhone, a mesma sala em 2D. A tela de prática nunca é 3D.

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
- **Importar MIDI e MusicXML** numa fase opcional no fim (`@tonejs/midi`, MIT), convertendo para a linha do tempo.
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
Sala (repertório, sugestão do dia, sequência), Música aberta (cifra, rolo, partitura; controles de reprodução e modo aula), Montar (colar ou digitar, sincronizar batendo, cantar a melodia, editar no rolo), Prática (histórico, metas), Gravações, Exercícios, Calibrar microfone, Sala 3D (PC).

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
- **MIDI e MusicXML de músicas com direitos** costumam ser pagos (MuseScore Pro): a importação serve a arquivos que você já tem e a domínio público.
- **Karaokê no iPhone:** a posição do Spotify chega com atraso (~1 s), e os endpoints do plano Personal podem fechar. Nesse caso fica o tocador do Nucleus.
- **Teclado na tela** pequeno no iPhone: por isso a janela de oitavas.
- **Sala 3D:** desempenho no PC; cai para a imagem 2D.
- **Drive:** a rota que repassa o áudio passa pela Vercel (cota do Hobby).
