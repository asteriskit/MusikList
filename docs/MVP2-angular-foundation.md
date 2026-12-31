# MVP2 — Fundação e migração Angular

## Arquitetura adotada

- Angular 21 standalone components e Angular Router.
- Organização por domínio: `core/` para serviços e acesso a dados; `features/` para páginas e fluxos; `shared/` para componentes reutilizáveis.
- Cada componente mantém TypeScript e template HTML separados. CSS específico é substituído por utilitários Tailwind sempre que possível.
- Tailwind CSS 4 via PostCSS (`@tailwindcss/postcss`) e tokens de design em `src/styles.css`.
- Neon, Vercel Functions, Better Auth e Resend permanecem como backend e integrações existentes.

## Estrutura atual

```text
src/
├── main.ts
├── index.html
├── styles.css
└── app/
    ├── core/
    │   ├── auth/
    │   └── data/
    ├── features/
    │   ├── authentication/
    │   ├── events/
    │   └── home/
    ├── shared/
    ├── app.config.ts
    ├── app.routes.ts
    └── app.component.ts
```

## Migrado para Angular + Tailwind

- Página inicial: leitura de `/api/public-home`, pesquisa, ordenação e cartões de eventos.
- Detalhe do evento: leitura de `/api/events?id=...`, agrupamentos, músicas, metadados e links de materiais.
- Login: e-mail/senha, OTP, criação de conta e solicitação de redefinição.
- Redefinição de senha.
- Preview da configuração do hero por `?heroPreview=1` e mensagem `orquestraahava:hero-preview`.
- Rotas de compatibilidade para `/evento.html?id=...`, `/login.html` e `/reset-password.html`.

## Tailwind

- Configuração PostCSS em `.postcssrc.json`.
- `src/styles.css` importa Tailwind e define os tokens visuais `ahava-*`.
- Templates Angular usam classes utilitárias; folhas CSS específicas dos componentes migrados foram removidas.
- Não criar `tailwind.config.js`: o projeto usa Tailwind v4 e configuração CSS-first.

## Ainda legado / pendente

- Administração continua na página legada `admin.html`, com `src/app.js` e `styles/pages/admin.css`. A rota Angular `/admin` ainda é provisória e protegida pelo guard.
- `login.html` e `reset-password.html` antigos são mantidos temporariamente para compatibilidade com a página administrativa legada.
- A administração deve ser migrada por áreas funcionais, extraindo serviços, componentes e regras antes de remover os arquivos antigos.

## Regras para a migração

1. Componentes de apresentação não devem acessar Neon nem conter regras de negócio.
2. Chamadas HTTP ficam em serviços em `core/data` ou serviços específicos da feature.
3. Regras de domínio reutilizáveis ficam em módulos de domínio, não duplicadas em componentes.
4. Componentes compartilhados são criados uma vez e reutilizados.
5. Tailwind é o padrão de estilização. CSS próprio só para tokens, estilos globais ou casos que utilitários não resolvam bem.
6. Preservar contratos das APIs, dados, autenticação e regras do MVP1.
7. Não implementar módulos novos do MVP2 durante a migração do MVP1.

## Validação pendente

O código foi alterado na branch `feature/mvp2-angular-architecture`, mas o build Angular e os testes ainda precisam ser executados após a instalação das novas dependências Tailwind. O `package-lock.json` existente ainda não foi regenerado e precisa ser sincronizado com `package.json` antes de considerar o build reproduzível.

Não alterar `dev` ou `main`, nem publicar em produção, sem autorização explícita.
