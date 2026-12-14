"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChefHat, Lock, ShoppingBag, Sparkles, Utensils } from "lucide-react";
import { publicApi } from "@/services/api";

export default function HomePage() {
  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const [storeName, setStoreName] = useState("OrderFlow");
  const [subtitle, setSubtitle] = useState("Sistema Digital de Pedidos");
  const [tableCount, setTableCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      publicApi.getStoreSettings().catch(() => null),
      publicApi.getTables().catch(() => null),
    ]).then(([settings, tables]) => {
      if (!active) return;
      if (settings?.storeName) setStoreName(settings.storeName);
      if (settings?.subtitle) setSubtitle(settings.subtitle);
      if (tables) setTableCount(tables.length);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen flex flex-col justify-between bg-gradient-to-br from-[#FAF7F2] via-[#F7F1FA] to-[#FDF5EB] p-6 sm:p-10">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-purple-700 text-white flex items-center justify-center shadow-md">
            <Utensils className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-stone-900">
              {storeName}
            </h1>
            <p className="text-xs font-medium text-stone-500">{subtitle}</p>
          </div>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-stone-200 text-xs font-semibold text-stone-600 shadow-2xs">
          <Sparkles className="w-3.5 h-3.5 text-purple-600" />
          {tableCount !== null
            ? `${tableCount} Mesas • Interna & Externa`
            : "Mesas • Interna & Externa"}
        </span>
      </header>

      <section className="max-w-4xl w-full mx-auto my-10 space-y-8">
        {isDemoMode && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 px-5 py-3.5 text-center text-xs sm:text-sm font-semibold text-amber-950">
            Modo Demonstração (Portfólio) — teste livremente o pedido como cliente e depois acompanhe no painel administrativo.
          </div>
        )}
        <div className="text-center space-y-3">
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-stone-900">
            Bem-vindo ao {storeName}
          </h2>
          <p className="text-base sm:text-lg text-stone-600 max-w-2xl mx-auto">
            Escolha como deseja acessar o sistema neste dispositivo. O cliente faz o pedido direto da mesa e o administrador acompanha tudo em tempo real.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            href="/cliente"
            className="group relative rounded-3xl bg-white border-2 border-purple-200 hover:border-purple-600 p-8 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between min-h-[260px]"
          >
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-purple-100 text-purple-700 group-hover:bg-purple-700 group-hover:text-white flex items-center justify-center transition-colors">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-purple-700">
                  Tablet 1 • Autoatendimento
                </span>
                <h3 className="text-2xl font-extrabold text-stone-900 mt-1">
                  Sou Cliente
                </h3>
                <p className="text-sm text-stone-600 mt-2">
                  Selecione sua mesa, informe seu nome, personalize seus produtos e envie seu pedido sem precisar fazer login.
                </p>
              </div>
            </div>
            <div className="pt-6 flex items-center justify-between text-purple-700 font-bold text-sm">
              <span>Acessar cardápio</span>
              <span className="text-lg group-hover:translate-x-1 transition-transform">→</span>
            </div>
          </Link>

          <Link
            href="/admin"
            className="group relative rounded-3xl bg-stone-900 hover:bg-stone-950 text-white p-8 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between min-h-[260px]"
          >
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-white/10 text-amber-300 group-hover:bg-amber-400 group-hover:text-stone-950 flex items-center justify-center transition-colors">
                <ChefHat className="w-7 h-7" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Lock className="w-3.5 h-3.5" />
                  Tablet 2 • Protegido por senha
                </span>
                <h3 className="text-2xl font-extrabold mt-1">
                  Administrador
                </h3>
                <p className="text-sm text-stone-300 mt-2">
                  Receba pedidos em tempo real, marque pedidos feitos, confirme pagamentos no caixa, configure o cardápio e consulte o financeiro.
                </p>
              </div>
            </div>
            <div className="pt-6 flex items-center justify-between text-amber-300 font-bold text-sm">
              <span>Entrar no painel</span>
              <span className="text-lg group-hover:translate-x-1 transition-transform">→</span>
            </div>
          </Link>
        </div>
      </section>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-stone-500">
        Pagamento realizado presencialmente no caixa após a entrega na mesa.
      </footer>
    </main>
  );
}
