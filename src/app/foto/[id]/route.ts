import type { NextRequest } from "next/server";
import { q1 } from "@/lib/db";

/** Foto do funcionário. A URL leva ?v=<versão>, então pode ficar em cache para sempre. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = await q1<{ foto: string | null; foto_tipo: string | null }>("SELECT foto, foto_tipo FROM colaboradores WHERE id = ?", [Number.parseInt(id, 10) || 0]);
  if (!r?.foto || !r.foto_tipo) return new Response(null, { status: 404 });
  return new Response(Buffer.from(r.foto, "base64"), {
    headers: { "Content-Type": r.foto_tipo, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
