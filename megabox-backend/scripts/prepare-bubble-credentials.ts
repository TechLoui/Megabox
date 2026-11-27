import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes, createHash } from "node:crypto";

/** Offline material only. Never contacts Railway, Firebase or Bubble. */
async function main() {
  const project = await fs.realpath(path.resolve(__dirname, "..")), runtime = path.join(project, ".runtime");
  const args = process.argv.slice(2); if (args.length) throw new Error("Este comando usa somente o destino privado padrão, sem parâmetros.");
  const norm = (value: string) => process.platform === "win32" ? value.toLowerCase() : value;
  try { const stat = await fs.lstat(runtime); if (stat.isSymbolicLink() || !stat.isDirectory() || norm(await fs.realpath(runtime)) !== norm(runtime)) throw new Error("Destino privado inválido."); } catch (error: any) { if (error.code !== "ENOENT") throw error; await fs.mkdir(runtime, { mode: 0o700 }); }
  const expiresAt = new Date(Date.now() + 90 * 86400000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const capabilities = ["clients:create", "clients:read", "branches:create", "users:create", "shipments:write", "shipments:read", "documents:write"];
  const credentials = ["test", "production"].map(environment => {
    const token = "mbx_bubble_" + environment + "_" + randomBytes(32).toString("base64url");
    return { environment, authorization_header: "Bearer " + token, private_config_entry: { key_id: "bubble-" + environment + "-" + randomBytes(6).toString("hex"), integration_id: "bubble-megabox", environment, enabled: false, token_sha256: createHash("sha256").update(token).digest("hex"), capabilities, account_ids: [], seller_id: null, expires_at: expiresAt } };
  });
  const generatedAt = new Date().toISOString();
  const clientPayload = { status: "NOT_ACTIVATED", api_url_planned_not_published: "https://megabox-production.up.railway.app/api/integrations/bubble/v2", generated_at: generatedAt, expires_at: expiresAt, credentials: credentials.map(value => ({ environment: value.environment, authorization_header: value.authorization_header })), instructions: "Arquivo confidencial para os campos privados Development/Live do API Connector. API ainda não publicada/ativada. Não publicar as chaves no navegador, URLs ou exemplos de inicialização." };
  const payload = {
    status: "NOT_ACTIVATED", audience: "SERVER_OWNER_ONLY_DO_NOT_SEND_TO_BUBBLE", generated_at: generatedAt, expires_at: expiresAt,
    private_railway_proposal: {
      BUBBLE_INTEGRATION_ENABLED: "0", BUBBLE_TEST_WRITE_ENABLED: "0", BUBBLE_PRODUCTION_WRITE_ENABLED: "0", BUBBLE_TRUST_PROXY: "1",
      BUBBLE_INTEGRATION_KEYS_JSON: JSON.stringify(credentials.map(value => value.private_config_entry)), BUBBLE_RESPONSE_KEY_BASE64: randomBytes(32).toString("base64"),
      BUBBLE_PORTAL_BASE_URL: "https://www.grupomegabox.com.br", BUBBLE_TEST_PORTAL_BASE_URL: "",
    },
    instructions: "Este arquivo contém a chave de cifragem das respostas e apenas hashes das API keys. Não enviar ao Bubble. A proposta Railway está DESATIVADA e não deve ser aplicada sem publicar/revisar o código. TEST exige projeto/Auth/bucket e portal próprios. Configure o vendedor por UID aprovado quando necessário. Nunca publicar este arquivo nem enviar a chave de serviço Firebase ao Bubble."
  };
  const prefix = path.join(runtime, "bubble-v2-" + generatedAt.replace(/[:.]/g, "-"));
  const serverFile = prefix + ".server.private.json", clientFile = prefix + ".bubble.private.json";
  for (const [target, value] of [[serverFile, payload], [clientFile, clientPayload]] as const) { const handle = await fs.open(target, "wx", 0o600); try { await handle.writeFile(JSON.stringify(value, null, 2) + "\n"); await handle.sync(); } finally { await handle.close(); } }
  console.log(JSON.stringify({ status: "NOT_ACTIVATED", bubble_private_file: clientFile, server_private_file: serverFile, expires_at: expiresAt, keys_generated: 2, cloud_changes: false }));
}
main().catch(() => { console.error("Não foi possível preparar o material privado; nenhum serviço foi alterado."); process.exitCode = 1; });
