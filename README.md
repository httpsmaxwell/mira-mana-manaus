# Mira Mana — avaliações de comida em Manaus

Protótipo web estático (HTML, CSS e JavaScript puro). Os dados ficam no `localStorage` do navegador.

## Recursos
- Categorias de comida local (café regional, peixarias, kikão, tacacá, churrasco, açaí e mais).
- Filtros por zona, faixa de preço, modalidade (salão ou delivery) e ordenação.
- Avaliações com quatro critérios: sabor, custo-benefício, espera/entrega e ambiente.
- Listas para compartilhar no WhatsApp.
- Identidade com @pseudônimo público. Dados pessoais não aparecem nas telas públicas. Documento ou telefone é guardado como SHA-256 real.

## Limitações do protótipo
- Não há servidor. Qualquer pessoa com acesso ao navegador lê os dados salvos, e o `data.js` é público.
- Para uso real, é preciso backend com autenticação e verificação de conta.

## Como rodar
Abra o `index.html` no navegador, ou sirva a pasta com um servidor local (por exemplo, a extensão Live Server do VS Code).

## Fotos de avaliações
As fotos são enviadas ao Cloudinary (plano gratuito) e não usam Firebase Storage. Configure `js/cloudinary-config.js` com o Cloud name e um Upload Preset Unsigned. Consulte `DEPLOY-FIREBASE.md` para o passo a passo. O upload no preset unsigned é público e deve ter formatos restritos.

## Publicação automática
Com este repositório conectado ao Netlify, envie as alterações para a branch `main` no GitHub para iniciar uma nova publicação do site.
