# Mundo: refazer por completo

A área Mundo (Pessoas, Lugares e Banca) está muito feia e confusa. Quero melhorar **totalmente**, no nível da Cultura nova. Ordem obrigatória, **sem mexer no app antes de eu aprovar o protótipo**:
1. abrir as três páginas de hoje e me dizer, em uma lista curta, o que está confuso e por quê;
2. grilling extenso, com perguntas de escolha (use a ferramenta de perguntas) e uma recomendação em cada uma;
3. um protótipo só, clicável, com as três páginas, tema claro e escuro, PC e iPhone, com dados de exemplo realistas (muitas pessoas, nomes longos, sem foto, listas vazias);
4. depois da minha aprovação, aplicar no app.

Responda em português.

## O que existe hoje
- **Pessoas** (`app/(app)/pessoas/`): lista com hierarquia à esquerda e ficha ao lado. Ficha: linha do tempo, vocês viram juntos, lugares, saem juntos, família, sobre. No menu "…": árvore, presentes (com amigo secreto), grupos e encontros, importar contatos, revisar contatos. Aniversários em aba.
- **Lugares** (`app/(app)/lugares/`): lista e mapa à esquerda, ficha ao lado. Ficha: visitas, com quem, fotos, pedir de novo, endereço, mora aqui, outras casas. Também: guia de onde comer, sorteio, importar do Google Maps, categorias livres.
- **Banca** (`app/(app)/banca/`): jornal em papel creme, manchete, uma seção por assunto, leitor dentro do app; fontes e assuntos na engrenagem.
- O que cada módulo faz: `modulos/pessoas.md` e `modulos/lugares.md`. Podem estar atrás do código; se não baterem, vale o código.

## O que me incomoda
- Feio: não tem a cara do resto do app novo.
- Confuso: não sei onde está cada coisa nem o que olhar primeiro.

## Pergunte no grilling (pelo menos)
**Geral**
- O que eu faço de verdade em cada página, com que frequência, e o que nunca usei (candidato a sair ou ir para o menu).
- O que incomoda mais: excesso de coisas, textos, cores, lista e ficha lado a lado, abas, menu "…".
- Cada página com a sua cara (como os objetos de cada mundo na Cultura) ou as três iguais.
- A Banca combina com o Mundo ou deve ir para outra área?

**Pessoas**
- O que quero ver ao abrir: quem faz aniversário, quem não vejo há tempo, os mais próximos, busca.
- Formato: destaque e fileiras como na Cultura, mural, lista, por grupo. E no iPhone.
- Ficha: página, painel lateral ou folha; o que vem primeiro; o que fica recolhido.
- Pessoas não têm foto (decidido antes): continua assim? Se sim, como diferenciar uma da outra sem parecer lista de contatos (inicial, cor, desenho).
- Árvore, presentes, grupos, importar e revisar: quais merecem lugar visível.

**Lugares**
- O que quero ao abrir: decidir aonde ir, lembrar aonde fui, achar um endereço.
- Mapa como protagonista, só como apoio ou aba separada.
- Quero ir / já fui, categorias, guia e sorteio: o que junta e o que sai.
- Fotos das visitas em destaque? O que mostrar quando o lugar não tem foto.
- Como registrar uma visita do jeito mais rápido no iPhone.

**Banca**
- Manter a cara de jornal ou refazer com o tema do app.
- Quantas notícias por vez, o que mostrar primeiro, e se o assunto deve pesar mais que a fonte.

**Entre as três**
- O que ligar: pessoa e lugar, visita e quem foi, aniversário e presente, lugar e agenda.

## Referência de qualidade
A Cultura nova: `app/(app)/cultura-nova.tsx` (destaque e fileiras), `painel.tsx` (detalhe em painel lateral no PC e folha no iPhone), `descobrir-fileiras.tsx` (cada fileira com formato próprio). Reaproveite o que servir, sem copiar a cara: o Mundo é outro assunto.

## Regras
- Custo zero: só planos grátis. IA só o Gemini grátis e só quando eu peço.
- **Nada de Pessoas vai para a IA.** Endereço de casa fica só em Lugares e não sai do Nucleus.
- Não perder dado nem função sem me perguntar. Se precisar de migração, me avise para eu rodar no Supabase.
- Tema do app, claro e escuro. Sem 3D.
- Classes de CSS com prefixo próprio: `globals.css`, `caderno.css` e outros têm classes curtas globais (`.tx`, `.bx`, `.mk`, `.fita`, `.topo`, `.art`, `.lado`, `.larga`) que já quebraram telas novas.
- Economize tokens: leia só o necessário. No fim, `tsc`, `next build`, os `lib/*.check.ts` e **uma** conferência visual no PC e no iPhone com dados falsos. `lib/testes.check.ts` já falha hoje (espera 33 itens, há 34) e não tem a ver com isto.
- Sem pull request. Depois de aplicado e conferido, mandar para o `main` (a Vercel publica dele).
