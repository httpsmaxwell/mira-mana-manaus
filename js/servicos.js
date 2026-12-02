import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  onAuthStateChanged, deleteUser, GoogleAuthProvider, signInWithRedirect,
  linkWithRedirect, getRedirectResult
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, collection, addDoc, onSnapshot, getDocs,
  query, where, runTransaction, serverTimestamp, arrayUnion, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { cloudinaryConfig } from "./cloudinary-config.js";
import { somenteDigitos, emailValido, telefoneValido, senhaValida, cpfValido, hashCpf } from "./validacao.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const fs = getFirestore(app);

const hoje = () => {
  const partes = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Manaus", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return `${partes.year}-${partes.month}-${partes.day}`;
};

/* ---------- Sessão ---------- */
export function observarSessao(cb) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) return cb(null);
    try {
      const token = await user.getIdTokenResult(true);
      const perfilSnap = await getDoc(doc(fs, "usuarios", user.uid));
      if (auth.currentUser?.uid !== user.uid) return;
      let perfil = perfilSnap.exists() ? perfilSnap.data() : {};
      if (!perfilSnap.exists() && user.providerData.some((provider) => provider.providerId === "google.com")) {
        perfil = await criarPerfilGoogle(user);
      }
      if (auth.currentUser?.uid !== user.uid) return;
      cb({ id: user.uid, role: token.claims.admin ? "admin" : "user", listas: [], ...perfil,
        googleVinculada: user.providerData.some((provider) => provider.providerId === "google.com") });
    } catch (err) {
      cb(null, err);
      await signOut(auth).catch(() => {});
    }
  });
}

function criarPerfilGoogle(user) {
  const nome = user.displayName?.trim() || user.email?.split("@")[0] || "Usuário Google";
  const baseHandle = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 18) || "usuario";
  const handle = `@${baseHandle}_${user.uid.slice(-6).toLowerCase()}`;
  const perfilRef = doc(fs, "usuarios", user.uid);
  const reservaHandleRef = doc(fs, "reservas", `handle_${handle}`);
  let perfilFinal;

  return runTransaction(fs, async (tx) => {
    const [perfilSnap, handleSnap] = await Promise.all([tx.get(perfilRef), tx.get(reservaHandleRef)]);
    if (perfilSnap.exists()) { perfilFinal = perfilSnap.data(); return perfilFinal; }
    if (handleSnap.exists() && handleSnap.data().uid !== user.uid) throw new Error("Não foi possível criar seu pseudônimo Google. Entre em contato com o administrador.");

    const dados = {
      nome,
      email: user.email || "",
      handle,
      avatar: nome.split(/\s+/).slice(0, 2).map((parte) => parte[0]?.toUpperCase()).join("") || "G",
      bairro: "A confirmar",
      criadoEm: hoje(),
      role: "user",
      listas: []
    };
    if (!handleSnap.exists()) tx.set(reservaHandleRef, { uid: user.uid, criadoEm: serverTimestamp() });
    tx.set(perfilRef, dados);
    perfilFinal = dados;
    return perfilFinal;
  });
}

export function entrarComGoogle() {
  return signInWithRedirect(auth, new GoogleAuthProvider());
}

export function vincularGoogle() {
  if (!auth.currentUser) throw new Error("Entre na sua conta antes de vincular o Google.");
  return linkWithRedirect(auth.currentUser, new GoogleAuthProvider());
}

export function verificarResultadoRedirect() {
  return getRedirectResult(auth);
}

export async function entrar(email, senha) {
  try {
    await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), senha);
  } catch (err) {
    throw new Error("E-mail ou senha incorretos.");
  }
}

export const sair = () => signOut(auth);

/* ---------- Cadastro ---------- */
export async function cadastrar(d) {
  const nome = d.nome.trim();
  const email = d.email.trim().toLowerCase();
  const telefone = somenteDigitos(d.telefone);
  const handle = "@" + d.handle.trim().replace(/^@/, "").replace(/\s+/g, "_").toLowerCase();

  if (nome.length < 3) throw new Error("Informe seu nome completo.");
  if (!emailValido(email)) throw new Error("E-mail inválido.");
  if (!telefoneValido(telefone)) throw new Error("Telefone inválido. Use DDD + número.");
  if (!cpfValido(d.cpf)) throw new Error("CPF inválido. Confira os números.");
  if (!senhaValida(d.senha)) throw new Error("A senha precisa ter 8 caracteres, com letras e números.");
  if (handle.length < 4) throw new Error("Escolha um @pseudônimo com pelo menos 3 letras.");

  const cpfHash = await hashCpf(d.cpf);
  const cred = await createUserWithEmailAndPassword(auth, email, d.senha);
  const uid = cred.user.uid;

  try {
    await runTransaction(fs, async (tx) => {
      const refCpf = doc(fs, "reservas", "cpf_" + cpfHash);
      const refTel = doc(fs, "reservas", "tel_" + telefone);
      const refHandle = doc(fs, "reservas", "handle_" + handle);

      // 1. TODAS as leituras primeiro
      const [snapCpf, snapTel, snapHandle] = await Promise.all([
        tx.get(refCpf),
        tx.get(refTel),
        tx.get(refHandle)
      ]);

      if (snapCpf.exists()) throw new Error("Este CPF já possui uma conta.");
      if (snapTel.exists()) throw new Error("Este telefone já está em uso.");
      if (snapHandle.exists()) throw new Error("Este @pseudônimo já existe. Escolha outro.");

      // 2. TODAS as escritas depois
      const dadosReserva = { uid, criadoEm: serverTimestamp() };
      tx.set(refCpf, dadosReserva);
      tx.set(refTel, dadosReserva);
      tx.set(refHandle, dadosReserva);

      tx.set(doc(fs, "usuarios", uid), {
        nome, email, telefone, handle,
        avatar: nome.split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join(""),
        bairro: d.bairro.trim() || "Manaus",
        criadoEm: hoje(),
        role: "user",
        listas: []
      });
    });
  } catch (err) {
    // Desfaz a conta de login se o cadastro não puder ser concluído
    await deleteUser(cred.user).catch(() => {});
    throw err;
  }
}

/* ---------- Dados em tempo real ---------- */
let desinscrever = [];

// Mantém um mapa por consulta e junta tudo em listas únicas.
export function iniciarDados(usuario, onChange) {
  desinscrever.forEach((fn) => fn());
  desinscrever = [];
  const grupos = { aprov: new Map(), av: new Map(), meusL: new Map(), meusA: new Map(), pendL: new Map(), usuarios: new Map() };
  let perfil = usuario;

  const emitir = () => {
    const juntar = (...mapas) => {
      const out = new Map();
      mapas.forEach((m) => m.forEach((v, k) => out.set(k, v)));
      return [...out.values()];
    };
    onChange({
      perfil,
      estabelecimentos: juntar(grupos.aprov, grupos.meusL, grupos.pendL),
      avaliacoes: juntar(grupos.av, grupos.meusA),
      usuarios: [...grupos.usuarios.values()]
    });
  };

  const ouvir = (q, grupo, mapa) =>
    onSnapshot(q, (snap) => {
      snap.docChanges().forEach((ch) => {
        if (ch.type === "removed") mapa.delete(ch.doc.id);
        else mapa.set(ch.doc.id, { id: ch.doc.id, ...ch.doc.data() });
      });
      emitir();
    }, (err) => console.warn("Consulta sem permissão:", grupo, err.message));

  const est = collection(fs, "estabelecimentos");
  const av = collection(fs, "avaliacoes");

  // O catálogo aprovado e suas resenhas são públicos, inclusive para visitantes.
  desinscrever.push(ouvir(query(est, where("status", "==", "aprovado")), "aprov", grupos.aprov));
  if (usuario?.role === "admin") {
    // O painel administrativo precisa encontrar avaliações de qualquer autor e status.
    desinscrever.push(ouvir(av, "av", grupos.av));
  } else {
    desinscrever.push(ouvir(query(av, where("status", "==", "aprovada")), "av", grupos.av));
  }

  if (usuario) {
    desinscrever.push(ouvir(query(est, where("autorId", "==", usuario.id)), "meusL", grupos.meusL));
    if (usuario.role !== "admin") desinscrever.push(ouvir(query(av, where("autorId", "==", usuario.id)), "meusA", grupos.meusA));
  }

  if (usuario?.role === "admin") {
    desinscrever.push(ouvir(query(est, where("status", "==", "pendente")), "pendL", grupos.pendL));
    desinscrever.push(ouvir(collection(fs, "usuarios"), "usuarios", grupos.usuarios));
  }

  // Perfil próprio (para listas e dados da conta)
  if (usuario) {
    desinscrever.push(onSnapshot(doc(fs, "usuarios", usuario.id), (snap) => {
      if (snap.exists()) perfil = { ...perfil, id: usuario.id, role: usuario.role, ...snap.data() };
      emitir();
    }));
  }
}

/* ---------- Escritas ---------- */
export function criarLugar(d, { uid, aprovadoDireto, fixo }) {
  return addDoc(collection(fs, "estabelecimentos"), {
    ...d,
    status: aprovadoDireto ? "aprovado" : "pendente",
    origem: fixo ? "admin" : "usuario",
    autorId: fixo ? null : uid,
    criadoEm: hoje()
  });
}

export function criarAvaliacao(d, { uid, admin }) {
  return addDoc(collection(fs, "avaliacoes"), {
    ...d,
    autorId: uid,
    status: admin ? "aprovada" : "pendente",
    data: hoje()
  });
}

export async function decidirItem(tipo, id, aprovar, pratoParaAdicionar = null, estabelecimentoId = null) {
  const colecao = tipo === "lugar" ? "estabelecimentos" : "avaliacoes";
  const status = tipo === "lugar" ? (aprovar ? "aprovado" : "rejeitado") : (aprovar ? "aprovada" : "rejeitada");
  await updateDoc(doc(fs, colecao, id), { status });
  if (aprovar && tipo === "avaliacao" && pratoParaAdicionar && estabelecimentoId) {
    await updateDoc(doc(fs, "estabelecimentos", estabelecimentoId), { pratosDestaque: arrayUnion(pratoParaAdicionar) });
  }
}

export function adicionarPratoAoLugar(estabelecimentoId, prato) {
  return updateDoc(doc(fs, "estabelecimentos", estabelecimentoId), { pratosDestaque: arrayUnion(prato) });
}

export function salvarListas(uid, listas) {
  return updateDoc(doc(fs, "usuarios", uid), { listas });
}

/* ---------- Administração e fotos ---------- */
export async function editarLugar(id, dados) { return updateDoc(doc(fs, "estabelecimentos", id), dados); }
export async function excluirLugar(id) {
  const reviews = await getDocs(query(collection(fs, "avaliacoes"), where("estabelecimentoId", "==", id)));
  // As fotos ficam no Cloudinary. Sem backend seguro, não apagamos mídia por API no navegador.
  await Promise.all(reviews.docs.map((d) => deleteDoc(d.ref)));
  return deleteDoc(doc(fs, "estabelecimentos", id));
}
export async function editarAvaliacao(id, dados) { return updateDoc(doc(fs, "avaliacoes", id), dados); }
export async function excluirAvaliacao(id) { return deleteDoc(doc(fs, "avaliacoes", id)); }


export async function enviarFotosAvaliacao(uid, arquivos) {
  const cloudName = String(cloudinaryConfig.cloudName || "").trim();
  const uploadPreset = String(cloudinaryConfig.uploadPreset || "").trim();
  if (!cloudName || !uploadPreset) {
    if (arquivos && arquivos.length) throw new Error("Configure o Cloudinary em js/cloudinary-config.js antes de enviar fotos.");
    return [];
  }
  const files = [...(arquivos || [])];
  if (files.length > 4) throw new Error("Você pode enviar no máximo 4 fotos por avaliação.");
  const fotos = [];
  const formatosPermitidos = ["image/jpeg", "image/png", "image/webp"];
  for (const file of files) {
    if (!formatosPermitidos.includes(file.type)) throw new Error("Use apenas imagens JPG, PNG ou WebP.");
    if (file.size > 5 * 1024 * 1024) throw new Error("Cada foto deve ter no máximo 5 MB.");
    const form = new FormData();
    form.append("file", file);
    form.append("upload_preset", uploadPreset);
    form.append("folder", "mira-mana/reviews");
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
    const response = await fetch(endpoint, { method: "POST", body: form });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.secure_url) {
      throw new Error(result.error?.message || "Não foi possível enviar a foto. Confira a configuração do Cloudinary.");
    }
    fotos.push({ url: result.secure_url, publicId: result.public_id, nome: file.name, provider: "cloudinary" });
  }
  return fotos;
}
