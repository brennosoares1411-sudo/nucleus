# Estúdio (M2) com o Mural de inspirações (M82)
Decisões fechadas no grilling de 18/12/2026 (5 rodadas). Só **produção**: nada de lançamento nem distribuição.
Área nova **Estúdio**, magenta `#ff4fb0`, com dois itens no menu: **Estúdio** (`/estudio`, atalho `g q`) e **Mural** (`/mural`, atalho `g y`).

**Reforma de 22/12/2026** (`prompts/estudio-teclado-reforma.md`): telas feitas do zero. "Escopo" e "Telas" abaixo descrevem o que existe hoje; onde "Decisões" falar de mesa, fitas, etapas ou cortiça, vale o que está aqui.

## Quem usa
- Toca teclado e canta; o principal é produzir com beats e samples, no **FL Studio** (às vezes Ableton). Compõe sozinho, de jeitos variados.
- Hoje guarda as ideias como áudios no WhatsApp para si mesmo.
- Sabe o básico de teoria e quer aprender: o campo harmônico é um guia, não uma tabela.
- iPhone para capturar (ideias, áudios); PC para escrever com calma e fazer brainstorm.
- Não toca para ninguém (ainda): modo palco sem setlists.

## Escopo
- **Tudo é música.** Gravou, já é uma música; não existe caixa de fitas. Gravações soltas antigas (e as do Atalho "Ideia musical") aparecem na lista como músicas.
- **Início (`/estudio`):** à esquerda a última música, inundada com a cor dela, com "Continuar" e o áudio mais novo; à direita todas as músicas, com busca por título ou letra e filtro por projeto. **Gravar** a um toque.
- **Cor por música:** calculada pelo id, ou escolhida em "Mais" (coluna `cor`, migração 0055; sem ela, só não dá para escolher).
- **Gravar (tela cheia sobre qualquer lugar):** AAC mono, até 15 min, tela acesa. Fila de envio ao Drive no aparelho, com o estado à vista.
- **A música (`/estudio/musica/[id]`):** a letra é o centro, editada num texto só (linha com # abre uma parte). O player fica embaixo, sempre no mesmo lugar, com o microfone ao lado. Rimas da palavra e rascunho solto à vista.
- **Só a pedido:** cifra sobre a letra, sílabas poéticas, estrutura (blocos, compassos, energia), versões da letra, IA (rascunho ao lado).
- **Áudios:** uma lista só, com um player; tipo (beat, voz, bounce, mix, master), marcadores, aparar, tom e BPM no aparelho, comparar no mesmo ponto, voz por cima.
- **Referências** do Spotify e do YouTube com tempo marcado; **projetos** criados à mão.
- **Mural (`/mural`):** imagens, frases, cores e links num mosaico automático, do mais novo ao mais antigo. Cada item se liga a uma música, a um projeto, a um grupo com nome (as paredes antigas) ou a nada. Ctrl V cola; paleta de 5 cores tirada no aparelho; uma frase vai para o rascunho da música. `?p=<parede>` e `?musica=<id>` abrem filtrado.
- **Saiu da tela, com os dados guardados:** etapas e checklist, campo harmônico e tocar a progressão, modo palco, posição, giro e tamanho dos itens do Mural.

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
Início, Gravar, Música (letra e player; painéis Cifra, Estrutura, Áudios, Referências, Versões, Mais) e Mural. Links antigos seguem valendo: `/estudio/fitas?fita=` e `?musica=`, `/estudio/gravar?escrever=`, `/estudio?novo=1`.
Código: base comum em `base-musica.tsx/.css` (prefixo `nm-`), Estúdio `el-`, Mural `mr-`.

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
