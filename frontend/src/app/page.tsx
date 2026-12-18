"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChefHat, Lock, MapPin, ShoppingBag } from "lucide-react";
import { publicApi } from "@/services/api";
import { cacheThemeId, getStoreTheme } from "@/lib/themes";

export default function HomePage() {
  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const [storeName, setStoreName] = useState("Mister M Gourmet");
  const [subtitle, setSubtitle] = useState(
    "Morango do Amor • Açaí & Burguer Artesanal"
  );
  const [tableCount, setTableCount] = useState<number | null>(null);
  const [themeId, setThemeId] = useState<string>("creme-gourmet");
  const theme = getStoreTheme(themeId);

  useEffect(() => {
    let active = true;
    Promise.all([
      publicApi.getStoreSettings().catch(() => null),
      publicApi.getTables().catch(() => null),
    ]).then(([settings, tables]) => {
      if (!active) return;
      if (settings?.storeName && settings.storeName !== "OrderFlow") {
        setStoreName(settings.storeName);
      }
      if (settings?.subtitle && settings.subtitle !== "Sistema Digital de Pedidos") {
        setSubtitle(settings.subtitle);
      }
      if (settings?.themePreset) {
        setThemeId(settings.themePreset);
        cacheThemeId(settings.themePreset);
      }
      if (tables) setTableCount(tables.length);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main
      className="min-h-screen flex flex-col justify-between p-6 sm:p-10 transition-colors duration-200"
      style={{ backgroundColor: theme.pageBg, color: theme.pageText }}
    >
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/mister-m-logo.png"
            alt={storeName}
            className="w-13 h-13 rounded-full shadow-md object-cover"
          />
          <div>
            <h1 className="text-xl font-extrabold tracking-tight" style={{ color: theme.pageText }}>
              {storeName}
            </h1>
            <p className="text-xs font-medium" style={{ color: theme.pageMuted }}>
              {subtitle}
            </p>
          </div>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#141110] text-amber-300 text-xs font-bold shadow-xs">
          <MapPin className="w-3.5 h-3.5 text-amber-400" />
          {tableCount !== null
            ? `Maricá, RJ • ${tableCount} Mesas`
            : "Maricá, RJ • Mesas Interna & Externa"}
        </span>
      </header>

      <section className="max-w-4xl w-full mx-auto my-10 space-y-8">
        {isDemoMode && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 px-5 py-3.5 text-center text-xs sm:text-sm font-semibold text-amber-950">
            Modo Demonstração — teste livremente o pedido como cliente e depois acompanhe no painel administrativo.
          </div>
        )}

        <div className="animate-fade-up text-center space-y-3">
          <span className="inline-block px-3.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-xs font-extrabold uppercase tracking-wider">
            Autoatendimento na Mesa
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight" style={{ color: theme.pageText }}>
            Bem-vindo à <span style={{ color: theme.id === "preto-dourado" ? "#FACC15" : "#B45309" }}>{storeName}</span>
          </h2>
          <p className="text-base sm:text-lg max-w-2xl mx-auto" style={{ color: theme.pageMuted }}>
            Escolha como deseja acessar o sistema neste dispositivo. O cliente faz o pedido direto da mesa e o balcão recebe tudo na hora.
          </p>
        </div>

        <div className="animate-fade-up grid grid-cols-1 md:grid-cols-2 gap-6" style={{ animationDelay: "80ms" }}>
          <Link
            href="/cliente"
            className="group relative rounded-3xl bg-white border-2 border-amber-300 hover:border-red-600 p-8 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between min-h-[260px]"
          >
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 group-hover:bg-red-600 group-hover:text-white flex items-center justify-center transition-colors">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-red-700">
                  Cliente • Cardápio Digital
                </span>
                <h3 className="text-2xl font-extrabold text-stone-900 mt-1">
                  Sou Cliente
                </h3>
                <p className="text-sm text-stone-600 mt-2">
                  Selecione sua mesa, informe seu nome, personalize seu açaí, morango do amor ou burguer e envie direto para a cozinha.
                </p>
              </div>
            </div>
            <div className="pt-6 flex items-center justify-between text-red-700 font-bold text-sm">
              <span>Acessar cardápio</span>
              <span className="text-lg group-hover:translate-x-1 transition-transform">→</span>
            </div>
          </Link>

          <Link
            href="/admin"
            className="group relative rounded-3xl bg-[#141110] hover:bg-black text-white border-2 border-amber-400/40 hover:border-amber-400 p-8 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between min-h-[260px]"
          >
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-white/10 text-amber-300 group-hover:bg-amber-400 group-hover:text-[#141110] flex items-center justify-center transition-colors">
                <ChefHat className="w-7 h-7" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <Lock className="w-3.5 h-3.5" />
                  Painel da Loja • Protegido por senha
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
        Mister M Gourmet • Pagamento realizado presencialmente no caixa após o pedido.
      </footer>
    </main>
  );
}
