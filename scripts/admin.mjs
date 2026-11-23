// Uso (rode no seu computador, uma vez):
//   npm i firebase-admin
//   export GOOGLE_APPLICATION_CREDENTIALS=/caminho/chave-de-servico.json
//   node scripts/admin.mjs set-admin seu@email.com
//   node scripts/admin.mjs seed
// A chave de serviço fica só no seu computador. NUNCA coloque no site.
import admin from "firebase-admin";
import fs from "node:fs";

admin.initializeApp({ credential: admin.credential.applicationDefault() });
const [, , comando, arg] = process.argv;

if (comando === "set-admin") {
  const user = await admin.auth().getUserByEmail(arg);
  await admin.auth().setCustomUserClaims(user.uid, { admin: true });
  await admin.firestore().doc(`usuarios/${user.uid}`).set({ role: "admin" }, { merge: true });
  console.log(`Administrador definido: ${arg}. Ela precisa sair e entrar de novo para o papel valer.`);
} else if (comando === "seed") {
  // Lê as listas de estabelecimentos e avaliações iniciais do data.js
  const src = fs.readFileSync(new URL("../data.js", import.meta.url), "utf8");
  const { ESTABELECIMENTOS_INICIAIS, AVALIACOES_INICIAIS } = new Function(src + "; return { ESTABELECIMENTOS_INICIAIS, AVALIACOES_INICIAIS };")();
  const db = admin.firestore();
  const batch = db.batch();
  ESTABELECIMENTOS_INICIAIS.forEach((p) =>
    batch.set(db.doc(`estabelecimentos/${p.id}`), { ...p, status: "aprovado", origem: "admin", autorId: null })
  );
  AVALIACOES_INICIAIS.forEach((r) =>
    batch.set(db.doc(`avaliacoes/${r.id}`), { ...r, status: "aprovada", autorId: null })
  );
  await batch.commit();
  console.log(`Seed concluído: ${ESTABELECIMENTOS_INICIAIS.length} lugares, ${AVALIACOES_INICIAIS.length} avaliações.`);
} else {
  console.log("Comandos: set-admin <email> | seed");
}
