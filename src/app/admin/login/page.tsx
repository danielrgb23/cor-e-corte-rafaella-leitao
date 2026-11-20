import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ehAdmin } from "@/lib/auth";
import { FormLogin } from "./form";

export const metadata: Metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function Login() {
  if (await ehAdmin()) redirect("/admin/comissoes");
  return (
    <main className="login">
      <FormLogin />
    </main>
  );
}
