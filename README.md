# SaaS Auth

Servico de identidade com usuario global por email e credenciais independentes por aplicacao.

## Modelo

- `users_ent`: email global unico.
- `applications`: catalogo confiavel de sistemas e seus bancos/audiencias.
- `auth_identities`: senha e estado por `(userId, appId)`.
- `user_profiles`: perfil no banco da aplicacao.
- `password_reset_tokens`: reset vinculado internamente a `(userId, appId)`.

O mesmo email pode usar senhas diferentes em aplicacoes diferentes. Resetar uma senha afeta apenas a identidade da aplicacao que originou o pedido.

## Configuracao

Copie `.env.example` para o mecanismo de configuracao do ambiente. O Node nao carrega `.env` sozinho; exporte as variaveis no processo ou use o gerenciador de secrets da plataforma.

`JWT_PRIVATE_KEY`/`JWT_PUBLIC_KEY` podem conter o PEM diretamente. Como alternativa, configure `JWT_PRIVATE_KEY_PATH` e `JWT_PUBLIC_KEY_PATH`. A chave privada nao deve ser versionada.

## Inicializacao

Registre cada aplicacao antes de aceitar cadastros:

```powershell
npm run app:register -- academia academia https://api.academia.example.com default
npm run app:register -- igreja igreja https://api.igreja.example.com default
npm run db:indexes
npm start
```

O `appId` recebido pela API nunca e usado diretamente como nome de banco. O banco e a audiencia sao resolvidos pelo catalogo `applications`.

## Tokens

Tokens RS256 contem `iss`, `aud`, `sub`, `jti`, `appId`, `tenantId` e `roleId`. APIs consumidoras devem validar algoritmo, assinatura, emissor e sua audiencia esperada.

Os endpoints atuais sao uma API de autenticacao propria. Eles ainda nao implementam OAuth 2.0/OpenID Connect. Uma evolucao para IdP interoperavel deve adicionar discovery, authorization code com PKCE, token endpoint, ID Token, refresh-token rotation, revogacao e logout.

## Testes

Os testes padrao sao unitarios e nao acessam MongoDB. Testes de integracao devem usar uma instancia exclusiva e um `AUTH_DB_NAME` exclusivo; nunca devem apontar para producao.
