# Manual do Achei

## Configurar (uma vez)
1. Cloudflare > Storage & Databases > D1 > Create: nome `achei`. Copie o Database ID.
2. Copie estes arquivos para a pasta do projeto (substituindo `wrangler.jsonc` e `.assetsignore`).
3. Em `wrangler.jsonc`, cole o ID em `database_id` e o usuário do Instagram (sem @) em `INSTAGRAM`.
4. `git add .` , `git commit -m "Painel administrativo"`, `git push`.
5. Abra `ferramentas/gerar-senha.html` no navegador (no seu computador) e gere o código.
6. Cloudflare > Workers & Pages > site-achei > Settings > Variables and Secrets. Crie como **Secret**:
   `ADMIN_USER` (seu usuário) e `ADMIN_HASH` (o código gerado). Clique em Deploy.
7. Acesse https://site-achei.brunonovais027.workers.dev/admin

As tabelas são criadas sozinhas e o `data/produtos.json` é importado uma vez (itens "Exemplo:" entram inativos).

## Cadastrar um produto
Entre no /admin > preencha o formulário > envie a foto > Salvar. Atualize o site e pronto, sem commit.
Para mudar um link ou preço, use Editar. Para esconder sem apagar, use Desativar ou o status "arquivado".

## Publicar mudanças no código
`git push` (os produtos ficam no banco e não são afetados). Não use mais o `cadastrar.py`.
