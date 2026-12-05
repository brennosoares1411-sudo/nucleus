# Fase 4: Guarda-roupa

Vamos construir a fase 4 do Nucleus. Antes de qualquer coisa, leia `PLANO.md`, `ROADMAP.md`, `DESIGN.md`, `TESTES.md`, `modulos/guarda-roupa.md`, `modulos/inicio.md` e `modulos/diario-anotacoes.md`. As decisões ali estão fechadas: não refaça o grilling. Pergunte só o que faltar e mudar o que você vai fazer, em perguntas numeradas com recomendação.

## Onde estamos (05/12/2026)
- Fases 0, 1, 2 e 3 concluídas e publicadas. Último commit em `brennosoares1411-sudo/nucleus` (`main`). App em `https://nucleus-sv1r.vercel.app`, funções em `gru1` (São Paulo).
- **Testes ficam para o fim.** Não peça para eu testar ao fim de cada leva: acrescente ao `TESTES.md` uma seção "Fase 4" com o que eu devo conferir, numerada, no mesmo formato das outras.
- Guarda-roupa é da área **Casa** (cor `--casa`, âmbar), em `/guarda-roupa` (já listado em `lib/areas.ts`, falta `pronto: true`).
- Já existe e deve ser reaproveitado, não refeito:
  - **Casco** (`app/(app)/casco.tsx`): menu, barra do iPhone, busca Ctrl K (`app/(app)/acoes-busca.ts`; incluir peças e looks) e o "+" (`app/(app)/itens.tsx`, `useItens().abrir`). "Peça" entra no "+" como mais um tipo, como Pendência e Mercado na fase 3.
  - **Início** (`app/(app)/page.tsx`): ganha o cartão "look e clima" (sugestão do dia).
  - **Agenda** (`lib/agenda.ts`, `carregarPeriodo`): os eventos do dia ajudam a sugerir a ocasião do look. Não precisa de camada nova.
  - **Gemini** (`lib/gemini.ts`, `geminiJSON` aceita texto, `inline_data` e `file_data`; chave já em `.env.local` e na Vercel): sugerir tipo, cor, estação e ocasião a partir da foto da peça. Sempre com revisão antes de salvar. Fotos de roupa podem ir ao Gemini; dados pessoais nunca.
  - **Fotos**: na fase 3 a foto da receita é comprimida no aparelho (canvas → JPEG) e guardada como data URL na coluna, servida por `app/api/receita-foto/[id]/route.ts`. Para dezenas ou centenas de peças, avalie se continua assim ou se vai para o Supabase Storage (1 GB grátis, bucket privado com RLS). Recorte sem fundo precisa de transparência (PNG/WebP, não JPEG).
  - **Notificações** (`lib/avisos.ts`, `app/api/cron/minuto`, tipo desligável em `preferencias.avisos`): só se a sugestão do dia virar aviso matinal. Pergunte antes.
  - **Backup** (`lib/backup.ts`): toda tabela nova entra em `TABELAS`. Fotos em Storage: diga como ficam no backup.
  - **Banco**: migrações `0001` a `0006`. A nova é `0007_guarda_roupa.sql`, com RLS em toda tabela (mesmo loop de políticas da `0002`/`0006`).
  - **Teste rodável** no estilo de `lib/casa.check.ts` (sem imports com alias, `node lib/x.check.ts`) para a lógica que tem regra: sugestão do dia (clima, ocasião, peças pouco usadas, travar peça e pedir outra), estatísticas de uso e a lista doar/vender.
- Lugar do look usado: texto livre até Lugares chegar (fase 6). O look usado é guardado agora; o Diário (fase 5) só lê.
- Wishlist ("comprei" vira peça) chega na fase 6: não construa agora.

## Lições da fase 3 (aplicar aqui)
- A planta tinha editor de cômodos; no fim o usuário preferiu **desenhar uma vez e deixar fixo**, sem editor. Para o armário, pergunte antes se ele quer o armário **fixo, montado por você a partir da descrição/foto dele**, ou um editor. Recomendação: fixo.
- Quando for me guiar em algo que você não vê (Atalho do iPhone, telas de outros apps), não suponha como está montado: crie do zero com passos exatos, ou peça um print antes.

## Pendências que dependem de mim (perguntar no começo)
- Descrever ou fotografar o armário real (portas, cabides, prateleiras, gavetas, sapateira).
- Fotografar algumas peças para teste (de preferência num fundo liso).
- Cidade para o clima da sugestão do dia (ou usar a localização do iPhone).
- Escolher entre os protótipos A (2D) e B (3D).

## Escopo, em levas
- **(a) Armário e peças:** armário que imita o real (compartimentos), peça (foto e tipo obrigatórios; cor, estação, ocasião, tamanho, data da compra e material opcionais), categorias roupas, calçados, acessórios e perfumes, adicionar em lote pelo iPhone com fundo removido no aparelho e Gemini sugerindo com revisão, posição automática opcional no armário.
- **(b) Looks:** montar look em colagem, ocasião, favoritos; look usado por dia (data, lugar em texto, ocasião); calendário de looks.
- **(c) Sugestão e números:** sugestão do dia (clima, ocasião pela agenda, peças pouco usadas; travar peça e pedir outra), cartão no Início, estatísticas de uso, lista doar/vender.

Fora: tudo o que `modulos/guarda-roupa.md` lista como fora (estados de lavagem, tarefa automática de lavar, mala de viagem, custo por uso, preço, marca, cuidados).

## Confirmar na documentação atual antes de decidir
- Remover fundo **no aparelho**, sem servidor: o que o Safari do iPhone oferece hoje e se existe biblioteca leve que rode no navegador (tamanho do download, velocidade no iPhone). Plano B: o "Copiar objeto" das Fotos do iOS, colado no app.
- Gemini lendo foto de roupa (limite grátis atual) para sugerir tipo, cor, estação e ocasião.
- Clima grátis sem chave (ex.: Open-Meteo): previsão do dia por cidade, limites de uso.
- Supabase Storage no plano grátis: limite, imagens privadas, como servir miniaturas.
- Se B (3D): custo no iPhone (peso da biblioteca, bateria). Sem dependência nova se o que já existe resolver.

## Ordem de trabalho
**Etapa A: protótipos. Pare aqui e espere minha escolha.**
- Duas direções já decididas: **A (2D interativo: portas, cabides, prateleiras, gavetas, sapateira)** e **B (3D giratório)**, no padrão do Nucleus (`DESIGN.md`, cor da área Casa). Se tiver uma terceira ideia realmente diferente, pode mostrar.
- Cada direção com: armário, peça, adicionar (lote e revisão), montar look, calendário de looks, sugestão do dia e estatísticas. Claro e escuro.
- HTML estático em `prototipos/fase-4/`, com dados fictícios e botão que alterna para a visualização iPhone. Se eu já tiver descrito o armário, use a descrição nos protótipos. Confira cada um no Chrome com captura de tela antes de me mostrar (protótipo pode; o app real não), a não ser que eu peça para não conferir.

**Etapa B: implementação**, só depois que eu escolher. Faça as levas (a), (b) e (c) em sequência, sem parar para teste entre elas. Pare só quando precisar de algo que só eu posso fazer (SQL, chave, publicar).
- Sem dependência nova se o que já existe resolver.
- Me guie passo a passo no que só eu posso fazer, um passo por vez, esperando minha confirmação, com caminhos exatos de cada tela, explicado como para um leigo. Segredos nunca no chat nem no código; gere-os direto para a área de transferência ou para `.env.local`.
- **SQL:** não use o Claude in Chrome. Copie a migração para a minha área de transferência (`Get-Content -Raw <arquivo> | Set-Clipboard`) e me passe o link do SQL Editor (`https://supabase.com/dashboard/project/gscmatoxjomczysvizid/sql/new`). Eu rodo e conto o resultado. A migração roda antes de publicar o código que depende dela. Atenção: o upsert do Supabase não funciona com índice único parcial.
- Peça autorização antes de cada envio ao GitHub (publicar).
- Não teste o app pelo Claude in Chrome. Rode typecheck, os testes `*.check.ts` e `npx next build` antes de pedir para publicar.

## Pronto quando
- O armário na tela parece o meu; toco num compartimento e vejo as peças.
- Fotografo várias peças de uma vez no iPhone, o fundo sai, o Gemini sugere tipo e cor, eu reviso e salvo.
- Monto um look em colagem e marco que usei hoje (com lugar e ocasião).
- O calendário mostra os looks usados; as estatísticas mostram o que uso pouco; a lista doar/vender funciona.
- A sugestão do dia considera clima, agenda e peças pouco usadas; travo uma peça e peço outra; aparece no Início.
- As tabelas novas (e as fotos) entram no backup.

No fim, diga o que você conferiu (typecheck, testes, build) e o que não, marque as pendências no `ROADMAP.md` e acrescente a seção "Fase 4" ao `TESTES.md`.
