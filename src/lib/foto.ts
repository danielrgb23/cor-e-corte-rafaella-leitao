import "server-only";
import { run } from "./db";

/** Foto já reduzida no aparelho (quadrada, ~320 px). Este limite só barra arquivos fora do esperado. */
const MAX_BYTES = 300 * 1024;

/**
 * Troca (ou apaga, com null) a foto de um funcionário. Recebe um data URL vindo do navegador.
 * Devolve uma mensagem de erro, ou null quando deu certo.
 */
export async function gravarFoto(colaboradorId: number, dataUrl: string | null): Promise<string | null> {
  if (dataUrl === null) {
    await run("UPDATE colaboradores SET foto = NULL, foto_tipo = NULL, foto_versao = foto_versao + 1 WHERE id = ?", [colaboradorId]);
    return null;
  }
  const m = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return "Formato de imagem não aceito. Use uma foto JPG, PNG ou WebP.";
  if (Math.floor((m[2].length * 3) / 4) > MAX_BYTES) return "A foto ficou grande demais. Tente outra.";
  await run("UPDATE colaboradores SET foto = ?, foto_tipo = ?, foto_versao = foto_versao + 1 WHERE id = ?", [m[2], m[1], colaboradorId]);
  return null;
}
