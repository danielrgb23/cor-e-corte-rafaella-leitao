"use client";

import { useRef, useState } from "react";
import { Avatar, Icone } from "./ui";

const LADO = 320;

/**
 * Reduz a foto no próprio aparelho: recorte quadrado no centro, 320 px, WebP (ou JPEG onde o navegador não gera WebP).
 * Fica com ~20–40 KB, então pode ir direto para o banco.
 */
export async function reduzirFoto(arquivo: File): Promise<string> {
  if (!arquivo.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem.");
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode().catch(() => {
      throw new Error("Não foi possível abrir esta imagem. Tente outra.");
    });
    const menor = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = LADO;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Este aparelho não conseguiu preparar a foto.");
    ctx.imageSmoothingQuality = "high";
    // Recorte um pouco acima do centro: em retratos, o rosto costuma ficar no terço de cima.
    const sx = (img.naturalWidth - menor) / 2;
    const sy = Math.max(0, (img.naturalHeight - menor) * 0.35);
    ctx.drawImage(img, sx, sy, menor, menor, 0, 0, LADO, LADO);
    const webp = canvas.toDataURL("image/webp", 0.82);
    return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Campo de foto do formulário de funcionário (admin). Envia `foto` = data URL, "remover" ou vazio (sem mudança). */
export function FotoCampo({ nome, matiz, foto }: { nome: string; matiz: number; foto: string | null }) {
  const [valor, setValor] = useState("");
  const [previa, setPrevia] = useState<string | null>(foto);
  const [erro, setErro] = useState("");
  const entrada = useRef<HTMLInputElement>(null);

  return (
    <div className="foto-campo">
      <input type="hidden" name="foto" value={valor} />
      <Avatar nome={nome || "?"} matiz={matiz} foto={previa} tamanho="g" />
      <div className="foto-campo-acoes">
        <span className="rotulo">Foto</span>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-p" onClick={() => entrada.current?.click()}>
            <Icone nome="camera" /> {previa ? "Trocar foto" : "Pôr foto"}
          </button>
          {previa && (
            <button type="button" className="btn btn-p btn-liso" onClick={() => { setPrevia(null); setValor(foto ? "remover" : ""); }}>
              Tirar foto
            </button>
          )}
        </div>
        {erro ? <small className="erro-form">{erro}</small> : <small>Aparece no tablet, na escolha do nome.</small>}
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const arquivo = e.target.files?.[0];
          e.target.value = "";
          if (!arquivo) return;
          try {
            const dados = await reduzirFoto(arquivo);
            setErro("");
            setPrevia(dados);
            setValor(dados);
          } catch (err) {
            setErro(err instanceof Error ? err.message : "Não foi possível usar esta foto.");
          }
        }}
      />
    </div>
  );
}
