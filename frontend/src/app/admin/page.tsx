"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  History,
  LogOut,
  RefreshCw,
  Search,
  Settings2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import {
  adminApi,
  ApiError,
  authApi,
  clearAdminToken,
  publicApi,
} from "@/services/api";
import {
  createOrdersHubConnection,
  RealtimeConnectionState,
} from "@/services/realtime";
import {
  Expense,
  FinancialSummary,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/orderflow";
import { getLocalDateInput } from "@/lib/format";
import { playNewOrderChime, unlockAudio } from "@/lib/sound";
import { cacheThemeId, getCachedThemeId, getStoreTheme } from "@/lib/themes";
import { OrderCard } from "@/components/OrderCard";
import { CancelOrderModal } from "@/components/CancelOrderModal";
import { MenuConfigPanel } from "@/components/MenuConfigPanel";
import { FinancialPanel } from "@/components/FinancialPanel";
import { AnimatedNumber } from "@/components/AnimatedNumber";

type AdminTab = "pedidos" | "historico" | "financeiro" | "cardapio";

export default function AdminDashboardPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("pedidos");
  const [storeName, setStoreName] = useState("Mister M Gourmet");
  const [themeId, setThemeId] = useState<string>("creme-gourmet");
  const theme = getStoreTheme(themeId);

  // Realtime & audio
  const [rtState, setRtState] = useState<RealtimeConnectionState>("disconnected");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundEnabledRef = useRef(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Live Orders tab
  const [todayOrders, setTodayOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [showFinalizedInQueue, setShowFinalizedInQueue] = useState(false);
  const [queueSearch, setQueueSearch] = useState("");
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Modals
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [canceling, setCanceling] = useState(false);

  // History tab
  const [histFrom, setHistFrom] = useState("");
  const [histTo, setHistTo] = useState("");
  const [histStatus, setHistStatus] = useState<OrderStatus | "">("");
  const [histPayment, setHistPayment] = useState<PaymentStatus | "">("");
  const [histPaymentMethod, setHistPaymentMethod] = useState<PaymentMethod | "">("");
  const [histSearch, setHistSearch] = useState("");
  const [historyOrders, setHistoryOrders] = useState<Order[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Financial tab
  const [finFrom, setFinFrom] = useState("");
  const [finTo, setFinTo] = useState("");
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [pendingPaymentOrders, setPendingPaymentOrders] = useState<Order[]>([]);
  const [loadingFinancial, setLoadingFinancial] = useState(false);

  const handleUnauthorized = useCallback(() => {
    clearAdminToken();
    router.replace("/admin/login");
  }, [router]);

  const loadTodayOrders = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingOrders(true);
      try {
        const today = getLocalDateInput(0);
        const data = await adminApi.getOrders({ fromDate: today, toDate: today });
        setTodayOrders(data);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          handleUnauthorized();
        }
      } finally {
        if (!silent) setLoadingOrders(false);
      }
    },
    [handleUnauthorized]
  );

  const loadFinancial = useCallback(async () => {
    setLoadingFinancial(true);
    try {
      const [sum, pending, expList] = await Promise.all([
        adminApi.getFinancialSummary(finFrom || undefined, finTo || undefined),
        adminApi.getOrders({
          fromDate: finFrom || undefined,
          toDate: finTo || undefined,
          paymentStatus: "Pendente",
        }),
        adminApi.getExpenses(finFrom || undefined, finTo || undefined),
      ]);
      setSummary(sum);
      setPendingPaymentOrders(pending.filter((o) => o.status !== "Cancelado"));
      setExpenses(expList);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleUnauthorized();
      }
    } finally {
      setLoadingFinancial(false);
    }
  }, [finFrom, finTo, handleUnauthorized]);

  // Verify admin session
  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then(() => {
        if (active) {
          const today = getLocalDateInput(0);
          setHistFrom((prev) => prev || today);
          setHistTo((prev) => prev || today);
          setFinFrom((prev) => prev || today);
          setFinTo((prev) => prev || today);
          setAuthChecked(true);
          const cached = getCachedThemeId();
          if (cached) setThemeId(cached);
          publicApi
            .getStoreSettings()
            .then((s) => {
              if (!active) return;
              if (s.storeName && s.storeName !== "OrderFlow") {
                setStoreName(s.storeName);
              }
              if (s.themePreset) {
                setThemeId(s.themePreset);
                cacheThemeId(s.themePreset);
              }
            })
            .catch(() => null);
        }
      })
      .catch(() => {
        if (active) {
          handleUnauthorized();
        }
      });
    return () => {
      active = false;
    };
  }, [handleUnauthorized]);

  // Load today orders & connect SignalR once authenticated
  useEffect(() => {
    if (!authChecked) return;
    let active = true;

    const today = getLocalDateInput(0);
    adminApi
      .getOrders({ fromDate: today, toDate: today })
      .then((data) => {
        if (active) setTodayOrders(data);
      })
      .catch((err) => {
        if (active && err instanceof ApiError && err.status === 401) {
          handleUnauthorized();
        }
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });

    const connection = createOrdersHubConnection({
      onOrderCreated: (newOrder) => {
        setTodayOrders((prev) => {
          if (prev.some((o) => o.id === newOrder.id)) return prev;
          return [newOrder, ...prev];
        });
        setToastMessage(
          `Novo pedido #${newOrder.orderNumber} — ${newOrder.tableName} (${newOrder.customerName})`
        );
        if (soundEnabledRef.current) {
          playNewOrderChime();
        }
      },
      onOrderUpdated: (updated) => {
        setTodayOrders((prev) =>
          prev.map((o) => (o.id === updated.id ? updated : o))
        );
        setHistoryOrders((prev) =>
          prev.map((o) => (o.id === updated.id ? updated : o))
        );
      },
      onStateChange: setRtState,
      onReconnected: () => {
        void loadTodayOrders(true);
      },
    });

    connection
      .start()
      .then(() => setRtState("connected"))
      .catch(() => setRtState("disconnected"));

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadTodayOrders(true);
      }
    };
    const handleFirstInteraction = () => unlockAudio();

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pointerdown", handleFirstInteraction, { once: true });
    window.addEventListener("keydown", handleFirstInteraction, { once: true });

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
      connection.stop();
    };
  }, [authChecked, handleUnauthorized, loadTodayOrders]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 6000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!authChecked) return;
    let active = true;
    if (activeTab === "historico") {
      adminApi
        .getOrders({
          fromDate: histFrom || undefined,
          toDate: histTo || undefined,
          status: histStatus,
          paymentStatus: histPayment,
          paymentMethod: histPaymentMethod,
          search: histSearch,
        })
        .then((data) => {
          if (active) setHistoryOrders(data);
        })
        .catch((err) => {
          if (active && err instanceof ApiError && err.status === 401) {
            handleUnauthorized();
          }
        })
        .finally(() => {
          if (active) setLoadingHistory(false);
        });
    } else if (activeTab === "financeiro") {
      Promise.all([
        adminApi.getFinancialSummary(finFrom || undefined, finTo || undefined),
        adminApi.getOrders({
          fromDate: finFrom || undefined,
          toDate: finTo || undefined,
          paymentStatus: "Pendente",
        }),
        adminApi.getExpenses(finFrom || undefined, finTo || undefined),
      ])
        .then(([sum, pending, expList]) => {
          if (!active) return;
          setSummary(sum);
          setPendingPaymentOrders(pending.filter((o) => o.status !== "Cancelado"));
          setExpenses(expList);
        })
        .catch((err) => {
          if (active && err instanceof ApiError && err.status === 401) {
            handleUnauthorized();
          }
        })
        .finally(() => {
          if (active) setLoadingFinancial(false);
        });
    }
    return () => {
      active = false;
    };
  }, [
    authChecked,
    activeTab,
    histFrom,
    histTo,
    histStatus,
    histPayment,
    histPaymentMethod,
    histSearch,
    finFrom,
    finTo,
    handleUnauthorized,
  ]);

  const applyOrderUpdate = (updated: Order) => {
    setTodayOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    setHistoryOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    if (activeTab === "financeiro") {
      loadFinancial();
    }
  };

  const handleChangeStatus = async (orderId: string, status: OrderStatus) => {
    setBusyOrderId(orderId);
    try {
      const updated = await adminApi.updateOrderStatus(orderId, status);
      applyOrderUpdate(updated);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) handleUnauthorized();
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmPayment = async (order: Order) => {
    setBusyOrderId(order.id);
    try {
      const updated = await adminApi.updatePaymentStatus(
        order.id,
        "Pago",
        order.paymentMethod ?? undefined
      );
      applyOrderUpdate(updated);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) handleUnauthorized();
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleRevertPayment = async (orderId: string) => {
    setBusyOrderId(orderId);
    try {
      const updated = await adminApi.updatePaymentStatus(orderId, "Pendente");
      applyOrderUpdate(updated);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) handleUnauthorized();
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmCancel = async (reason: string) => {
    if (!cancelTarget) return;
    setCanceling(true);
    try {
      const updated = await adminApi.cancelOrder(cancelTarget.id, reason);
      applyOrderUpdate(updated);
      setCancelTarget(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) handleUnauthorized();
    } finally {
      setCanceling(false);
    }
  };

  const queueOrders = useMemo(() => {
    return todayOrders.filter((order) => {
      if (
        !showFinalizedInQueue &&
        (order.status === "Finalizado" || order.status === "Cancelado")
      ) {
        return false;
      }
      if (queueSearch.trim()) {
        const term = queueSearch.trim().toLowerCase();
        return (
          order.customerName.toLowerCase().includes(term) ||
          order.tableName.toLowerCase().includes(term) ||
          String(order.orderNumber).includes(term.replace("#", ""))
        );
      }
      return true;
    });
  }, [todayOrders, showFinalizedInQueue, queueSearch]);

  const activeQueueCount = useMemo(
    () =>
      todayOrders.filter(
        (o) =>
          o.status === "Recebido" ||
          o.status === "EmPreparo" ||
          o.status === "Pronto"
      ).length,
    [todayOrders]
  );

  const liveQueueStats = useMemo(() => {
    let pendingPrep = 0;
    let readyOrDone = 0;
    let paidToday = 0;
    for (const o of todayOrders) {
      if (o.status === "Recebido" || o.status === "EmPreparo") pendingPrep++;
      if (o.status === "Pronto" || o.status === "Finalizado") readyOrDone++;
      if (o.status !== "Cancelado" && o.paymentStatus === "Pago") {
        paidToday += o.totalAmount;
      }
    }
    return { pendingPrep, readyOrDone, paidToday };
  }, [todayOrders]);

  if (!authChecked) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#FAF7F2]">
        <p className="font-semibold text-stone-500">
          Verificando sessão administrativa...
        </p>
      </main>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col transition-colors duration-200"
      style={{ backgroundColor: theme.adminBg }}
    >
      <header
        className="sticky top-0 z-30 px-4 sm:px-6 py-3.5 shadow-md transition-colors duration-200"
        style={{ backgroundColor: theme.adminHeaderBg, color: theme.adminHeaderText }}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center shrink-0"
              title="Página Inicial"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/mister-m-logo.png"
                alt={storeName}
                className="w-11 h-11 object-cover"
              />
            </Link>
            <div>
              <h1 className="font-extrabold text-base sm:text-lg leading-tight">
                {storeName} Admin
              </h1>
              <div className="flex items-center gap-2 text-xs text-stone-300">
                <span className="inline-flex items-center gap-1.5">
                  {rtState === "connected" ? (
                    <>
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                      </span>
                      <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300 font-medium">
                        Tempo real ativo
                      </span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-amber-300">
                        {rtState === "reconnecting" ? "Reconectando..." : "Offline"}
                      </span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) {
                  unlockAudio();
                  playNewOrderChime();
                }
              }}
              className={`h-10 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                soundEnabled
                  ? "bg-white/10 border-white/20 text-white"
                  : "bg-transparent border-white/10 text-stone-400"
              }`}
              title="Alerta sonoro para novos pedidos (clique para ativar/testar)"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {soundEnabled ? "Som ativo" : "Som mudo"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleUnauthorized}
              className="h-10 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <LogOut className="w-4 h-4" />
              Sair
            </button>
          </div>
        </div>

        <nav className="max-w-7xl mx-auto mt-3 flex gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setActiveTab("pedidos")}
            style={
              activeTab === "pedidos"
                ? { backgroundColor: theme.adminTabActiveBg, color: theme.adminTabActiveText }
                : undefined
            }
            className={`h-11 px-4 rounded-xl text-sm font-bold flex items-center gap-2 shrink-0 transition ${
              activeTab === "pedidos"
                ? ""
                : "bg-white/10 text-stone-200 hover:bg-white/15"
            }`}
          >
            <Bell className="w-4 h-4" />
            Pedidos
            {activeQueueCount > 0 && (
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-extrabold ${
                  activeTab === "pedidos"
                    ? "bg-stone-950 text-white"
                    : "bg-amber-400 text-stone-950"
                }`}
              >
                {activeQueueCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("historico")}
            style={
              activeTab === "historico"
                ? { backgroundColor: theme.adminTabActiveBg, color: theme.adminTabActiveText }
                : undefined
            }
            className={`h-11 px-4 rounded-xl text-sm font-bold flex items-center gap-2 shrink-0 transition ${
              activeTab === "historico"
                ? ""
                : "bg-white/10 text-stone-200 hover:bg-white/15"
            }`}
          >
            <History className="w-4 h-4" />
            Histórico
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("financeiro")}
            style={
              activeTab === "financeiro"
                ? { backgroundColor: theme.adminTabActiveBg, color: theme.adminTabActiveText }
                : undefined
            }
            className={`h-11 px-4 rounded-xl text-sm font-bold flex items-center gap-2 shrink-0 transition ${
              activeTab === "financeiro"
                ? ""
                : "bg-white/10 text-stone-200 hover:bg-white/15"
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Financeiro
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("cardapio")}
            style={
              activeTab === "cardapio"
                ? { backgroundColor: theme.adminTabActiveBg, color: theme.adminTabActiveText }
                : undefined
            }
            className={`h-11 px-4 rounded-xl text-sm font-bold flex items-center gap-2 shrink-0 transition ${
              activeTab === "cardapio"
                ? ""
                : "bg-white/10 text-stone-200 hover:bg-white/15"
            }`}
          >
            <Settings2 className="w-4 h-4" />
            Cardápio &amp; Mesas
          </button>
        </nav>
      </header>

      {toastMessage && (
        <div className="animate-sheet-up fixed bottom-5 right-5 z-50 bg-stone-900 text-white border border-amber-400/90 rounded-2xl pl-4 pr-3 py-3 shadow-2xl flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-amber-400/15 text-amber-400 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4 animate-pulse" />
          </div>
          <span className="text-sm font-bold">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Fechar aviso"
            className="p-1 rounded-lg hover:bg-white/10 text-stone-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        {activeTab === "pedidos" && (
          <div className="space-y-5">
            {/* Live KPI strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="animate-fade-up bg-white rounded-2xl border border-amber-200 px-4 py-3.5 shadow-xs flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Na Fila (A Fazer)
                  </p>
                  <p className="text-2xl font-extrabold text-stone-900 mt-0.5">
                    <AnimatedNumber value={liveQueueStats.pendingPrep} />
                  </p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
              </div>

              <div
                className="animate-fade-up bg-white rounded-2xl border border-stone-200 px-4 py-3.5 shadow-xs flex items-center justify-between gap-3"
                style={{ animationDelay: "60ms" }}
              >
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    Feitos Hoje
                  </p>
                  <p className="text-2xl font-extrabold text-stone-900 mt-0.5">
                    <AnimatedNumber value={liveQueueStats.readyOrDone} />
                  </p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              <div
                className="animate-fade-up bg-white rounded-2xl border border-emerald-200 px-4 py-3.5 shadow-xs flex items-center justify-between gap-3"
                style={{ animationDelay: "120ms" }}
              >
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Recebido Hoje (Pago)
                  </p>
                  <p className="text-2xl font-extrabold text-emerald-900 mt-0.5">
                    <AnimatedNumber value={liveQueueStats.paidToday} currency />
                  </p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  placeholder="Filtrar por cliente, mesa ou #..."
                  className="w-full h-11 rounded-2xl border border-stone-300 bg-white pl-10 pr-4 text-sm"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <label className="inline-flex items-center gap-2 bg-white border border-stone-200 px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showFinalizedInQueue}
                    onChange={(e) => setShowFinalizedInQueue(e.target.checked)}
                    className="w-4 h-4 accent-stone-900"
                  />
                  Mostrar concluídos/cancelados de hoje
                </label>
                <button
                  type="button"
                  onClick={() => loadTodayOrders()}
                  className="h-11 px-4 rounded-2xl bg-white border border-stone-200 hover:bg-stone-50 text-xs font-bold flex items-center gap-1.5"
                >
                  <RefreshCw className="w-4 h-4" />
                  Atualizar
                </button>
              </div>
            </div>

            {loadingOrders ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4"
                  >
                    <div className="flex justify-between">
                      <div className="space-y-2">
                        <div className="h-5 w-44 rounded-lg skeleton-shimmer" />
                        <div className="h-3.5 w-32 rounded-lg skeleton-shimmer" />
                      </div>
                      <div className="h-6 w-20 rounded-lg skeleton-shimmer" />
                    </div>
                    <div className="h-16 w-full rounded-2xl skeleton-shimmer" />
                  </div>
                ))}
              </div>
            ) : queueOrders.length === 0 ? (
              <div className="animate-fade-up bg-white rounded-3xl border border-stone-200 p-12 text-center space-y-2">
                <Clock className="w-10 h-10 text-stone-300 mx-auto" />
                <p className="font-bold text-stone-700">
                  Nenhum pedido na fila no momento
                </p>
                <p className="text-sm text-stone-500">
                  Novos pedidos feitos pelo celular do cliente aparecerão aqui automaticamente em tempo real.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {queueOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    busy={busyOrderId === order.id}
                    nowMs={nowMs}
                    onChangeStatus={handleChangeStatus}
                    onConfirmPayment={handleConfirmPayment}
                    onRevertPayment={handleRevertPayment}
                    onRequestCancel={setCancelTarget}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "historico" && (
          <div className="space-y-5">
            <div className="bg-white rounded-3xl border border-stone-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const d = getLocalDateInput(0);
                      setHistFrom(d);
                      setHistTo(d);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold"
                  >
                    Hoje
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = getLocalDateInput(-1);
                      setHistFrom(d);
                      setHistTo(d);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold"
                  >
                    Ontem
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHistFrom(getLocalDateInput(-6));
                      setHistTo(getLocalDateInput(0));
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold"
                  >
                    Últimos 7 dias
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHistFrom("");
                      setHistTo("");
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold"
                  >
                    Todo o período
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    adminApi.downloadOrdersCsv({
                      fromDate: histFrom || undefined,
                      toDate: histTo || undefined,
                      status: histStatus,
                      paymentStatus: histPayment,
                      paymentMethod: histPaymentMethod,
                      search: histSearch,
                    })
                  }
                  className="px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-950 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar CSV
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    De
                  </label>
                  <input
                    type="date"
                    value={histFrom}
                    onChange={(e) => setHistFrom(e.target.value)}
                    className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Até
                  </label>
                  <input
                    type="date"
                    value={histTo}
                    onChange={(e) => setHistTo(e.target.value)}
                    className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Status do pedido
                  </label>
                  <select
                    value={histStatus}
                    onChange={(e) => setHistStatus(e.target.value as OrderStatus | "")}
                    className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm bg-white"
                  >
                    <option value="">Todos</option>
                    <option value="Recebido">Recebido</option>
                    <option value="Pronto">Pedido feito (Pronto)</option>
                    <option value="Finalizado">Concluído</option>
                    <option value="Cancelado">Cancelado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Pagamento
                  </label>
                  <select
                    value={histPayment}
                    onChange={(e) =>
                      setHistPayment(e.target.value as PaymentStatus | "")
                    }
                    className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm bg-white"
                  >
                    <option value="">Todos</option>
                    <option value="Pendente">Pendente</option>
                    <option value="Pago">Pago</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Forma
                  </label>
                  <select
                    value={histPaymentMethod}
                    onChange={(e) =>
                      setHistPaymentMethod(e.target.value as PaymentMethod | "")
                    }
                    className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm bg-white"
                  >
                    <option value="">Todas</option>
                    <option value="Pix">Pix</option>
                    <option value="Dinheiro">Dinheiro</option>
                    <option value="Debito">Cartão Débito</option>
                    <option value="Credito">Cartão Crédito</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Busca
                  </label>
                  <input
                    type="search"
                    value={histSearch}
                    onChange={(e) => setHistSearch(e.target.value)}
                    placeholder="Cliente, mesa, #..."
                    className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm"
                  />
                </div>
              </div>
            </div>

            {loadingHistory ? (
              <div className="text-center py-12 text-stone-500">
                Consultando histórico...
              </div>
            ) : historyOrders.length === 0 ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-stone-500">
                Nenhum pedido encontrado para os filtros selecionados.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {historyOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    busy={busyOrderId === order.id}
                    onChangeStatus={handleChangeStatus}
                    onConfirmPayment={handleConfirmPayment}
                    onRevertPayment={handleRevertPayment}
                    onRequestCancel={setCancelTarget}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "financeiro" && (
          <FinancialPanel
            finFrom={finFrom}
            finTo={finTo}
            onChangeFrom={setFinFrom}
            onChangeTo={setFinTo}
            summary={summary}
            expenses={expenses}
            pendingPaymentOrders={pendingPaymentOrders}
            loading={loadingFinancial}
            busyOrderId={busyOrderId}
            onRequestPayment={handleConfirmPayment}
            onReload={loadFinancial}
          />
        )}

        {activeTab === "cardapio" && (
          <MenuConfigPanel
            onStoreNameChanged={setStoreName}
            onThemeChanged={(next) => {
              setThemeId(next);
              cacheThemeId(next);
            }}
          />
        )}
      </main>

      {cancelTarget && (
        <CancelOrderModal
          order={cancelTarget}
          submitting={canceling}
          onClose={() => setCancelTarget(null)}
          onConfirmCancel={handleConfirmCancel}
        />
      )}
    </div>
  );
}
