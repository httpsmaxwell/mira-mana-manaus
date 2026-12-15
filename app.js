/* MIRA MANA — interface. Os dados vêm do Firebase em tempo real (js/servicos.js).
   Papéis: visitante (só lê), usuário (avalia e sugere, vai para análise) e administrador. */
import { observarSessao, iniciarDados, entrar, cadastrar, sair, entrarComGoogle, vincularGoogle, verificarResultadoRedirect, criarLugar, criarAvaliacao, decidirItem, adicionarPratoAoLugar, salvarListas, enviarFotosAvaliacao, editarLugar, excluirLugar, editarAvaliacao, excluirAvaliacao } from "./js/servicos.js";

const ICONES_CATEGORIA = {
  "Todas": "🍽️", "Hambúrguer Artesanal": "🍔", "Lanche de Bairro & Kikão": "🥪", "Pizza": "🍕",
  "Macarronadas & Lasanhas": "🍝", "Esfihas, Árabe & Pastéis": "🥙", "Peixarias": "🐟",
  "Café Regional & Tacacá": "🥣", "Sushi, Ramen & Yakissoba": "🍣",
  "Churrasco, Espetinhos & Galeteria": "🍖", "Feijoada, Self-Service & Marmitex": "🍲",
  "Bares, Bolinhos & Porções": "🍻", "Açaí, Sorvetes & Docerias": "🍨"
};
const CATEGORIAS_PRINCIPAIS = [
  "Hambúrguer Artesanal",
  "Pizza",
  "Sushi, Ramen & Yakissoba",
  "Café Regional & Tacacá"
];
const ROTULOS_CATEGORIA = { "Sushi, Ramen & Yakissoba": "Japonês" };

const db = { estabelecimentos: [], avaliacoes: [], usuarios: [] };
const PAGE_SIZE = 12;
let usuario = null;   // { id, nome, handle, avatar, role, listas, ... } ou null
let carregando = true;
let visiblePlacesLimit = PAGE_SIZE;
let loadObserver = null;
let categoriasExpandidas = false;
let filters = { search: "", categoria: "Todas", zona: "ALL", preco: "ALL", mode: "ALL", sort: "SCORE_DESC" };

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const urlHttps = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com" && !url.port ? url.href : "";
  }
  catch { return ""; }
};
const normalizarBusca = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

const isAdmin = () => usuario?.role === "admin";
const lugaresAprovados = () => db.estabelecimentos.filter((p) => p.status === "aprovado");
const avaliacoesAprovadas = (id = null) => db.avaliacoes.filter((r) => r.status === "aprovada" && (id === null || r.estabelecimentoId === id));
const pendencias = () => ({
  lugares: db.estabelecimentos.filter((p) => p.status === "pendente"),
  avaliacoes: db.avaliacoes.filter((r) => r.status === "pendente")
});

function toast(msg) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  document.getElementById("toastContainer").appendChild(el);
  setTimeout(() => el.remove(), 3000);
}
const MODAL_IDS = ["placeModal", "reviewModal", "authModal", "accountModal", "adminModal", "listsModal", "placeFormModal"];
const focoAnteriorPorModal = new Map();
let scrollAntesDoModal = 0;
let overflowHtmlAntesDoModal = "";
function sincronizarScrollModal() {
  const algumAberto = MODAL_IDS.some((id) => !document.getElementById(id).hidden);
  const bloqueado = document.body.classList.contains("modal-open");
  if (algumAberto && !bloqueado) {
    scrollAntesDoModal = window.scrollY;
    overflowHtmlAntesDoModal = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.top = `-${scrollAntesDoModal}px`;
    document.body.classList.add("modal-open");
  } else if (!algumAberto && bloqueado) {
    document.body.classList.remove("modal-open");
    document.body.style.top = "";
    document.documentElement.style.overflow = overflowHtmlAntesDoModal;
    window.scrollTo(0, scrollAntesDoModal);
  }
}
function abrir(id) {
  const modal = document.getElementById(id);
  if (modal.hidden) focoAnteriorPorModal.set(id, document.activeElement);
  modal.hidden = false;
  sincronizarScrollModal();
  modal.querySelector(".icon-close")?.focus({ preventScroll: true });
}
function fechar(id) {
  const modal = document.getElementById(id);
  const devolverFoco = modal.contains(document.activeElement);
  modal.hidden = true;
  sincronizarScrollModal();
  const focoAnterior = focoAnteriorPorModal.get(id);
  focoAnteriorPorModal.delete(id);
  if (devolverFoco && focoAnterior?.isConnected) focoAnterior.focus({ preventScroll: true });
}
const erroDe = (err) => {
  if (err?.code === "auth/account-exists-with-different-credential") return "Este e-mail já tem uma conta. Entre com e-mail e senha e depois vincule o Google na sua conta.";
  if (err?.code === "auth/unauthorized-domain") return "O domínio deste site ainda não está autorizado no Firebase Authentication.";
  if (err?.code === "auth/operation-not-allowed") return "O login com Google ainda não foi ativado no Firebase Authentication.";
  return err?.message?.replace(/^Firebase: /, "").replace(/\s*\(auth\/.*\)\.?$/, "") || "Algo deu errado. Tente de novo.";
};

function getPlaceStats(placeId, revisoes = null) {
  const revs = revisoes || avaliacoesAprovadas(placeId);
  if (!revs.length) return { count: 0, avgGeral: 0, avgSabor: 0, avgPreco: 0, avgEspera: 0, avgContexto: 0, salaoCount: 0, deliveryCount: 0 };
  const media = (k) => revs.reduce((acc, r) => acc + Number(r[k] || 0), 0) / revs.length;
  const avgSabor = media("sabor"), avgPreco = media("preco"), avgEspera = media("espera"), avgContexto = media("contexto");
  return {
    count: revs.length, avgGeral: (avgSabor + avgPreco + avgEspera + avgContexto) / 4,
    avgSabor, avgPreco, avgEspera, avgContexto,
    salaoCount: revs.filter((r) => r.tipoConsumo === "SALAO").length,
    deliveryCount: revs.filter((r) => r.tipoConsumo === "DELIVERY").length
  };
}

/* ---------- Atualização geral da tela ---------- */
function renderAll() {
  renderHeader();
  renderCategories();
  renderPlaces();
}

function renderHeader() {
  const p = pendencias();
  document.getElementById("listsCount").textContent = usuario ? (usuario.listas || []).length : 0;
  document.getElementById("accountAvatar").textContent = usuario ? usuario.avatar || "?" : "?";
  document.getElementById("accountHandle").textContent = carregando ? "…" : usuario ? usuario.handle : "Entrar";
  document.getElementById("adminBtn").hidden = !isAdmin();
  document.getElementById("adminBadge").textContent = p.lugares.length + p.avaliacoes.length;
  document.getElementById("reviewAsHandle").textContent = usuario ? usuario.handle : "";
}

/* ---------- Categorias ---------- */
function renderCategories() {
  const bar = document.getElementById("categoryBar");
  bar.innerHTML = "";
  const categoriasVisiveis = categoriasExpandidas
    ? CATEGORIAS
    : [...new Set(["Todas", ...CATEGORIAS_PRINCIPAIS, filters.categoria])];
  categoriasVisiveis.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cat-chip" + (filters.categoria === cat ? " active" : "");
    btn.dataset.category = cat;
    btn.setAttribute("aria-pressed", String(filters.categoria === cat));
    const icon = document.createElement("span");
    icon.className = "cat-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = ICONES_CATEGORIA[cat] || "🍴";
    const label = document.createElement("span");
    label.className = "cat-label";
    label.textContent = ROTULOS_CATEGORIA[cat] || cat;
    btn.append(icon, label);
    btn.addEventListener("click", () => {
      filters.categoria = cat;
      visiblePlacesLimit = PAGE_SIZE;
      renderCategories();
      renderPlaces();
      document.getElementById("resultsTitle").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    bar.appendChild(btn);
  });

  const expandir = document.getElementById("toggleCategoriesBtn");
  expandir.setAttribute("aria-expanded", String(categoriasExpandidas));
  expandir.querySelector("span").textContent = categoriasExpandidas ? "Mostrar menos categorias" : "Ver todas as categorias";
}

/* ---------- Lugares ---------- */
function getFilteredPlaces(reviewsByPlace = null) {
  const q = normalizarBusca(filters.search.trim());
  const enriched = lugaresAprovados().map((p) => ({ ...p, stats: getPlaceStats(p.id, reviewsByPlace ? (reviewsByPlace.get(p.id) || []) : null) }));
  const filtered = enriched.filter((p) => {
    if (filters.categoria !== "Todas" && p.categoria !== filters.categoria) return false;
    if (filters.zona !== "ALL" && p.zona !== filters.zona) return false;
    if (filters.preco !== "ALL" && p.faixaPreco !== filters.preco) return false;
    if (filters.mode === "SALAO" && p.stats.salaoCount === 0 && p.fazSalao !== true) return false;
    if (filters.mode === "DELIVERY" && p.stats.deliveryCount === 0 && p.fazDelivery !== true) return false;
    if (q) {
      const termos = [p.nome, p.categoria, ROTULOS_CATEGORIA[p.categoria], p.bairro, ...(p.pratosDestaque || [])];
      const ok = termos.some((termo) => normalizarBusca(termo).includes(q));
      if (!ok) return false;
    }
    return true;
  });
  filtered.sort((a, b) => {
    if (filters.sort === "SCORE_DESC") return b.stats.avgGeral - a.stats.avgGeral;
    if (filters.sort === "VALUE_DESC") return b.stats.avgPreco - a.stats.avgPreco;
    if (filters.sort === "REVIEWS_DESC") return b.stats.count - a.stats.count;
    if (filters.sort === "NAME_ASC") return a.nome.localeCompare(b.nome, "pt-BR");
    return 0;
  });
  return filtered;
}

function renderPlaces() {
  const grid = document.getElementById("placeGrid");
  loadObserver?.disconnect();
  const reviewsByPlace = new Map();
  avaliacoesAprovadas().forEach((review) => {
    if (!reviewsByPlace.has(review.estabelecimentoId)) reviewsByPlace.set(review.estabelecimentoId, []);
    reviewsByPlace.get(review.estabelecimentoId).push(review);
  });
  const list = getFilteredPlaces(reviewsByPlace);
  const visibleList = list.slice(0, visiblePlacesLimit);
  const hasMore = visibleList.length < list.length;
  const filtrosAtivos = Boolean(filters.search.trim()) || filters.categoria !== "Todas" || filters.zona !== "ALL" || filters.preco !== "ALL" || filters.mode !== "ALL";
  const guiaSemLugares = !carregando && lugaresAprovados().length === 0 && !filtrosAtivos;
  const categoriaTitulo = ROTULOS_CATEGORIA[filters.categoria] || filters.categoria;
  document.getElementById("resultsTitle").textContent =
    filters.categoria === "Todas" ? "Estabelecimentos em Manaus" : `${categoriaTitulo} em Manaus`;
  document.getElementById("resultsCount").textContent = carregando
    ? "Carregando…"
    : hasMore
      ? `Exibindo ${visibleList.length} de ${list.length} lugares`
      : `${list.length} ${list.length === 1 ? "lugar encontrado" : "lugares encontrados"}`;

  const cards = visibleList.map((p) => {
    const scoreText = p.stats.count > 0 ? p.stats.avgGeral.toFixed(1) : "—";
    const countText = p.stats.count > 0 ? `${p.stats.count} ${p.stats.count === 1 ? "avaliação" : "avaliações"}` : "Sem avaliações";
    const cover = (reviewsByPlace.get(p.id) || [])
      .filter((r) => r.fotos?.some((foto) => urlHttps(foto?.url)))
      .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")))[0]?.fotos?.find((foto) => urlHttps(foto?.url));
    const imagem = cover?.url
      ? `<img src="${esc(urlHttps(cover.url))}" alt="Foto de ${esc(p.nome)} enviada em uma avaliação" loading="lazy">`
      : `<span aria-hidden="true">${esc(ICONES_CATEGORIA[p.categoria] || "🍽️")}</span>`;
    const tags = [
      p.faixaPreco && p.faixaPreco !== "A confirmar" ? p.faixaPreco : "Preço a confirmar",
      p.fazSalao == null ? "Salão a confirmar" : p.fazSalao ? "Atendimento no salão" : "Sem atendimento no salão",
      p.arCondicionado == null ? "Ar-condicionado a confirmar" : p.arCondicionado ? "Ar-condicionado" : "Sem ar-condicionado",
      p.fazDelivery == null ? "Delivery a confirmar" : p.fazDelivery ? "Faz delivery" : "Apenas presencial"
    ];
    const localizacao = p.bairro && p.bairro !== "A confirmar"
      ? `${esc(p.bairro)} • Zona ${esc(p.zona || "a confirmar")}`
      : "Localização a confirmar";
    return `
      <article class="place-card">
        <div class="place-card-media">${imagem}</div>
        <div class="place-card-content">
          <div class="place-card-top">
            <div>
              <span class="place-cat">${esc(ROTULOS_CATEGORIA[p.categoria] || p.categoria)}</span>
              <h3 class="place-name">${esc(p.nome)}</h3>
              <p class="place-loc">${localizacao}</p>
            </div>
            <div class="score-box">
              <span class="score-number">${scoreText === "—" ? scoreText : `<span aria-hidden="true">★</span> ${scoreText}`}</span>
              <span class="score-sub">${countText}</span>
            </div>
          </div>
          <div class="place-tags" style="margin-top: 10px;">
            ${tags.map((t) => `<span class="tag-pill">${esc(t)}</span>`).join("")}
          </div>
          <div class="dish-preview" style="margin-top: 10px;">
            <strong>O que pedir:</strong> ${(p.pratosDestaque || []).slice(0, 3).map(esc).join(" • ") || "Ainda sem pratos informados"}
          </div>
        </div>
        <div class="place-card-footer">
          <button type="button" class="btn btn-primary btn-sm" data-open-place="${esc(p.id)}">${p.stats.count ? "Ver avaliações" : "Ver detalhes"}</button>
          <button type="button" class="btn btn-secondary btn-sm" data-quick-review="${esc(p.id)}">Avaliar lugar</button>
        </div>
      </article>`;
  });

  const cardSugestao = `
    <button type="button" class="suggest-card" id="suggestPlaceBtn">
      <span class="suggest-plus" aria-hidden="true">+</span>
      <strong>${guiaSemLugares ? "Ajude a começar o guia" : "Não achou o lugar?"}</strong>
      <span>${guiaSemLugares ? "Sugira o primeiro estabelecimento de Manaus." : "Sugira um estabelecimento. A equipe confere antes de publicar."}</span>
    </button>`;

  const carregador = `
    <div class="load-more-sentinel" id="loadMoreSentinel" role="status" aria-live="polite">
      <span>Carregando mais lugares ao rolar</span>
      <button type="button" class="btn btn-secondary btn-sm" data-load-more>Carregar mais lugares</button>
    </div>`;
  const estadoVazio = `<div class="empty-state">
         <h3>${carregando ? "Carregando lugares…" : guiaSemLugares ? "O guia de Manaus está começando" : "Nenhum lugar com esses filtros"}</h3>
         <p>${carregando ? "" : guiaSemLugares ? "Os primeiros lugares estão chegando. Você pode ajudar a montar a lista." : "Tente outra categoria ou limpe a busca."}</p>
         ${carregando || guiaSemLugares ? "" : '<button type="button" class="btn btn-secondary" id="emptyResetBtn">Mostrar todos</button>'}
       </div>`;
  grid.innerHTML = list.length
    ? `${cards.join("")}${hasMore ? carregador : cardSugestao}`
    : `${estadoVazio}${cardSugestao}`;

  document.getElementById("emptyResetBtn")?.addEventListener("click", resetFilters);
  document.getElementById("suggestPlaceBtn")?.addEventListener("click", () => abrirFormLugar("sugerir"));
  grid.querySelectorAll("[data-open-place]").forEach((b) => b.addEventListener("click", () => abrirLugar(b.dataset.openPlace)));
  grid.querySelectorAll("[data-quick-review]").forEach((b) => b.addEventListener("click", () => abrirAvaliacao(b.dataset.quickReview)));

  const sentinel = grid.querySelector("#loadMoreSentinel");
  if (sentinel) {
    const carregarProximaPagina = () => {
      visiblePlacesLimit = Math.min(visiblePlacesLimit + PAGE_SIZE, list.length);
      renderPlaces();
    };
    const loadButton = sentinel.querySelector("[data-load-more]");
    if ("IntersectionObserver" in window) {
      loadButton.hidden = true;
      loadObserver = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) carregarProximaPagina();
      }, { rootMargin: "0px 0px 280px 0px" });
      loadObserver.observe(sentinel);
    } else {
      loadButton.addEventListener("click", carregarProximaPagina);
    }
  }
}

function abrirLugar(placeId) {
  const place = lugaresAprovados().find((p) => p.id === placeId);
  if (!place) return;
  const stats = getPlaceStats(placeId);
  const revs = avaliacoesAprovadas(placeId);
  document.getElementById("placeModalCategory").textContent = place.categoria;
  document.getElementById("placeModalTitle").textContent = place.nome;
  document.getElementById("placeModalLocation").textContent = place.bairro && place.bairro !== "A confirmar"
    ? `${place.bairro} • Zona ${place.zona || "a confirmar"} • ${place.faixaPreco || "preço a confirmar"}`
    : "Localização e preço a confirmar";

  document.getElementById("placeModalBody").innerHTML = `
    <div class="criteria-grid">
      <div class="criteria-item"><span>Sabor</span><strong>${stats.count ? stats.avgSabor.toFixed(1) : "—"}</strong></div>
      <div class="criteria-item"><span>Custo-benefício</span><strong>${stats.count ? stats.avgPreco.toFixed(1) : "—"}</strong></div>
      <div class="criteria-item"><span>Espera / entrega</span><strong>${stats.count ? stats.avgEspera.toFixed(1) : "—"}</strong></div>
      <div class="criteria-item"><span>Ambiente</span><strong>${stats.count ? stats.avgContexto.toFixed(1) : "—"}</strong></div>
    </div>
    <div class="place-actions">
      <strong>Pratos mencionados</strong>
      <div class="place-actions-btns">
        <button type="button" class="btn btn-secondary btn-sm" id="addPlaceToListBtn">+ Salvar na lista</button>
        <button type="button" class="btn btn-primary btn-sm" id="modalWriteReviewBtn">Avaliar este lugar</button>
      </div>
    </div>
    <div class="dish-chips">${(place.pratosDestaque || []).length ? place.pratosDestaque.map((d) => `<span class="dish-chip">${esc(d)}</span>`).join("") : `<p class="muted">Ainda sem pratos informados.</p>`}</div>
    <h3 class="reviews-title">Resenhas (${revs.length})</h3>
    ${revs.length
      ? revs.map((r) => {
          const modeLabel = r.tipoConsumo === "SALAO" ? "No salão" : "Delivery";
          const media = ([r.sabor, r.preco, r.espera, r.contexto].reduce((soma, nota) => soma + Number(nota || 0), 0) / 4).toFixed(1);
          return `
            <article class="review-item">
              <div class="review-top">
                <div>
                  <strong>${esc(r.autorHandle)}</strong>
                  <span class="mode-pill ${r.tipoConsumo === "SALAO" ? "salao" : ""}">${modeLabel}</span>
                </div>
                <strong>Nota ${media} • ${esc(r.data)}</strong>
              </div>
              <p class="review-dish"><strong>Pediu:</strong> ${esc(r.prato)}</p>
              <p class="review-text">${esc(r.comentario) || "Sem comentário adicional."}</p>
              ${(r.fotos || []).some((f) => urlHttps(f?.url)) ? `<div class="review-photo-grid">${r.fotos.filter((f) => urlHttps(f?.url)).map(f => `<a href="${esc(urlHttps(f.url))}" target="_blank" rel="noopener noreferrer"><img src="${esc(urlHttps(f.url))}" alt="Foto da avaliação" loading="lazy"></a>`).join("")}</div>` : ""}
            </article>`;
        }).join("")
      : `<p class="muted">Ainda não há resenhas aprovadas. Seja o primeiro a avaliar.</p>`}`;

  document.getElementById("modalWriteReviewBtn").addEventListener("click", () => {
    fechar("placeModal");
    abrirAvaliacao(place.id);
  });
  document.getElementById("addPlaceToListBtn").addEventListener("click", async () => {
    if (!usuario) return abrirAuth("login", "Entre para salvar lugares em uma lista.");
    const listas = [...(usuario.listas || [])];
    if (!listas.length) listas.push({ id: "lista-" + Date.now(), titulo: "Meus favoritos", lugaresIds: [] });
    const lista = listas[0];
    if (lista.lugaresIds.includes(place.id)) return toast(`Já está em "${lista.titulo}"`);
    lista.lugaresIds = [...lista.lugaresIds, place.id];
    try {
      await salvarListas(usuario.id, listas);
      toast(`Adicionado em "${lista.titulo}"`);
    } catch (err) {
      toast(erroDe(err));
    }
  });
  abrir("placeModal");
}

/* ---------- Avaliações ---------- */
function abrirAvaliacao(placeId = null) {
  if (!usuario) return abrirAuth("login", "Entre ou crie uma conta para avaliar.");
  const selecionado = lugaresAprovados().find((p) => p.id === placeId);
  const buscaLugar = document.getElementById("revPlaceSearch");
  document.getElementById("revPlaceSelect").value = selecionado?.id || "";
  buscaLugar.value = selecionado?.nome || "";
  buscaLugar.setCustomValidity("");
  fecharSugestoesLugar();
  document.getElementById("reviewNotice").textContent = isAdmin()
    ? "Como administrador, sua avaliação entra no ar na hora."
    : "Sua avaliação vai para análise antes de aparecer para todos.";
  document.getElementById("reviewAsHandle").textContent = usuario.handle;
  abrir("reviewModal");
}

function fecharSugestoesLugar() {
  const opcoes = document.getElementById("revPlaceOptions");
  const busca = document.getElementById("revPlaceSearch");
  if (!opcoes || !busca) return;
  opcoes.hidden = true;
  busca.setAttribute("aria-expanded", "false");
}

function mostrarSugestoesLugar(termo = "") {
  const opcoes = document.getElementById("revPlaceOptions");
  const busca = document.getElementById("revPlaceSearch");
  const normalizar = (texto) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  const query = normalizar(termo.trim());
  const encontrados = lugaresAprovados()
    .filter((p) => !query || normalizar(`${p.nome} ${p.bairro || ""}`).includes(query))
    .slice(0, 8);
  opcoes.innerHTML = encontrados.length
    ? encontrados.map((p) => `<button type="button" class="place-suggestion" role="option" aria-selected="false" data-place-id="${esc(p.id)}"><span>${esc(p.nome)}</span><small>${esc(p.bairro || "Localização a confirmar")}</small></button>`).join("")
    : `<p class="place-suggestions-empty">Nenhum estabelecimento encontrado.</p>`;
  opcoes.hidden = false;
  busca.setAttribute("aria-expanded", "true");
}

function selecionarLugarAvaliacao(placeId) {
  const lugar = lugaresAprovados().find((p) => p.id === placeId);
  if (!lugar) return;
  document.getElementById("revPlaceSelect").value = lugar.id;
  const busca = document.getElementById("revPlaceSearch");
  busca.value = lugar.nome;
  busca.setCustomValidity("");
  fecharSugestoesLugar();
}

function resetarFormAvaliacao() {
  document.getElementById("reviewForm").reset();
  document.getElementById("revPlaceSelect").value = "";
  document.getElementById("revPlaceSearch").setCustomValidity("");
  document.getElementById("revPhotosName").textContent = "Nenhuma foto selecionada";
  fecharSugestoesLugar();
  [["revSabor", "4.5"], ["revPreco", "4.0"], ["revEspera", "4.0"], ["revContexto", "4.5"]].forEach(([id, v]) => {
    document.getElementById(id).value = v;
    document.getElementById(id + "Val").textContent = v;
  });
}

/* ---------- Formulário de lugar ---------- */
function abrirFormLugar(modo) {
  if (!usuario) return abrirAuth("login", "Entre para sugerir um lugar.");
  const fixo = modo === "fixo";
  document.getElementById("placeFormTitle").textContent = fixo ? "Cadastrar lugar fixo" : "Sugerir um lugar";
  document.getElementById("placeFormSubtitle").textContent = fixo
    ? "Entra no ar direto, sem passar por análise."
    : isAdmin() ? "Como administrador, entra no ar direto." : "A equipe confere a sugestão antes de publicar.";
  const cats = CATEGORIAS.filter((c) => c !== "Todas");
  document.getElementById("placeFormBody").innerHTML = `
    <form id="placeForm" class="form-stack">
      <div class="form-field">
        <label for="lpNome">Nome do lugar</label>
        <input type="text" id="lpNome" required maxlength="80" />
      </div>
      <div class="form-grid-2">
        <div class="form-field">
          <label for="lpCategoria">Categoria</label>
          <select id="lpCategoria" required>${cats.map((c) => `<option>${esc(c)}</option>`).join("")}</select>
        </div>
        <div class="form-field">
          <label for="lpBairro">Bairro</label>
          <input type="text" id="lpBairro" maxlength="60" placeholder="Se souber" />
        </div>
        <div class="form-field">
          <label for="lpZona">Zona</label>
          <select id="lpZona" required>
            <option value="A confirmar" selected>A confirmar</option>
            ${["Centro-Sul", "Centro-Oeste", "Oeste", "Norte", "Leste", "Sul"].map((z) => `<option>${z}</option>`).join("")}
          </select>
        </div>
        <div class="form-field">
          <label for="lpPreco">Faixa de preço</label>
          <select id="lpPreco" required>
            <option value="A confirmar" selected>A confirmar</option>
            <option value="$">$ · até R$ 35</option>
            <option value="$$">$$ · R$ 35 a R$ 75</option>
            <option value="$$$">$$$ · R$ 75 a R$ 140</option>
            <option value="$$$$">$$$$ · R$ 140 ou mais</option>
          </select>
        </div>
      </div>
      <div class="form-grid-2">
        <div class="form-field"><label for="lpSalao">Atendimento no salão</label><select id="lpSalao"><option value="unknown" selected>A confirmar</option><option value="yes">Sim</option><option value="no">Não</option></select></div>
        <div class="form-field"><label for="lpAr">Ar-condicionado</label><select id="lpAr"><option value="unknown" selected>A confirmar</option><option value="yes">Tem</option><option value="no">Não tem</option></select></div>
        <div class="form-field"><label for="lpDelivery">Delivery</label><select id="lpDelivery"><option value="unknown" selected>A confirmar</option><option value="yes">Faz delivery</option><option value="no">Não faz</option></select></div>
      </div>
      <div class="form-field">
        <label for="lpPratos">Pratos conhecidos (um por linha)</label>
        <textarea id="lpPratos" rows="3" placeholder="Opcional: X-Caboquinho&#10;Tapioca de tucumã"></textarea>
      </div>
      <p class="form-error" id="lpError" hidden></p>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary" id="lpSubmit">${fixo ? "Cadastrar" : "Enviar sugestão"}</button>
      </div>
    </form>`;

  document.getElementById("placeForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const erro = document.getElementById("lpError");
    erro.hidden = true;
    const pratos = document.getElementById("lpPratos").value.split("\n").map((s) => s.trim()).filter(Boolean);
    const boolOuDesconhecido = (id) => document.getElementById(id).value === "unknown" ? null : document.getElementById(id).value === "yes";
    const aprovadoDireto = fixo || isAdmin();
    const botao = document.getElementById("lpSubmit");
    botao.disabled = true;
    try {
      await criarLugar({
        nome: document.getElementById("lpNome").value.trim(),
        categoria: document.getElementById("lpCategoria").value,
        bairro: document.getElementById("lpBairro").value.trim() || "A confirmar",
        zona: document.getElementById("lpZona").value,
        faixaPreco: document.getElementById("lpPreco").value,
        fazSalao: boolOuDesconhecido("lpSalao"),
        arCondicionado: boolOuDesconhecido("lpAr"),
        fazDelivery: boolOuDesconhecido("lpDelivery"),
        pratosDestaque: pratos
      }, { uid: usuario.id, aprovadoDireto, fixo });
      fechar("placeFormModal");
      toast(aprovadoDireto ? "Lugar publicado" : "Sugestão enviada para análise");
    } catch (err) {
      erro.hidden = false;
      erro.textContent = erroDe(err);
    } finally {
      botao.disabled = false;
    }
  });
  abrir("placeFormModal");
}

/* ---------- Autenticação ---------- */
function abrirAuth(modo = "login", aviso = "") {
  document.getElementById("authBody").innerHTML = `
    <div class="auth-tabs" role="tablist">
      <button type="button" role="tab" class="auth-tab ${modo === "login" ? "active" : ""}" data-tab="login">Entrar</button>
      <button type="button" role="tab" class="auth-tab ${modo === "cadastro" ? "active" : ""}" data-tab="cadastro">Criar conta</button>
    </div>
    ${aviso ? `<p class="auth-aviso">${esc(aviso)}</p>` : ""}
    <p class="form-error" id="authError" hidden></p>
    ${modo === "login" ? formLogin() : formCadastro()}`;
  document.querySelectorAll("#authBody [data-tab]").forEach((b) => b.addEventListener("click", () => abrirAuth(b.dataset.tab)));
  document.querySelector("#authBody form").addEventListener("submit", modo === "login" ? enviarLogin : enviarCadastro);
  document.getElementById("googleSignInBtn").addEventListener("click", async (e) => {
    const botao = e.currentTarget;
    botao.disabled = true;
    try { await entrarComGoogle(); }
    catch (err) { mostrarErroAuth(erroDe(err)); botao.disabled = false; }
  });
  abrir("authModal");
}

const campo = (id, label, attrs = "", ajuda = "") => `
  <div class="form-field">
    <label for="${id}">${label}</label>
    <input id="${id}" ${attrs} />
    ${ajuda ? `<small class="help">${ajuda}</small>` : ""}
  </div>`;

const formLogin = () => `
  <form class="form-stack" id="loginForm">
    ${campo("loginEmail", "E-mail", 'type="email" required autocomplete="email"')}
    ${campo("loginSenha", "Senha", 'type="password" required autocomplete="current-password"')}
    <div class="form-actions"><button type="submit" class="btn btn-primary">Entrar</button></div>
  </form>
  <div class="auth-divider"><span>ou</span></div>
  <button type="button" class="btn btn-google" id="googleSignInBtn"><span class="google-mark" aria-hidden="true">G</span>Continuar com Google</button>`;

const formCadastro = () => `
  <form class="form-stack" id="cadastroForm">
    <div class="form-grid-2">
      ${campo("cadNome", "Nome completo", 'required autocomplete="name"')}
      ${campo("cadHandle", "@pseudônimo", 'required maxlength="28"', "Aparece nas suas resenhas.")}
      ${campo("cadEmail", "E-mail", 'type="email" required autocomplete="email"')}
      ${campo("cadTelefone", "Telefone (com DDD)", 'type="tel" required inputmode="tel" placeholder="(92) 99999-0000"')}
      ${campo("cadCpf", "CPF", 'required inputmode="numeric" placeholder="000.000.000-00"', "Confirma que a conta é sua. Não aparece para ninguém.")}
      ${campo("cadBairro", "Bairro base", 'maxlength="40"')}
    </div>
    ${campo("cadSenha", "Senha", 'type="password" required minlength="8" autocomplete="new-password"', "Mínimo de 8 caracteres, com letras e números.")}
    <div class="form-actions"><button type="submit" class="btn btn-primary" id="cadSubmit">Criar conta</button></div>
  </form>
  <div class="auth-divider"><span>ou</span></div>
  <button type="button" class="btn btn-google" id="googleSignInBtn"><span class="google-mark" aria-hidden="true">G</span>Criar conta com Google</button>`;

const mostrarErroAuth = (msg) => {
  const el = document.getElementById("authError");
  el.hidden = false;
  el.textContent = msg;
};

async function enviarLogin(e) {
  e.preventDefault();
  try {
    await entrar(document.getElementById("loginEmail").value, document.getElementById("loginSenha").value);
    fechar("authModal");
  } catch (err) {
    mostrarErroAuth(erroDe(err));
  }
}

async function enviarCadastro(e) {
  e.preventDefault();
  const g = (id) => document.getElementById(id).value;
  const botao = document.getElementById("cadSubmit");
  botao.disabled = true;
  try {
    await cadastrar({
      nome: g("cadNome"), handle: g("cadHandle"), email: g("cadEmail"), telefone: g("cadTelefone"),
      cpf: g("cadCpf"), bairro: g("cadBairro"), senha: g("cadSenha")
    });
    fechar("authModal");
    toast("Conta criada. Bem-vindo!");
  } catch (err) {
    mostrarErroAuth(erroDe(err));
  } finally {
    botao.disabled = false;
  }
}

/* ---------- Conta ---------- */
const rotuloStatus = { aprovado: "No ar", aprovada: "No ar", pendente: "Em análise", rejeitado: "Recusado", rejeitada: "Recusada" };

function abrirConta() {
  if (!usuario) return abrirAuth("login");
  const minhasLugares = db.estabelecimentos.filter((p) => p.autorId === usuario.id);
  const minhasAvaliacoes = db.avaliacoes.filter((r) => r.autorId === usuario.id);
  const telMasc = (usuario.telefone || "").replace(/^(\d{2})(\d+)(\d{4})$/, "($1) $2-$3");
  document.getElementById("accountBody").innerHTML = `
    <div class="account-card">
      <div class="identity-avatar big">${esc(usuario.avatar)}</div>
      <div>
        <strong class="account-handle">${esc(usuario.handle)}</strong>
        <p class="muted">${esc(usuario.nome)} • ${esc(usuario.bairro)}</p>
        <p class="muted small">${esc(usuario.email)} • ${esc(telMasc)}</p>
        ${isAdmin() ? '<span class="mode-pill salao">Administrador</span>' : ""}
      </div>
    </div>
    <h3 class="reviews-title">Minhas contribuições</h3>
    ${minhasLugares.length || minhasAvaliacoes.length
      ? [...minhasLugares.map((p) => contribuicao(`Lugar: ${p.nome}`, p.status)),
         ...minhasAvaliacoes.map((r) => contribuicao(`Avaliação: ${r.prato}`, r.status))].join("")
      : `<p class="muted">Você ainda não enviou nada. Avaliações e sugestões aparecem aqui.</p>`}
    ${usuario.googleVinculada ? "" : `<button type="button" class="btn btn-google" id="linkGoogleBtn"><span class="google-mark" aria-hidden="true">G</span>Vincular conta Google</button>`}
    <div class="form-actions">
      <button type="button" class="btn btn-ghost" id="logoutBtn">Sair da conta</button>
    </div>`;
  document.getElementById("linkGoogleBtn")?.addEventListener("click", async (e) => {
    const botao = e.currentTarget;
    botao.disabled = true;
    try { await vincularGoogle(); }
    catch (err) { toast(erroDe(err)); botao.disabled = false; }
  });
  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await sair();
    fechar("accountModal");
    toast("Você saiu da conta");
  });
  abrir("accountModal");
}

const contribuicao = (titulo, status) => `
  <div class="review-item">
    <div class="review-top">
      <strong>${esc(titulo)}</strong>
      <span class="status-pill ${status}">${rotuloStatus[status] || status}</span>
    </div>
  </div>`;

/* ---------- Administração ---------- */
function abrirAdmin() {
  if (!isAdmin()) return;
  renderAdmin();
  abrir("adminModal");
}

function renderAdmin() {
  const p = pendencias();
  document.getElementById("adminBody").innerHTML = `
    <section>
      <h3 class="reviews-title">Lugares sugeridos (${p.lugares.length})</h3>
      ${p.lugares.length ? p.lugares.map(cardLugarPendente).join("") : `<p class="muted">Nenhuma sugestão pendente.</p>`}
    </section>
    <section>
      <h3 class="reviews-title">Avaliações para checar (${p.avaliacoes.length})</h3>
      <p class="muted small">Confira se o lugar existe e se a avaliação faz sentido antes de aprovar. E-mail e telefone do autor aparecem para você entrar em contato.</p>
      ${p.avaliacoes.length ? p.avaliacoes.map(cardAvaliacaoPendente).join("") : `<p class="muted">Nenhuma avaliação pendente.</p>`}
    </section>
    <section>
      <h3 class="reviews-title">Gerenciar lugares (${db.estabelecimentos.length})</h3>
      ${db.estabelecimentos.length ? db.estabelecimentos.map(pl => `<article class="review-item admin-item"><div class="review-top"><strong>${esc(pl.nome)}</strong><span class="mode-pill">${esc(pl.status)}</span></div><p class="muted small">${esc(pl.categoria)} • ${esc(pl.bairro)} • Zona ${esc(pl.zona)}</p><div class="admin-actions"><button class="btn btn-secondary btn-sm" data-admin-manage="edit-place" data-id="${esc(pl.id)}">Editar</button><button class="btn btn-ghost btn-sm" data-admin-manage="delete-place" data-id="${esc(pl.id)}">Excluir</button></div></article>`).join("") : `<p class="muted">Nenhum lugar cadastrado.</p>`}
    </section>
    <section>
      <h3 class="reviews-title">Gerenciar avaliações (${db.avaliacoes.length})</h3>
      <p class="muted small">Lista avaliações aprovadas, pendentes e recusadas de todos os usuários. Use “Excluir” para apagar uma avaliação permanentemente.</p>
      ${db.avaliacoes.length ? db.avaliacoes.map(r => `<article class="review-item admin-item"><div class="review-top"><strong>${esc(r.autorHandle || "Usuário")} · ${esc(db.estabelecimentos.find(p=>p.id===r.estabelecimentoId)?.nome || "Lugar")}</strong><span class="mode-pill">${esc(r.status)}</span></div><p class="review-text">${esc(r.comentario || r.prato)}</p><div class="admin-actions"><button class="btn btn-secondary btn-sm" data-admin-manage="edit-review" data-id="${esc(r.id)}">Editar</button><button class="btn btn-ghost btn-sm" data-admin-manage="delete-review" data-id="${esc(r.id)}">Excluir</button></div></article>`).join("") : `<p class="muted">Nenhuma avaliação.</p>`}
    </section>
    <section>
      <div class="admin-row">
        <h3 class="reviews-title">Usuários (${db.usuarios.length})</h3>
        <button type="button" class="btn btn-primary btn-sm" data-admin-novo-lugar>+ Cadastrar lugar fixo</button>
      </div>
      ${db.usuarios.length ? db.usuarios.map(linhaUsuario).join("") : `<p class="muted">Nenhum usuário cadastrado.</p>`}
    </section>`;
}

const cardLugarPendente = (pl) => {
  const autor = db.usuarios.find((u) => u.id === pl.autorId);
  return `
    <article class="review-item admin-item">
      <div class="review-top">
        <div><strong>${esc(pl.nome)}</strong> <span class="muted small">${esc(pl.categoria)} • ${esc(pl.bairro)} • Zona ${esc(pl.zona)} • ${esc(pl.faixaPreco)}</span></div>
      </div>
      <p class="review-dish"><strong>Pratos:</strong> ${(pl.pratosDestaque || []).map(esc).join(", ")}</p>
      <p class="muted small">Sugerido por ${esc(autor?.handle || "desconhecido")} ${autor ? `• ${esc(autor.email)}` : ""}</p>
      <div class="admin-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-admin-act="reject" data-type="lugar" data-id="${esc(pl.id)}">Recusar</button>
        <button type="button" class="btn btn-primary btn-sm" data-admin-act="approve" data-type="lugar" data-id="${esc(pl.id)}">Aprovar</button>
      </div>
    </article>`;
};

const cardAvaliacaoPendente = (r) => {
  const pl = db.estabelecimentos.find((p) => p.id === r.estabelecimentoId);
  const autor = db.usuarios.find((u) => u.id === r.autorId);
  const media = ([r.sabor, r.preco, r.espera, r.contexto].reduce((soma, nota) => soma + Number(nota || 0), 0) / 4).toFixed(1);
  return `
    <article class="review-item admin-item">
      <div class="review-top">
        <div><strong>${esc(pl?.nome || "Lugar removido")}</strong> <span class="mode-pill ${r.tipoConsumo === "SALAO" ? "salao" : ""}">${r.tipoConsumo === "SALAO" ? "No salão" : "Delivery"}</span></div>
        <strong>Nota ${media} • ${esc(r.data)}</strong>
      </div>
      <p class="review-dish"><strong>Pediu:</strong> ${esc(r.prato)}</p>
      <p class="review-text">${esc(r.comentario) || "Sem comentário."}</p>
      <p class="muted small">Autor: ${esc(r.autorHandle)}${autor ? ` • ${esc(autor.email)} • ${esc(autor.telefone)} • conta de ${esc(autor.criadoEm)}` : ""}</p>
      <div class="admin-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-admin-act="reject" data-type="avaliacao" data-id="${esc(r.id)}">Recusar</button>
        <button type="button" class="btn btn-primary btn-sm" data-admin-act="approve" data-type="avaliacao" data-id="${esc(r.id)}">Aprovar</button>
      </div>
    </article>`;
};

const linhaUsuario = (u) => `
  <div class="user-row">
    <div>
      <strong>${esc(u.handle)}</strong> ${u.role === "admin" ? '<span class="mode-pill salao">admin</span>' : ""}
      <p class="muted small">${esc(u.nome)} • ${esc(u.email)} • ${esc(u.telefone)}</p>
    </div>
    <span class="muted small">desde ${esc(u.criadoEm)}</span>
  </div>`;

async function administrarItem(acao, id) {
  if (!isAdmin()) return;
  try {
    if (acao === "delete-place") { if (!confirm("Excluir este lugar e suas avaliações? As fotos armazenadas no Cloudinary não serão apagadas automaticamente. Esta ação não pode ser desfeita.")) return; await excluirLugar(id); toast("Lugar e avaliações excluídos"); }
    if (acao === "delete-review") { if (!confirm("Excluir esta avaliação? As fotos no Cloudinary não serão apagadas automaticamente.")) return; await excluirAvaliacao(id); toast("Avaliação excluída"); }
    if (acao === "edit-place") {
      const pl = db.estabelecimentos.find(x => x.id === id); if (!pl) return;
      const nome = prompt("Nome do lugar", pl.nome); if (nome === null) return;
      const categoria = prompt("Categoria", pl.categoria); if (categoria === null) return;
      const bairro = prompt("Bairro", pl.bairro); if (bairro === null) return;
      const zona = prompt("Zona", pl.zona); if (zona === null) return;
      const faixaPreco = prompt("Faixa de preço ($ a $$$$)", pl.faixaPreco); if (faixaPreco === null) return;
      const cancelar = Symbol("cancelar");
      const obterOpcaoSimNao = (rotulo, valor) => {
        const atual = valor == null ? "a confirmar" : valor ? "sim" : "não";
        const resposta = prompt(`${rotulo} (sim/não/a confirmar)`, atual);
        if (resposta === null) return cancelar;
        const normalizada = resposta.trim().toLocaleLowerCase("pt-BR");
        if (!["sim", "não", "nao", "a confirmar"].includes(normalizada)) return undefined;
        return normalizada === "a confirmar" ? null : normalizada === "sim";
      };
      const fazSalao = obterOpcaoSimNao("Atende no salão?", pl.fazSalao);
      if (fazSalao === cancelar) return;
      if (fazSalao === undefined) { toast("Resposta inválida para atendimento no salão."); return; }
      const arCondicionado = obterOpcaoSimNao("Tem ar-condicionado?", pl.arCondicionado);
      if (arCondicionado === cancelar) return;
      if (arCondicionado === undefined) { toast("Resposta inválida para ar-condicionado."); return; }
      const fazDelivery = obterOpcaoSimNao("Faz delivery?", pl.fazDelivery);
      if (fazDelivery === cancelar) return;
      if (fazDelivery === undefined) { toast("Resposta inválida para delivery."); return; }
      const pratosDestaque = prompt("Pratos (separados por vírgula)", (pl.pratosDestaque || []).join(", ")); if (pratosDestaque === null) return;
      if (!nome.trim()) { toast("O nome do lugar não pode ficar vazio."); return; }
      await editarLugar(id, { nome: nome.trim(), categoria: categoria.trim(), bairro: bairro.trim() || "A confirmar", zona: zona.trim() || "A confirmar", faixaPreco: faixaPreco.trim() || "A confirmar", fazSalao, arCondicionado, fazDelivery, pratosDestaque: pratosDestaque.split(",").map(x=>x.trim()).filter(Boolean) }); toast("Lugar atualizado");
    }
    if (acao === "edit-review") {
      const r = db.avaliacoes.find(x => x.id === id); if (!r) return;
      const prato = prompt("Prato ou item pedido", r.prato); if (prato === null) return;
      const comentario = prompt("Comentário", r.comentario || ""); if (comentario === null) return;
      const notas = {};
      for (const key of ["sabor", "preco", "espera", "contexto"]) { const val = prompt(`Nota ${key} (1 a 5)`, r[key]); if (val === null) return; const n = Number(val); if (!Number.isFinite(n) || n < 1 || n > 5) { toast("Nota inválida (1 a 5)"); return; } notas[key] = n; }
      await editarAvaliacao(id, { prato: prato.trim(), comentario: comentario.trim(), ...notas }); toast("Avaliação atualizada");
    }
  } catch (err) { toast(erroDe(err)); }
  renderAdmin();
}

async function decidir(tipo, id, acao) {
  const aprovar = acao === "approve";
  try {
    if (tipo === "lugar") {
      await decidirItem("lugar", id, aprovar);
    } else {
      const r = db.avaliacoes.find((x) => x.id === id);
      if (!r) return;
      const pl = db.estabelecimentos.find((p) => p.id === r.estabelecimentoId);
      const jaTem = pl?.pratosDestaque?.some((d) => d.toLowerCase() === r.prato.toLowerCase());
      await decidirItem("avaliacao", id, aprovar, !jaTem ? r.prato : null, r.estabelecimentoId);
    }
    toast(aprovar ? "Publicado" : "Recusado");
  } catch (err) {
    toast(erroDe(err));
  }
}

/* ---------- Listas ---------- */
function abrirListas() {
  const body = document.getElementById("listsModalBody");
  if (!usuario) {
    body.innerHTML = `<p class="muted">Crie uma conta ou entre para montar listas.</p>
      <div class="form-actions"><button type="button" class="btn btn-primary" id="listasEntrarBtn">Entrar ou criar conta</button></div>`;
    document.getElementById("listasEntrarBtn").addEventListener("click", () => { fechar("listsModal"); abrirAuth("login"); });
    return abrir("listsModal");
  }
  const listas = usuario.listas || [];
  body.innerHTML = `
    <form id="newListForm" class="form-grid-2 newlist">
      <div class="form-field">
        <label for="newListTitle">Nova lista</label>
        <input type="text" id="newListTitle" placeholder="Ex.: Lanches rápidos no Planalto" required />
      </div>
      <div><button type="submit" class="btn btn-primary full">Criar lista</button></div>
    </form>
    ${listas.map((lst) => {
      const nomes = lst.lugaresIds.map((id) => db.estabelecimentos.find((p) => p.id === id)?.nome).filter(Boolean);
      return `
        <div class="review-item">
          <div class="review-top">
            <strong>${esc(lst.titulo)}</strong>
            <button type="button" class="btn btn-secondary btn-sm" data-copy-list="${esc(lst.id)}">Copiar p/ WhatsApp</button>
          </div>
          <p class="muted small">${nomes.length ? nomes.map(esc).join(" • ") : "Nenhum lugar salvo ainda."}</p>
        </div>`;
    }).join("")}`;

  document.getElementById("newListForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const titulo = document.getElementById("newListTitle").value.trim();
    if (!titulo) return;
    try {
      await salvarListas(usuario.id, [{ id: "lista-" + Date.now(), titulo, lugaresIds: [] }, ...listas]);
      abrirListas();
      toast("Lista criada");
    } catch (err) { toast(erroDe(err)); }
  });

  body.querySelectorAll("[data-copy-list]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const lst = listas.find((l) => l.id === btn.dataset.copyList);
      if (!lst) return;
      const nomes = lst.lugaresIds.map((id) => db.estabelecimentos.find((p) => p.id === id)?.nome).filter(Boolean);
      const texto = `MIRA MANA — ${lst.titulo}:\n` + (nomes.length ? nomes.map((n, i) => `${i + 1}. ${n}`).join("\n") : "Sem itens ainda");
      navigator.clipboard?.writeText(texto).catch(() => {});
      toast("Resumo copiado");
    })
  );
  abrir("listsModal");
}

/* ---------- Filtros e eventos ---------- */
function resetFilters() {
  filters = { search: "", categoria: "Todas", zona: "ALL", preco: "ALL", mode: "ALL", sort: "SCORE_DESC" };
  visiblePlacesLimit = PAGE_SIZE;
  document.getElementById("searchInput").value = "";
  document.getElementById("zonaFilter").value = "ALL";
  document.getElementById("precoFilter").value = "ALL";
  document.getElementById("modeFilter").value = "ALL";
  document.getElementById("sortFilter").value = "SCORE_DESC";
  renderCategories();
  renderPlaces();
}

function bindEvents() {
  document.getElementById("toggleCategoriesBtn").addEventListener("click", () => {
    categoriasExpandidas = !categoriasExpandidas;
    renderCategories();
  });
  document.getElementById("searchInput").addEventListener("input", (e) => { filters.search = e.target.value; visiblePlacesLimit = PAGE_SIZE; renderPlaces(); });
  [["zonaFilter", "zona"], ["precoFilter", "preco"], ["modeFilter", "mode"], ["sortFilter", "sort"]].forEach(([id, key]) =>
    document.getElementById(id).addEventListener("change", (e) => { filters[key] = e.target.value; visiblePlacesLimit = PAGE_SIZE; renderPlaces(); })
  );
  document.getElementById("clearFiltersBtn").addEventListener("click", resetFilters);

  document.querySelectorAll("[data-quick-sort]").forEach((btn) =>
    btn.addEventListener("click", () => {
      filters.sort = btn.dataset.quickSort;
      visiblePlacesLimit = PAGE_SIZE;
      document.getElementById("sortFilter").value = filters.sort;
      renderPlaces();
    })
  );
  document.querySelectorAll("[data-quick-mode]").forEach((btn) =>
    btn.addEventListener("click", () => {
      filters.mode = btn.dataset.quickMode;
      visiblePlacesLimit = PAGE_SIZE;
      document.getElementById("modeFilter").value = filters.mode;
      renderPlaces();
    })
  );

  document.getElementById("openReviewBtn").addEventListener("click", () => abrirAvaliacao());
  const buscaLugar = document.getElementById("revPlaceSearch");
  buscaLugar.addEventListener("focus", () => mostrarSugestoesLugar(buscaLugar.value));
  buscaLugar.addEventListener("input", () => {
    document.getElementById("revPlaceSelect").value = "";
    buscaLugar.setCustomValidity("Selecione um estabelecimento da lista de sugestões.");
    mostrarSugestoesLugar(buscaLugar.value);
  });
  buscaLugar.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !document.getElementById("revPlaceOptions").hidden) {
      e.preventDefault();
      fecharSugestoesLugar();
    }
    if (e.key === "ArrowDown") {
      if (document.getElementById("revPlaceOptions").hidden) mostrarSugestoesLugar(buscaLugar.value);
      document.querySelector("#revPlaceOptions [data-place-id]")?.focus();
    }
  });
  const listaSugestoesLugar = document.getElementById("revPlaceOptions");
  listaSugestoesLugar.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Escape") return;
    e.preventDefault();
    if (e.key === "Escape") {
      buscaLugar.focus();
      fecharSugestoesLugar();
      return;
    }
    const opcoes = [...listaSugestoesLugar.querySelectorAll("[data-place-id]")];
    const atual = opcoes.indexOf(document.activeElement);
    if (e.key === "ArrowUp" && atual === 0) return buscaLugar.focus();
    const proximo = e.key === "ArrowDown" ? Math.min(atual + 1, opcoes.length - 1) : Math.max(atual - 1, 0);
    if (opcoes[proximo]) opcoes[proximo].focus();
  });
  listaSugestoesLugar.addEventListener("click", (e) => {
    const opcao = e.target.closest("[data-place-id]");
    if (opcao) selecionarLugarAvaliacao(opcao.dataset.placeId);
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".place-autocomplete")) fecharSugestoesLugar();
  });
  document.getElementById("chooseReviewPhotos").addEventListener("click", () => document.getElementById("revPhotos").click());
  document.getElementById("revPhotos").addEventListener("change", (e) => {
    const arquivos = [...e.target.files];
    const resumo = arquivos.length === 0 ? "Nenhuma foto selecionada"
      : arquivos.length <= 2 ? arquivos.map((arquivo) => arquivo.name).join(", ")
        : `${arquivos.length} fotos selecionadas`;
    document.getElementById("revPhotosName").textContent = resumo;
  });
  document.getElementById("openListsBtn").addEventListener("click", abrirListas);
  document.getElementById("accountBtn").addEventListener("click", () => (usuario ? abrirConta() : abrirAuth("login")));
  document.getElementById("adminBtn").addEventListener("click", abrirAdmin);
  document.getElementById("heroIdentityBtn")?.addEventListener("click", () => (usuario ? abrirConta() : abrirAuth("cadastro")));

  document.getElementById("reviewForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const placeId = document.getElementById("revPlaceSelect").value;
    const prato = document.getElementById("revDishInput").value.trim();
    if (!placeId) {
      const busca = document.getElementById("revPlaceSearch");
      busca.setCustomValidity("Selecione um estabelecimento da lista de sugestões.");
      busca.reportValidity();
      return;
    }
    if (!prato) return;
    const admin = isAdmin();
    const botao = e.submitter;
    if (botao) botao.disabled = true;
    try {
      await criarAvaliacao({
        estabelecimentoId: placeId,
        autorHandle: usuario.handle,
        autorAvatar: usuario.avatar,
        tipoConsumo: document.getElementById("revModeSelect").value,
        prato,
        sabor: Number(document.getElementById("revSabor").value),
        preco: Number(document.getElementById("revPreco").value),
        espera: Number(document.getElementById("revEspera").value),
        contexto: Number(document.getElementById("revContexto").value),
        comentario: document.getElementById("revComment").value.trim(),
        fotos: await enviarFotosAvaliacao(usuario.id, document.getElementById("revPhotos").files)
      }, { uid: usuario.id, admin });
      if (admin) {
        const pl = db.estabelecimentos.find((p) => p.id === placeId);
        if (pl && !pl.pratosDestaque?.some((d) => d.toLowerCase() === prato.toLowerCase())) await adicionarPratoAoLugar(placeId, prato);
      }
      fechar("reviewModal");
      resetarFormAvaliacao();
      toast(admin ? "Avaliação publicada" : "Avaliação enviada para análise");
    } catch (err) {
      toast(erroDe(err));
    } finally {
      if (botao) botao.disabled = false;
    }
  });

  document.getElementById("revModeSelect").addEventListener("change", (e) => {
    document.getElementById("revContextoLabel").textContent = e.target.value === "DELIVERY" ? "Embalagem & integridade" : "Ambiente / salão";
  });
  [["revSabor", "revSaborVal"], ["revPreco", "revPrecoVal"], ["revEspera", "revEsperaVal"], ["revContexto", "revContextoVal"]].forEach(([r, l]) =>
    document.getElementById(r).addEventListener("input", (e) => (document.getElementById(l).textContent = Number(e.target.value).toFixed(1)))
  );

  document.getElementById("cancelReviewBtn").addEventListener("click", () => fechar("reviewModal"));
  document.getElementById("closeReviewModal").addEventListener("click", () => fechar("reviewModal"));
  document.getElementById("closePlaceModal").addEventListener("click", () => fechar("placeModal"));
  document.getElementById("closeAuthModal").addEventListener("click", () => fechar("authModal"));
  document.getElementById("closeAccountModal").addEventListener("click", () => fechar("accountModal"));
  document.getElementById("closeAdminModal").addEventListener("click", () => fechar("adminModal"));
  document.getElementById("closeListsModal").addEventListener("click", () => fechar("listsModal"));
  document.getElementById("closePlaceFormModal").addEventListener("click", () => fechar("placeFormModal"));

  document.getElementById("adminBody").addEventListener("click", async (e) => {
    const manage = e.target.closest("[data-admin-manage]");
    if (manage) { await administrarItem(manage.dataset.adminManage, manage.dataset.id); return; }
    const act = e.target.closest("[data-admin-act]");
    if (act) return decidir(act.dataset.type, act.dataset.id, act.dataset.adminAct);
    if (e.target.closest("[data-admin-novo-lugar]")) {
      fechar("adminModal");
      abrirFormLugar("fixo");
    }
  });

  MODAL_IDS.forEach((id) => {
    const backdrop = document.getElementById(id);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) fechar(id); });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    const abertos = document.querySelectorAll(".modal-backdrop:not([hidden])");
    const modal = abertos[abertos.length - 1];
    if (!modal) return;
    e.preventDefault();
    fechar(modal.id);
  });
}

/* ---------- Inicialização ---------- */
bindEvents();
renderAll();

verificarResultadoRedirect().catch((err) => toast(erroDe(err)));

observarSessao((perfil, erroAuth) => {
  if (erroAuth) toast(erroDe(erroAuth));
  usuario = perfil;
  carregando = true;
  db.estabelecimentos = []; db.avaliacoes = []; db.usuarios = [];
  renderAll();
  iniciarDados(perfil, (dados) => {
    usuario = dados.perfil;
    db.estabelecimentos = dados.estabelecimentos;
    db.avaliacoes = dados.avaliacoes;
    db.usuarios = dados.usuarios;
    carregando = false;
    renderAll();
    if (!document.getElementById("adminModal").hidden) renderAdmin();
  });
});
