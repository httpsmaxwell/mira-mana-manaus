# Mira Mana — avaliações de comida em Manaus

Aplicação web estática para descobrir estabelecimentos, consultar avaliações e compartilhar listas. O front-end usa HTML, CSS e JavaScript em módulos; autenticação e dados são fornecidos pelo Firebase, e as fotos de avaliações são armazenadas no Cloudinary.

## Recursos

- Catálogo por categoria, busca, filtros e carregamento progressivo dos cartões.
- Avaliações com notas para sabor, custo-benefício, espera/entrega e ambiente.
- Entrada com e-mail e senha ou conta Google; contas existentes podem vincular o Google pelo perfil.
- Sugestões de estabelecimentos e avaliações com moderação administrativa.
- Listas pessoais compartilháveis.
- Perfis com pseudônimo público; dados de contato são destinados à conta e à moderação.

## Dados e serviços

- O Firestore é a fonte de estabelecimentos, avaliações, contas e listas.
- `data.js` contém o catálogo de referência usado por `scripts/admin.mjs sync-catalog`; ele não é o armazenamento em tempo real do site.
- As fotos são enviadas ao Cloudinary. `firebase/storage.rules` não controla esses uploads.
- As configurações em `js/firebase-config.js` e `js/cloudinary-config.js` são incluídas no front-end. Não coloque chaves privadas ou segredos nesses arquivos. O preset unsigned do Cloudinary é público e precisa de limites adequados no painel.
- As regras locais de Firestore estão em `firebase/firestore.rules`. Mudanças nesse arquivo só entram em vigor após implantação explícita com `firebase deploy --only firestore:rules`.

## Rodar localmente

Sirva a pasta com um servidor local, por exemplo Live Server no VS Code. A aplicação usa módulos JavaScript e Firebase por HTTPS; abrir `index.html` diretamente como arquivo pode impedir que o navegador carregue esses módulos.

## Administração do catálogo

O utilitário `scripts/admin.mjs` usa o pacote `firebase-admin` instalado em `firebase/`. A chave JSON deve ficar fora do repositório e do diretório publicado. `sync-catalog` mostra uma prévia; a gravação exige `--apply` e uma frase de confirmação explícita.

## Publicação

O site é publicado pelo Netlify conectado ao repositório GitHub. Um push para `main` inicia um novo deploy. O Firebase é usado para autenticação e dados, não para publicar o front-end.
