// Uso local:
//   node scripts/admin.mjs sync-catalog          (prévia, sem gravar)
//   node scripts/admin.mjs sync-catalog --apply --confirm="APAGAR EXEMPLOS E SUBIR CATALOGO"
//                                           (prévia + confirmação explícita)
// A chave JSON do Firebase permanece no computador e nunca deve ir para o Git.
import { createRequire } from "node:module";
import { createInterface } from "node:readline/promises";
import fs from "node:fs";

// O firebase-admin é dependência local da pasta firebase/, não do front-end.
const require = createRequire(new URL("../firebase/package.json", import.meta.url));
const admin = require("firebase-admin");
const PROJECT_ID = "mira-mana";
const [, , comando, arg] = process.argv;

if (comando === "set-admin") {
  admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: PROJECT_ID });
  const user = await admin.auth().getUserByEmail(arg);
  await admin.auth().setCustomUserClaims(user.uid, { admin: true });
  await admin.firestore().doc(`usuarios/${user.uid}`).set({ role: "admin" }, { merge: true });
  console.log(`Administrador definido: ${arg}. A conta precisa sair e entrar novamente.`);
} else if (comando === "sync-catalog") {
  const aplicar = process.argv.includes("--apply");
  const src = fs.readFileSync(new URL("../data.js", import.meta.url), "utf8");
  const dados = new Function(src + "; return { ESTABELECIMENTOS_INICIAIS, AVALIACOES_INICIAIS };")();
  const { ESTABELECIMENTOS_INICIAIS, AVALIACOES_INICIAIS } = dados;
  if (AVALIACOES_INICIAIS.length !== 0) throw new Error("A carga inicial deve permanecer sem avaliações.");
  const contagemPorCategoria = new Map();
  ESTABELECIMENTOS_INICIAIS.forEach((p) => contagemPorCategoria.set(p.categoria, (contagemPorCategoria.get(p.categoria) || 0) + 1));
  if ([...contagemPorCategoria.values()].some((total) => total !== 10)) throw new Error("Cada categoria precisa ter exatamente 10 estabelecimentos.");
  if (new Set(ESTABELECIMENTOS_INICIAIS.map((p) => p.id)).size !== ESTABELECIMENTOS_INICIAIS.length) throw new Error("Há IDs duplicados no catálogo.");

  let chavePath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (!chavePath) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    chavePath = (await rl.question("Caminho local do JSON da chave de serviço (não cole o conteúdo): ")).trim().replace(/^['"]|['"]$/g, "");
    rl.close();
  }
  if (!chavePath || !fs.existsSync(chavePath)) throw new Error("Não encontrei o arquivo de chave informado.");
  const credencial = JSON.parse(fs.readFileSync(chavePath, "utf8"));
  if (credencial.project_id !== PROJECT_ID) throw new Error(`A chave informada não pertence ao projeto Firebase ${PROJECT_ID}.`);
  admin.initializeApp({ credential: admin.credential.cert(credencial), projectId: PROJECT_ID });

  const db = admin.firestore();
  const idsExemplo = Array.from({ length: 12 }, (_, i) => `est-${String(i + 1).padStart(2, "0")}`);
  const [lugaresExemplo, docsNovos] = await Promise.all([
    db.getAll(...idsExemplo.map((id) => db.doc(`estabelecimentos/${id}`))),
    db.getAll(...ESTABELECIMENTOS_INICIAIS.map((p) => db.doc(`estabelecimentos/${p.id}`)))
  ]);
  const avaliacoes = new Map();
  for (let i = 0; i < idsExemplo.length; i += 10) {
    const loteIds = idsExemplo.slice(i, i + 10);
    const snap = await db.collection("avaliacoes").where("estabelecimentoId", "in", loteIds).get();
    snap.docs.forEach((d) => avaliacoes.set(d.id, d));
  }
  for (const id of ["rev-1", "rev-2", "rev-3", "rev-4"]) {
    const snap = await db.doc(`avaliacoes/${id}`).get();
    if (snap.exists) avaliacoes.set(snap.id, snap);
  }

  const categorias = new Set(ESTABELECIMENTOS_INICIAIS.map((p) => p.categoria));
  console.log("Projeto Firebase: mira-mana");
  console.log(`Catálogo: ${ESTABELECIMENTOS_INICIAIS.length} estabelecimentos em ${categorias.size} categorias; avaliações iniciais: ${AVALIACOES_INICIAIS.length}.`);
  console.log(`Exemplos encontrados no Firestore para remoção: ${lugaresExemplo.filter((d) => d.exists).length} lugares e ${avaliacoes.size} avaliações ligadas a esses exemplos.`);
  console.log(`Cadastros com os novos IDs já existentes (serão preservados): ${docsNovos.filter((d) => d.exists).length}.`);
  console.log("Fotos armazenadas no Cloudinary serão preservadas.");

  if (!aplicar) {
    console.log("Prévia somente leitura concluída. Para gravar, rode novamente com --apply.");
  } else {
    let confirmacao = process.argv.find((v) => v.startsWith("--confirm="))?.slice("--confirm=".length);
    if (!confirmacao) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      confirmacao = await rl.question("Digite APAGAR EXEMPLOS E SUBIR CATALOGO para confirmar: ");
      rl.close();
    }
    if (confirmacao !== "APAGAR EXEMPLOS E SUBIR CATALOGO") throw new Error("Confirmação incorreta; nenhuma gravação foi executada.");

    const novos = ESTABELECIMENTOS_INICIAIS.filter((_, i) => !docsNovos[i].exists);
    const operacoes = [
      ...novos.map((p) => (batch) => batch.create(db.doc(`estabelecimentos/${p.id}`), {
        ...p, status: "aprovado", origem: "admin", autorId: null
      })),
      ...Array.from(avaliacoes.values(), (d) => (batch) => batch.delete(d.ref)),
      ...lugaresExemplo.filter((d) => d.exists).map((d) => (batch) => batch.delete(d.ref))
    ];
    for (let i = 0; i < operacoes.length; i += 450) {
      const batch = db.batch();
      operacoes.slice(i, i + 450).forEach((op) => op(batch));
      await batch.commit();
    }
    console.log(`Concluído: ${novos.length} estabelecimentos adicionados; ${avaliacoes.size} avaliações e ${lugaresExemplo.filter((d) => d.exists).length} exemplos removidos.`);
    console.log("Fotos no Cloudinary preservadas.");
  }
} else if (comando === "seed") {
  console.log("O seed antigo foi desativado. Use sync-catalog para ver a prévia e --apply para confirmar.");
} else {
  console.log("Comandos: set-admin <email> | sync-catalog [--apply]");
}
