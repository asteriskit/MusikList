# MusikList

Aplicação web simples para montar repertórios musicais e gerar mensagens formatadas para compartilhar no WhatsApp.

## MVP

- Cadastro do evento e data.
- Inclusão, edição, reordenação e remoção de músicas.
- Dados de compositor/intérprete, observação e link do material.
- Prévia automática da mensagem no formato do WhatsApp.
- Cópia do texto e abertura do WhatsApp com a mensagem preenchida.
- Histórico local de repertórios.
- Consulta de uso anterior por título normalizado (ignora maiúsculas, acentos e pontuação).
- Sugestões de títulos parecidos, sem alterar ou mesclar registros automaticamente.

## Tecnologias

- HTML semântico
- CSS responsivo
- JavaScript nativo com ES Modules
- localStorage

Sem backend, autenticação, banco de dados ou etapa de build.

## Executar localmente

Como o projeto usa módulos JavaScript, execute por um servidor HTTP local. Por exemplo:

```bash
python -m http.server 8000
```

Acesse http://localhost:8000.

Também pode ser publicado diretamente na Vercel como projeto estático, sem comando de build e com a raiz do repositório como diretório de saída.

## Armazenamento e privacidade

Os repertórios são armazenados no localStorage do navegador. Eles não são sincronizados entre dispositivos e podem ser perdidos se os dados locais do navegador forem apagados.

## Próximas evoluções

- Importar/exportar backup dos repertórios.
- Avaliar necessidade de uma biblioteca musical estruturada.
