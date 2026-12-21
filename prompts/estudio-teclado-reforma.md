# Estúdio e Teclado: refazer do zero

Não gosto de **NADA** do Estúdio nem do Teclado de hoje. Não é para arrumar: é para repensar as telas inteiras, o caminho entre elas e o visual. Ordem obrigatória, **sem mexer no app antes de eu aprovar o protótipo**:
1. abrir todas as telas de hoje (PC e iPhone, com dados falsos) e me dizer, em uma lista curta por área, o que está ruim e por quê;
2. grilling extenso, com perguntas de escolha (use a ferramenta de perguntas) e uma recomendação em cada uma;
3. **três direções bem diferentes entre si**, só com duas telas cada: a música aberta no Estúdio e a música aberta no Teclado. Têm que mudar a estrutura, não só a cor. Eu escolho uma ou misturo;
4. um protótipo só, clicável, da direção escolhida, com todas as telas das duas áreas, claro e escuro, PC e iPhone, com dados realistas (títulos longos, 1 música e 40 músicas, letra comprida, música sem áudio, sem letra, sem cifra, tudo vazio);
5. depois da minha aprovação, aplicar no app.

Responda em português.

## O que vale e o que não vale do que já foi decidido
- **Não vale mais** nenhuma decisão de visual ou de organização: mesa de som com faders, fitas cassete, visor LCD, "Console", caderno pautado, bolinhas do índice, "Ajustes" com tudo dentro. Eu aprovei protótipos disso e não gostei do resultado. Não use como ponto de partida e não traga de volta com outro nome.
- `modulos/estudio.md`, `modulos/teclado.md`, os dois `-plano.md` e `prototipos/m2-estudio` e `prototipos/m18-teclado` servem só para saber **o que cada função faz** e os limites técnicos. Podem estar atrás do código; se não baterem, vale o código.
- **Continua valendo:** os dados salvos, a lógica com teste em `lib/`, a privacidade da IA, o áudio no Drive e quem eu sou (abaixo). Se achar que algo disso também precisa mudar, pergunte.

## Quem usa (confirme no grilling, pode ter mudado)
- Estúdio: canto e toco teclado; o principal é produzir com beats e samples no FL Studio (às vezes Ableton), sozinho. Gravo ideias no iPhone; escrevo letra com calma no PC. Teoria: sei o básico.
- Teclado: 61 teclas, sem cabo no computador. Estou começando, não leio partitura. Pratico com o iPhone na estante, 10 a 30 min.

## O que existe hoje
**Estúdio** (`app/(app)/estudio/`)
- **Mesa** (`tela-mesa.tsx`): um canal com fader por música, agrupado por projeto; a altura é a etapa. Gaveta de fitas soltas e botão flutuante de gravar.
- **Fitas** (`fitas/`): áudios e ideias escritas, com filtros e detalhe ao lado: aparar, marcadores, tom e BPM detectados, baixar em WAV, transcrever a letra com a IA, virar música ou entrar em uma.
- **Gravar** (`gravar/`): botão grande, onda ao vivo, fila sem internet.
- **Música** (`musica/[id]/`): cabeçalho com tom, BPM e etapa; estrutura em blocos com energia; letra com sílabas, rimas, cifra, rascunho e versões; harmonia; versões de áudio com A/B; referências do Spotify e do YouTube; etapas e links; modo palco.

**Teclado** (`app/(app)/teclado/`)
- **Início** (`tela-caderno.tsx`): "Hoje" (sugestão do dia, minutos da semana, sequência) e a lista de músicas; nova música por cifra colada ou por busca com a IA.
- **Música** (`[id]/tela.tsx`, 700 linhas): só acordes ou acordes + melodia; cifra, rolo de notas ou partitura; teclado na tela; andamento, trecho em laço e aula passo a passo. Em "Ajustes" há 9 grupos: mãos, tom e versão fácil, tocar, aula, tempo e melodia, microfone, como você está, editar, original e IA. Também vídeos e gravações mensais com A/B.
- **Exercícios** (`exercicios/`): ler notas, campo harmônico, inversões, escalas, afinador, extensão da voz.

O **Mural** (`app/(app)/mural/`) está na mesma área do menu. Não falei dele: pergunte se entra; sem resposta, não mexa.

## Pergunte no grilling (pelo menos)
Eu disse "não gosto de nada", então descubra o que isso quer dizer antes de propor. Pergunte com telas de hoje na mão, uma por uma.

**Geral**
- O que me faz não usar: feio, confuso, lento de chegar ao que quero, coisas demais, ou não resolve o que preciso?
- O que usei de verdade no último mês, o que usei uma vez, o que nunca abri. O que nunca abri é candidato a sair ou a ir para o menu.
- Se cada área pudesse fazer **uma coisa só** muito bem, qual seria?
- Que aplicativos (de música ou não) eu gosto de usar, e o que neles é bom. Que telas do próprio Nucleus eu gosto.
- Parecido com um objeto (instrumento, mesa, papel) ou app limpo sem imitar nada?
- Estúdio e Teclado: separados, juntos numa área só com uma lista de músicas, ou um dentro do outro? E os nomes, ficam?
- Cor: manter o magenta, trocar, ou cada música com a sua cor?

**Estúdio**
- O que quero ver ao abrir: continuar a última música, gravar, ideias soltas, ou todas as músicas?
- O caminho de uma ideia: gravei no iPhone, e depois? O que acontece hoje com as minhas gravações paradas?
- Ideia solta e música precisam ser duas coisas diferentes?
- Música aberta: o que é o centro (a letra, o áudio, a estrutura)? O que aparece junto e o que só abre quando peço?
- Etapas (Ideia até Pronta) servem para algo? Projetos servem?
- Escrever letra: sílabas, rimas, cifra, rascunho e versões, quais eu uso enquanto escrevo e quais atrapalham na tela?
- O que o FL Studio já faz e o Nucleus não precisa repetir?

**Teclado**
- O que quero ao sentar para tocar: começar em um toque, escolher a música, ou seguir uma lição?
- Música aberta: cifra com letra, notas caindo, teclado na tela ou partitura: qual ajuda mesmo, e quais saem?
- O que preciso alcançar com a mão ocupada, com o iPhone na estante (tocar, voltar o trecho, andamento, próximo passo)? De que distância eu leio?
- iPhone em pé ou deitado?
- Montar uma música (colar cifra, acertar o tempo, pôr a melodia) é chato? Onde eu desisto?
- Aula, microfone, exercícios, gravações mensais, vídeos, meta e sequência: o que me ajuda, o que ignoro, o que cobra demais?

**Entre as duas**
- Tocar no Teclado uma música minha do Estúdio; ligação com Música, Estudos e Agenda: o que mantém.

## O que o resultado precisa ter
- Dá para entender cada tela em 5 segundos, com **uma** ação principal clara.
- iPhone: gravar uma ideia em um toque a partir do Estúdio; começar a praticar em no máximo dois a partir do Teclado.
- Controles de tocar grandes e sempre no mesmo lugar. Durante a prática, nada que não seja da prática.
- Nada de gaveta com 9 grupos de ajustes: cada controle fica perto do que ele muda, ou sai.
- Cada área com cara própria, mas claramente do mesmo app.

## Referência de qualidade
Nível de acabamento e de clareza da Cultura e do Mundo novos (`cultura-nova.tsx`, `painel.tsx`, `mundo-novo.tsx`). **Não copie o formato** de destaque e fileiras por hábito: aqui se escreve, se grava e se toca, não se navega por um catálogo. Reaproveite só o que servir.

## Regras
- Custo zero: só planos grátis. IA só o Gemini grátis e só quando eu peço, sempre como rascunho. A melodia nunca vem da IA. Gravações de prática, áudio do microfone, mix e master nunca vão para a IA.
- Não perder dado (músicas, letras, versões, fitas, áudios, gravações, prática). Tirar função só depois de eu dizer que sim, com a lista do que sai. Se precisar de migração, me avise para eu rodar no Supabase.
- Não reescrever o que funciona por baixo sem motivo: `lib/estudio*`, `lib/teclado*`, `lib/teoria.ts`, `lib/chordpro.ts`, a fila de envio, o motor de som, a análise de áudio. O problema são as telas.
- Links que vêm de fora continuam funcionando: `/estudio/musica/[id]`, `/estudio/fitas?fita=` e `?musica=`, `/estudio/gravar?escrever=`, `/teclado/[id]?trecho=` e `?gravar=`, os Atalhos do iPhone, o "+", o Ctrl K, os atalhos `g q` e `g z`. Se uma rota mudar, redirecione.
- Limites do iPhone: tela bloqueada corta o microfone, não há MIDI, e o som precisa de um toque para começar. O que só dá para testar no aparelho, me diga no fim.
- Tema do app, claro e escuro. Sem 3D. Respeitar `prefers-reduced-motion`.
- Classes de CSS com prefixo próprio (`es-` e `tc-` já têm outros usos: confira antes de escolher). `globals.css`, `caderno.css` e outros têm classes curtas globais (`.tx`, `.bx`, `.mk`, `.fita`, `.topo`, `.art`, `.lado`, `.larga`) que já quebraram telas novas. Apague o CSS velho que ficar sem uso.
- Economize tokens: leia só o necessário. No fim, `tsc`, `next build`, os `lib/*.check.ts` e **uma** conferência visual no PC e no iPhone com dados falsos. `lib/testes.check.ts` já falha hoje e não tem a ver com isto.
- Ao terminar, atualize `modulos/estudio.md` e `modulos/teclado.md` com o que passou a valer.
- Sem pull request. Depois de aplicado e conferido, mandar para o `main` (a Vercel publica dele).
