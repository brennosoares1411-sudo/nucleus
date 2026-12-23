# Currículo (23/12/2026)
## Decisões
- Só o Currículo saiu da lista de 50 ideias. Segundo cérebro ficou para depois.
- Sem sugestão vinda dos Estudos: os cursos de lá não dão certificado.
- Certificados vêm de uma pasta do Drive, com subpastas. O Google só libera a leitura do Drive inteiro (`drive.readonly`); o código consulta só a pasta escolhida.
- O Gemini monta as versões a partir da vaga colada. Vão a vaga e o conteúdo profissional, sem nome, telefone, e-mail e links. Os PDFs são lidos no aparelho e nunca vão, porque alguns têm RG, CPF e nascimento.
## Como não inventar
- Cada trecho volta com os códigos da base que o sustentam. Sem ligação, com número novo ou com fato de outro emprego, fica em amarelo até você conferir.
- Em português, cargo, empresa, datas, curso e instituição vêm sempre da base. Em inglês são tradução, editável.
- Requisito "comprovado" sem prova vira "falta".
## Telas
Vagas (colar, comparar, folha, carta, andamento), Base (salva sozinha), Certificados (para conferir, conferidos, fora).
## Dados
`curriculo_base` (um documento por usuário), `curriculo_certificados`, `curriculo_vagas` (análise e versão em jsonb). Entram no backup.
## Arquivo
Uma coluna, sem tabela, ícone ou foto. PDF por `pdf-lib` com texto de verdade; Word montado com `fflate`.
