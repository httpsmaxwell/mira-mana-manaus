export const somenteDigitos = (s) => (s || "").replace(/\D/g, "");
export const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
export const telefoneValido = (t) => /^[1-9]{2}9?\d{8}$/.test(somenteDigitos(t));
export const senhaValida = (s) => s.length >= 8 && /[A-Za-z]/.test(s) && /\d/.test(s);

export function cpfValido(raw) {
  const c = somenteDigitos(raw);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (let t = 9; t < 11; t++) {
    let soma = 0;
    for (let i = 0; i < t; i++) soma += Number(c[i]) * (t + 1 - i);
    if (((soma * 10) % 11) % 10 !== Number(c[t])) return false;
  }
  return true;
}

// Hash simples para checar duplicidade sem guardar o CPF em texto puro.
// Atenção: o CPF tem poucas combinações; o ideal é gerar este hash numa Cloud Function com segredo.
export async function hashCpf(cpf) {
  const data = new TextEncoder().encode("MM_CPF::" + somenteDigitos(cpf));
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
