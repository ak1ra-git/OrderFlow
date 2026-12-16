"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { ApiError, authApi } from "@/services/api";

export default function AdminLoginPage() {
  const router = useRouter();
  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const demoPassword =
    process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD || "demo1234";
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError("Informe a senha administrativa.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await authApi.login(password);
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao autenticar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#FAF7F2] p-6">
      <div className="w-full max-w-md bg-white rounded-3xl border border-stone-200 shadow-lg p-8 space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-500 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao início
        </Link>

        <div className="space-y-2">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mister-m-logo.png"
              alt="Mister M Gourmet"
              className="w-13 h-13 rounded-full shadow-sm object-cover"
            />
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
                Mister M Gourmet
              </p>
              <h1 className="text-2xl font-extrabold text-stone-900">
                Acesso Administrativo
              </h1>
            </div>
          </div>
          <p className="text-sm text-stone-600">
            Digite a senha do estabelecimento para abrir o painel de pedidos, cardápio e financeiro.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-stone-800 mb-1.5">
              Senha administrativa
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                placeholder="Digite a senha..."
                className="w-full h-13 rounded-2xl border border-stone-300 pl-11 pr-4 text-base focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-14 rounded-2xl bg-stone-900 hover:bg-stone-950 disabled:opacity-60 text-white font-bold text-base transition"
          >
            {loading ? "Entrando..." : "Entrar no Painel"}
          </button>
        </form>

        {isDemoMode && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2 text-xs text-amber-950">
            <p className="font-bold">Ambiente de Demonstração (Portfólio)</p>
            <p>
              Senha de teste: <code className="font-mono font-bold">{demoPassword}</code>
            </p>
            <button
              type="button"
              onClick={() => setPassword(demoPassword)}
              className="px-3 py-1.5 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-950 font-bold transition"
            >
              Preencher senha da demo
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
