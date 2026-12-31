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


## Acesso administrativo (Preview)

1. Configure no Vercel Preview da branch `feature/event-song-history`:
   - `NEON_AUTH_BASE_URL`: URL de Managed Better Auth da branch `development` no Neon.
   - `NEON_AUTH_JWKS_URL`: JWKS URL correspondente à mesma branch.
   - `DATABASE_URL_TEST`: conexão PostgreSQL com a role restrita `musiklist_test`.
2. Adicione a origem do Preview à lista de domínios confiáveis do Neon Auth da branch `development`.
3. Execute `db/migrations/003_admin_access.sql` no SQL Editor da branch `development`.
4. Abra `login.html`, crie a conta administrativa e copie o ID exibido.
5. Cadastre esse ID na tabela de administradores:

```sql
INSERT INTO public.app_admins (user_id)
VALUES ('ID_DO_USUARIO');
```

O cadastro de conta não concede permissão administrativa. Somente IDs incluídos em `public.app_admins` podem acessar `admin.html`. A migração e a configuração acima devem ser feitas primeiro em `development`/Preview; não altere Production.
