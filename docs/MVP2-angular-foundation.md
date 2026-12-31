# MVP2 — Fundação Angular

## Estado atual

A aplicação Angular foi inicializada e o fluxo de autenticação (login, OTP e redefinição de senha) foi implementado com componentes standalone.

**A migração das telas ainda não está concluída.** As páginas de início, detalhe do evento e administração continuam servidas pelos arquivos HTML antigos e por seus módulos JavaScript. As rotas Angular correspondentes ainda usam componentes provisórios. Portanto, o fato de essas telas aparecerem no Preview não significa que já foram migradas para Angular.

## Stack

- Angular 21.2.28.
- TypeScript 5.9.3.
- Angular Router e HttpClient.
- Componentes standalone.
- Node.js 22.x, definido nas configurações do projeto Vercel.

## Organização Angular

```text
src/
├── main.ts
├── index.html
├── styles.css                 # estilos globais e tokens
└── app/
    ├── app.config.ts
    ├── app.routes.ts
    ├── app.component.ts       # shell da aplicação
    ├── app.component.html
    ├── app.component.css
    ├── core/
    │   └── auth/              # autenticação, sessão e guards
    ├── features/
    │   └── authentication/    # login, OTP e redefinição
    └── shared/                # componentes compartilhados
```

Cada componente Angular deve manter TypeScript, template HTML e estilos CSS em arquivos separados. Regras de negócio e acesso a APIs devem ficar em serviços, não nos componentes de apresentação.

## CSS legado

Os blocos `<style>` das páginas HTML antigas foram extraídos para arquivos em `styles/pages/`. As páginas passaram a carregar folhas externas. Os componentes Angular também usam arquivos HTML e CSS externos.

Isso remove estilos embutidos no HTML, mas não converte essas páginas para Angular. Os estilos legados só devem ser removidos quando a respectiva tela tiver sido migrada e validada.

## Próximas etapas de migração

1. Criar o layout compartilhado e a estrutura de componentes reutilizáveis.
2. Migrar a página inicial e o detalhe do evento para features Angular.
3. Migrar a administração por áreas funcionais, preservando regras e contratos existentes.
4. Centralizar chamadas HTTP, tratamento de erros e estado de carregamento nos serviços adequados.
5. Remover páginas e scripts legados somente depois da validação funcional equivalente.

## Restrições

- Preservar APIs Vercel, Better Auth, Resend e Neon.
- Não alterar schema ou dados do banco nesta etapa.
- Não implementar funcionalidades novas do MVP2.
- Não alterar `dev` ou `main`; trabalhar somente na branch `feature/mvp2-angular-architecture`.
- Não publicar em produção nem consolidar a branch sem autorização explícita.

## Validação

O build e os testes devem ser executados após cada etapa. A migração de cada tela só será considerada concluída após validar comportamento, responsividade, autenticação/permissões aplicáveis e integração com as APIs.
