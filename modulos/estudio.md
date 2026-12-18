# Estúdio (M2) com o Mural de inspirações (M82)
Decisões fechadas no grilling de 18/12/2026 (5 rodadas). Só **produção**: nada de lançamento nem distribuição.
Área nova **Estúdio**, magenta `#ff4fb0`, com dois itens no menu: **Estúdio** (`/estudio`, atalho `g q`) e **Mural** (`/mural`, atalho `g y`).

## Quem usa
- Toca teclado e canta; o principal é produzir com beats e samples, no **FL Studio** (às vezes Ableton). Compõe sozinho, de jeitos variados.
- Hoje guarda as ideias como áudios no WhatsApp para si mesmo.
- Sabe o básico de teoria e quer aprender: o campo harmônico é um guia, não uma tabela.
- iPhone para capturar (ideias, áudios); PC para escrever com calma e fazer brainstorm.
- Não toca para ninguém (ainda): modo palco sem setlists.

## Escopo
- **Mesa de som (tela inicial, 2D, sem 3D):** um fader por música; a altura do fader é a etapa mais avançada. Tocar no fader abre a música. Projetos aparecem como grupos de canais.
- **Projetos:** criados à mão (EP, álbum, "coisas soltas"); você escolhe as músicas. Uma música pode existir sem projeto. Nada automático.
- **Fitas (caixa de ideias):** uma fita é um **áudio** ou uma **ideia escrita** (verso, título, conceito). Nasce solta, na parede de fitas; depois **vira música** ou **entra numa música** que já existe. Uma música junta várias fitas.
- **Gravar com um toque** (botão gigante no iPhone e no "+"): AAC mono 128 kbps (`audio/mp4`), até 15 min, tela acesa (Wake Lock) com o aviso "não bloqueie a tela"; o que foi gravado antes de um corte do iOS fica salvo. Tocar um beat enquanto grava a voz (com fones), cada um num arquivo; a mixagem é no FL.
- **Na fita:** aparar começo e fim sem estragar o original, **marcadores** ("refrão aqui"), **tom e BPM detectados no aparelho** com a segunda opção ao lado, toque no ritmo (tap tempo) e "sem tempo fixo". O detectado aparece diferente do confirmado. Botão "**baixar em WAV**" (conversão no aparelho) para o FL.
- **Entrada:** Atalho do iOS "**Ideia musical**" (Compartilhar de um áudio do WhatsApp → fita) e **importar vários arquivos** de uma vez.
- **Versões de áudio por música:** beat, voz guia, bounce, mix, master. **Comparação A/B** que troca no mesmo ponto. Os blocos da estrutura são marcados no áudio (tocar o bloco toca dali; o A/B pula para o mesmo bloco).
- **Letra:**
  - dividida nos blocos da estrutura; o refrão é escrito uma vez e se repete;
  - **sílabas poéticas** (até a última tônica, com elisões que dá para desfazer) em destaque e gramaticais ao lado;
  - **rimas** perfeitas (cor forte) e toantes (cor clara), esquema (AABB, ABAB) na margem;
  - **sugestão de rimas** por três fontes: dicionário fonético embutido (FalaBrasil `dicts-br`, MIT, carregado só quando pedido), o Gemini ("rimas com sentido") e uma lista pessoal de palavras;
  - **versões** automáticas por sessão (10 min parado ou ao sair) e nomeadas quando você marca; comparação palavra por palavra lado a lado; "voltar a esta versão"; automáticas antigas viram uma por dia depois de 30 dias;
  - **rascunho** ao lado: frases soltas e fitas de texto da música, arrastáveis para a letra.
- **Cifra sobre a letra:** padrão americano (C, Am7, G/B) sobre a sílaba exata; tocar na sílaba abre a paleta com os acordes do tom primeiro; no PC dá para digitar `[Am]`; graus romanos num botão; colar cifra de site (acordes na linha de cima) converte sozinho; **transpor** ±.
- **Diagramas só de teclado:** teclas marcadas, inversão mais próxima do acorde anterior, baixo na mão esquerda. O mesmo desenho servirá à Sala de teclado (M18).
- **Campo harmônico como guia:** acordes do tom coloridos por função (casa, passagem, tensão), "o que costuma vir depois", acorde fora do tom marcado sem dar erro.
- **Tocar a progressão (Tone.js):** piano (Salamander, CC-BY, ~15 notas em `public/`), pad sintetizado, metrônomo e batida sintetizada (bumbo e caixa); bloco ou arpejo; laço no BPM.
- **Estrutura:** blocos (intro, verso, pré-refrão, refrão, ponte, hook, drop, instrumental, outro, nome livre) com compassos, fórmula de compasso, **energia 1–5** e cor por tipo; duração pelo BPM; gráfico de energia sobre a linha do tempo; tom e BPM da música, com troca opcional por bloco.
- **Referências:** faixa do Spotify ou vídeo do YouTube com **tempo marcado**, nota curta, etiqueta (baixo, bateria, voz, mix, vibe, estrutura) e bloco opcional. Toca do ponto (PC: player do Nucleus; iPhone: app do Spotify pela Web API; YouTube abre no tempo). Botão "**virar referência**" no mini-player.
- **Etapas:** Ideia → Composição → Beat/Arranjo → Gravação → Mix → Master → Pronta. Dá para **pular ou tirar** etapas de uma música e editar a lista. Checklist-modelo por etapa (editado uma vez) + itens extras por música ("capa" é item do checklist do Master). Anexos por link (projeto `.flp`, stems, pasta) ou envio pequeno para o Drive; as versões de áudio aparecem sozinhas na etapa delas.
- **Modo palco:** letra e cifra grandes (pinça ajusta), **rolagem pela estrutura** (cada bloco dura seus compassos no BPM), contagem de 4, metrônomo visual, tocar pausa, arrastar volta, só letra / só acordes, transpor na hora, tela sempre acesa. Sem setlists.
- **Mural de inspirações (M82):**
  - paredes livres (nome e cor) + caixa "Sem parede"; cada item numa parede, movível;
  - itens: imagem ou print, frase, cor (hex), link com prévia (título e imagem);
  - chegam pelo Atalho "**Salvar no mural**" (Compartilhar: imagem, texto, link), colar (Ctrl V) ou arrastar no PC;
  - **PC:** parede de cortiça, arrastar livre, girar um pouco, tamanho, trazer para frente, alfinete ou fita; posições salvas por parede;
  - **iPhone:** mosaico, do mais novo ao mais antigo;
  - **paleta** de 5 cores por imagem calculada no aparelho; faixa da parede no alto; tocar copia o hex; "fixar como item de cor";
  - frases de **Livros** (citação) e **Filmes** (ficha) por um botão "Mural", com capa pequena que abre a ficha;
  - uma parede pode se ligar a uma música ou projeto do Estúdio e aparece lá como "Inspiração".
- **Busca Ctrl K:** músicas, letras, fitas, referências e itens do Mural. **"+":** gravar ideia, ideia escrita, salvar no mural.

## Decisões
- **Áudio no Google Drive** (pasta "Nucleus Estúdio", escopo `drive.file`). O aparelho envia direto ao Drive numa sessão de envio aberta pelo servidor (a Vercel só aceita 4,5 MB por pedido). Para ouvir, uma rota nossa repassa o arquivo com Range. O Supabase guarda só os dados e os picos da onda. Sem internet, a gravação fica numa fila no aparelho e sobe depois.
- **Imagens do Mural** no bucket `mundo` (WebP 1600 px, ~150 KB), servidas por `/api/foto-mundo`.
- **Tom e BPM no aparelho:** `pitchy` (MIT, 33 KB) + detector de tom próprio em `lib/` (perfis de Krumhansl, com teste); BPM com `web-audio-beat-detector` (MIT, 42 KB). Essentia.js descartado (AGPL, 10 MB).
- **Spotify:** os dados de áudio (tom, BPM) estão fechados para apps novos desde 27/11/2024; nada vem do Spotify além de busca, player e posição. O app do Nucleus é do plano "Personal" (ex-modo de desenvolvimento: Premium, até 5 usuários); a redução de endpoints de fev/2026 foi adiada para apps que já existiam.
- **Regra da IA para o Estúdio** (Gemini, a pedido, sempre como rascunho ao lado, nunca troca o texto sozinho):
  - vai: a letra da música aberta (rimas com sentido, versos alternativos, conferir métrica); tom, acordes e clima (sugerir progressões); título e conceito; **o áudio de uma fita, para transcrever a letra cantada**;
  - nunca vai: pessoas, Diário, Finanças, áudio de mix e master. O Mural não usa IA.
  - Sílabas, rimas, transposição e campo harmônico funcionam sempre sem IA (lógica pura, com teste).
- **Agenda:** camada "Estúdio" só de leitura, com o que você fez no dia ("gravou 2 ideias · Fulana foi para Mix"). Nada de planejar sessões, nada de avisos.
- **Ligações:** só Música (referências, "virar referência", atalho "No Estúdio" na faixa que é referência), Sala de teclado (M18, ainda não existe: o desenho do teclado fica pronto para ela), "+" e Ctrl K. O Mural liga a Livros e Filmes (frases) e ao próprio Estúdio.
- **Backup:** todas as tabelas do Estúdio e do Mural; os áudios já estão no Drive; as imagens do Mural são copiadas para o Drive (subpasta "mural").
- Visual: identidade do Nucleus (Archivo, títulos itálicos 900, skewX, `--mola`, claro e escuro, iPhone até 700px), com faixa magenta no alto de cada tela. Sem 3D.

## Telas
Mesa (início), Fitas (parede), Gravar (iPhone: botão gigante), Música (letra, cifra, estrutura, áudios, referências, etapas), Modo palco, Projeto, Mural (paredes; cortiça no PC, mosaico no iPhone).

## Dados (proposta)
Projeto, música (tom, BPM, compasso, etapa, etapas puladas, projeto), fita (áudio ou texto, tom e BPM detectados e confirmados, aparar, marcadores, música), áudio (versão: beat, voz, bounce, mix, master; arquivo no Drive; picos; marcas de bloco), bloco (tipo, nome, compassos, energia, tom/BPM opcional, ordem), linha de letra (bloco, texto com acordes em ChordPro), versão da letra (automática ou nomeada), rascunho, referência (Spotify/YouTube, tempo, nota, etiqueta, bloco), etapa (lista-modelo), item de checklist (modelo ou extra, feito), anexo, palavra da lista de rimas, parede, item do mural (tipo, posição x/y, giro, tamanho, ordem, paleta, fonte Livro/Filme).

## Fora
- 3D e ilustração de sala.
- Lançamento e distribuição.
- Violão, capotraste e afinação nos diagramas.
- Edição de áudio de verdade (cortar o meio, juntar) e alinhar voz com beat.
- Setlists, prazos, planejar sessões na Agenda, avisos.
- Custos e Finanças; capa (envio, paleta, IA).
- Ligações com Pessoas (parceiros), Diário, Tarefas e Estudos.
- Mural: IA, Casa e Guarda-roupa.
- Web MIDI (não existe no iPhone).

## Riscos
- **Tela bloqueada corta o microfone** no PWA do iPhone: gravação só com a tela acesa; testar no aparelho.
- **Wake Lock** no PWA instalado só a partir do iOS 18.4.
- **`.opus` do WhatsApp:** confirmar se o Safari decodifica; se não, a conversão vai para o PC.
- **Detecção de tom** erra em melodia cantarolada; **BPM** não faz sentido em ideia sem ritmo. Mitigado com a 2ª opção, tap tempo e "sem tempo fixo".
- **Latência do iPhone** ao gravar por cima do beat: por isso os arquivos ficam separados, sem alinhar.
- **Drive:** a rota que repassa o áudio passa pela Vercel (cota de transferência do Hobby); o token do Google precisa do escopo `drive.file` já concedido.
- **Spotify:** pode fechar mais endpoints do plano Personal; a referência continua funcionando como link com tempo.
- **Tamanho do dicionário de rimas** (`dicts-br`): conferir ao baixar; servido em pedaços por terminação se for grande.
- **Bucket de 1 GB** dividido com as fotos: o Mural comprime e o backup copia para o Drive.
