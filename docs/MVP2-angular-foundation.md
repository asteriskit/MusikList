# MVP2 — Fundação Angular

## Estado
A fundação inicial do Angular foi adicionada à branch `feature/mvp2-angular-architecture`.
As páginas HTML atuais e as Vercel Functions permanecem no lugar. O Angular ainda não substitui nenhuma rota pública ou administrativa.

## Stack
- Angular 21.2.30 (linha LTS).
- TypeScript 5.9.3.
- Angular Router e HttpClient.
- Componentes standalone.
- Node.js >=20.19.0.

## Estrutura inicial
- `src/main.ts`: bootstrap da aplicação.
- `src/app/app.config.ts`: providers globais.
- `src/app/app.routes.ts`: rotas-base.
- `src/app/app.component.ts`: shell compartilhado.
- `src/app/shared/migration-placeholder.component.ts`: tela provisória para rotas ainda não migradas.
- `src/styles.css`: tokens e estilos globais iniciais.
- `angular.json`: build Angular independente em `dist/orquestra-ahava`.

## Execução local
```bash
npm install
npm run start:angular
```

Build:
```bash
npm run build:angular
```

Os testes existentes continuam disponíveis por `npm test`.

## Limites desta etapa
- Não alterar contratos das APIs.
- Não alterar Neon, migrations ou variáveis de ambiente.
- Não migrar autenticação antes de mapear os contratos Better Auth e os fluxos OTP.
- Não apontar as rotas reais do site para a aplicação Angular ainda.
- Não gerar Preview/deployment até validação local e autorização explícita.

## Verificação pendente
O ambiente de edição via GitHub não executa `npm install`, o build ou os testes. Portanto, a instalação das dependências, a geração do lockfile e a validação real do build ainda precisam ser executadas em ambiente Node com acesso ao registry npm antes de considerar esta fundação homologada.
