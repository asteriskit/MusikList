# MusikList

Aplicação web estática para organizar repertórios musicais por momentos, cenas ou atos e gerar mensagens para WhatsApp.

## MVP

- Cadastro de eventos e data opcional.
- Agrupamentos independentes com nome livre (ex.: Dízimo, Abertura, Cena 1).
- Uma ou mais músicas por agrupamento, com ordenação independente.
- Música pode ser adicionada sem link de material.
- Título obrigatório; compositor/intérprete, observação e link opcionais no repertório.
- Prévia, cópia e abertura de mensagem no WhatsApp.
- Histórico local de repertórios e consulta de uso por título.
- Biblioteca local de músicas completas: título, compositor/intérprete e link obrigatórios para inclusão.
- Sugestões de títulos semelhantes sem mesclar registros.

## Tecnologias

HTML semântico, CSS responsivo, JavaScript nativo com ES Modules e localStorage. APIs serverless na Vercel, Neon Postgres e Neon Auth (Managed Better Auth) para autenticação administrativa.

## Executar localmente

```bash
python -m http.server 8000
```

Acesse http://localhost:8000.

## Armazenamento

Histórico e biblioteca ficam no localStorage deste navegador e não são sincronizados entre dispositivos. Limpar os dados do navegador pode apagá-los.
