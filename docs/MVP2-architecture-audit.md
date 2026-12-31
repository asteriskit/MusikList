# MVP2 — Auditoria e plano de migração arquitetural

## Contexto e limites
- Branch de trabalho: feature/mvp2-angular-architecture, criada a partir de dev.
- Produção (main), banco de produção, variáveis e domínio de produção não fazem parte desta etapa.
- Não gerar Preview/deployment sem autorização explícita.
- Migrar somente funcionalidades existentes do MVP1. Não antecipar módulos novos do MVP2.

## Diagnóstico do código atual
### Frontend
- Aplicação sem framework: HTML, CSS e JavaScript ES Modules.
- src/app.js tem aproximadamente 916 linhas e concentra estado da tela administrativa, eventos de interação, operações de repertório, biblioteca, histórico, publicação, backup e renderização DOM.
- admin.html é a tela administrativa principal; index.html é a página pública; evento.html é o detalhe público do repertório; login.html e reset-password.html tratam autenticação e redefinição.
- Há lógica de apresentação e manipulação de DOM misturada com orquestração de operações e estado global.
- Existem estilos globais em styles.css, mas páginas públicas também possuem estilos e scripts próprios. Isso aumenta o risco de divergência visual e duplicação.
- Já existem módulos úteis que devem ser avaliados e reaproveitados: src/domain/repertoire.js, src/services/*, src/auth.js e src/server/*.

### Backend
- As rotas existentes em api/ são Vercel Functions e devem ser preservadas nesta migração.
- Endpoints atuais incluem autenticação, administração, eventos, repertórios, músicas, mensagem inicial, página pública e health check.
- As rotas acessam Neon/PostgreSQL e Better Auth. Não há justificativa nesta fase para reescrever o backend ou alterar o modelo de dados.
- A auditoria detalhada de cada endpoint e seus contratos deve ser concluída antes de alterar qualquer API.

### Testes e build
- O projeto atual usa node --test; package.json ainda não contém Angular CLI, dependências Angular ou scripts de build Angular.
- A migração deverá introduzir build e testes do Angular sem remover os testes atuais até que suas regras estejam cobertas na nova aplicação.

## Arquitetura-alvo proposta
```text
src/
  app/
    core/       # auth, http, layout, services, guards
    shared/     # components, directives, pipes, utils
    features/
      public-home/
      event-detail/
      authentication/
      repertoire/
      library/
      event-management/
      initial-message/
    app.routes.ts
    app.config.ts
  styles/       # tokens e estilos globais
api/            # Vercel Functions existentes, preservadas
db/migrations/  # sem alterações nesta etapa
tests/
```
A estrutura final poderá ser ajustada após mapear cada tela e contrato. Não criar módulos futuros (músicos, instrumentos, ensaios, gestão de permissões) nesta etapa.

## Regras de implementação
### Responsabilidade única
- Componentes cuidam da apresentação e interação da própria área.
- Serviços Angular coordenam chamadas HTTP e operações de aplicação.
- Regras puras de domínio ficam isoladas, sem dependência de DOM ou Angular quando possível.
- APIs permanecem responsáveis por autenticação/autorização no servidor, validação de entrada, regras do backend e persistência.
- Repositórios/adaptadores de dados só serão criados quando houver uma fronteira de persistência que justifique a abstração; evitar camadas artificiais.

### Reuso
- Centralizar cliente HTTP, tratamento padronizado de erros, estado de carregamento, formatação de datas/textos e validações realmente compartilhadas.
- Componentes compartilhados candidatos: cabeçalho/identidade visual, botão, campo de formulário, feedback/status, estado vazio, indicador de carregamento, card, modal/diálogo e confirmação.
- Componentes específicos de domínio (ex.: card de música ou grupo) ficam na feature correspondente e são reutilizados onde houver o mesmo comportamento.
- Não criar componente genérico excessivamente configurável para casos que não compartilham comportamento real.

### Nomenclatura
- Classes e componentes com nomes de domínio e sufixos claros: RepertoireEditorComponent, SongFormComponent, SongCardComponent, LibraryService.
- Métodos com verbo + intenção: loadRepertoires, saveRepertoire, publishEvent, normalizeSongTitle.
- Evitar nomes vagos (handleData, process, doAction, utils) e abreviações.
- Uma função deve ter uma razão principal para mudar; dividir funções longas por etapas nomeadas e testáveis.

### Usabilidade e desempenho
- Preservar os fluxos atuais e os textos/regras funcionais do MVP1.
- Exibir feedback imediato de carregamento/salvamento, bloquear submissões duplicadas e apresentar erros recuperáveis.
- Evitar recarregar listas completas quando uma atualização local pontual for suficiente.
- Manter acessibilidade: rótulos, foco visível, navegação por teclado e mensagens com aria-live.
- Preservar comportamento responsivo e validar em telas pequenas.

## Sequência de migração
1. Fundação: Angular, TypeScript, build local, roteamento, tema/tokens e layout compartilhado. Manter as páginas antigas intactas durante a transição.
2. Acesso: login, OTP/2FA, sessão, logout e redefinição de senha, mantendo Better Auth e endpoints atuais.
3. Área pública: página inicial, listagem de eventos publicados e detalhe do repertório.
4. Área administrativa — estrutura: layout e componentes compartilhados; carregar dados pelas APIs existentes.
5. Área administrativa — funcionalidades: edição de eventos/grupos/músicas, biblioteca, histórico, publicação, mensagem inicial e backup.
6. Verificação: testes de domínio/serviços/componentes, build de produção local e roteiro de regressão funcional do MVP1.
7. Homologação: somente após validação local e autorização do usuário, preparar Preview no ambiente dev.

## Critérios para encerrar a migração
- Todas as telas e fluxos existentes do MVP1 estão disponíveis no Angular.
- Contratos das APIs e esquema do Neon permanecem compatíveis.
- Autenticação e permissões são verificadas no servidor, não apenas por guards do Angular.
- Componentes e serviços comuns são reutilizados sem duplicação desnecessária.
- Funções e métodos têm responsabilidade clara e nomes significativos.
- Testes existentes e novos passam; build Angular conclui sem erros.
- Não houve alteração em main, banco/variáveis/domínio de produção nem deployment sem autorização.