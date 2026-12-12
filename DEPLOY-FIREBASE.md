# Publicar a Mira Mana com Firebase

## 1. Criar o projeto
1. Acesse https://console.firebase.google.com e crie um projeto.
2. **Authentication** > Começar > **Sign-in method**: ative os provedores **E-mail/senha** e **Google**.
3. Em **Authentication > Settings > Authorized domains**, adicione o domínio exato do site, por exemplo `seu-site.netlify.app` (sem `https://` e sem caminho). O domínio precisa estar autorizado para o retorno do login Google.
4. **Firestore Database** > Criar banco > modo de **produção** (região `southamerica-east1`, São Paulo).
5. **Configurações do projeto** > Seus apps > ícone **Web** > registre o app. Copie o objeto `firebaseConfig`.
6. Cole os valores em `js/firebase-config.js` (substitua o conteúdo de exemplo).

O primeiro acesso com Google cria automaticamente um perfil e um pseudônimo. Quem já possui uma conta com e-mail e senha deve entrar primeiro por esse método e, no perfil, escolher **Vincular conta Google**. Assim o Google é associado à conta existente em vez de criar uma segunda conta.

## 2. Instalar as ferramentas (uma vez, no seu computador)
```
npm install -g firebase-tools
firebase login
firebase use --add     # escolha o projeto criado
```

## 3. Publicar as regras de segurança
```
firebase deploy --only firestore:rules
```
As regras ficam em `firebase/firestore.rules`. Elas são o que protege os dados: sem elas, qualquer um pode ler ou apagar tudo.

## 4. Criar o administrador
1. Abra o site (passo 6) e **crie sua conta** pelo botão "Criar conta", com o seu e-mail.
2. No console: **Configurações do projeto > Contas de serviço > Gerar nova chave privada**. Salve o JSON **fora do projeto** e nunca o envie para o site.
3. No terminal, dentro da pasta do projeto:
```
cd firebase && npm install && cd ..
# PowerShell (Windows):
$env:GOOGLE_APPLICATION_CREDENTIALS="C:\caminho\para\chave.json"
node scripts/admin.mjs set-admin seu@email.com
```
4. Saia e entre de novo no site. O botão **Painel** vai aparecer.

## 5. Conferir a sincronização do catálogo
```bash
node scripts/admin.mjs sync-catalog
```
O comando mostra uma prévia sem gravar dados. Para aplicar uma sincronização autorizada, consulte [Administração do catálogo](README.md#administração-do-catálogo).

## 6. Publicar o site
O site é publicado pelo Netlify a partir da branch `main`. Consulte a seção [Publicação](README.md#publicação). Em **Authentication > Configurações > Domínios autorizados**, confira o domínio do site no Netlify.

## Checklist de segurança antes de divulgar
- [ ] Regras publicadas (passo 3).
- [ ] Conta de administrador criada e com a claim definida (passo 4).
- [ ] Chave de serviço fora do projeto e fora do site.
- [ ] Testar: um usuário comum não consegue abrir o Painel nem aprovar nada.
- [ ] Testar: cadastro com CPF já usado é bloqueado.



## Fotos de avaliações com Cloudinary (gratuito)

O Mira Mana usa Cloudinary para imagens, sem Firebase Storage. A documentação atual informa que o plano gratuito não exige cartão e inclui 25 créditos mensais, compartilhados entre armazenamento, transformações e tráfego; consulte os limites antes de divulgar o app.

1. Crie uma conta gratuita em https://cloudinary.com/ (o plano Free não exige cartão).
2. No Dashboard, copie o **Cloud name**.
3. Abra Settings > Upload > Upload presets e crie um preset com **Unsigned** ativado. Restrinja os formatos a JPG, PNG e WebP. (O preset unsigned não oferece limite de tamanho por preset; o app valida 5 MB no navegador.)
4. Copie o nome do preset.
5. Preencha `js/cloudinary-config.js` com seu Cloud name e nome do preset. Não coloque API Secret nesse arquivo.

O app permite até 4 fotos por avaliação, 5 MB por arquivo. O preset unsigned fica público no código e pode ser usado por terceiros que o descubram. Restrinja os formatos, configure uma pasta fixa no preset e monitore a utilização do Cloudinary. O limite de 5 MB é validado no cliente e pode ser contornado por uma chamada direta; para enforcement real será necessário backend. Excluir uma avaliação no app remove o registro do Firestore, mas não apaga a imagem do Cloudinary automaticamente; imagens órfãs devem ser removidas pelo painel Cloudinary, pois a exclusão segura exige uma função de servidor.

Depois, publique apenas as regras do Firestore:

```bash
firebase deploy --only firestore:rules
```
