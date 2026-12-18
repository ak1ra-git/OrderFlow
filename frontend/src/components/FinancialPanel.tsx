"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Clock,
  DollarSign,
  PieChart,
  Plus,
  Receipt,
  ShoppingBag,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  adminApi,
  ApiError,
  UpsertExpensePayload,
} from "@/services/api";
import { Expense, FinancialSummary, Order, PaymentMethod } from "@/types/orderflow";
import {
  formatBRL,
  formatDateTime,
  getLocalDateInput,
} from "@/lib/format";
import {
  AreaBadge,
  OrderStatusBadge,
  PAYMENT_METHOD_LABELS,
} from "@/components/StatusBadge";
import { AnimatedNumber } from "@/components/AnimatedNumber";

interface FinancialPanelProps {
  finFrom: string;
  finTo: string;
  onChangeFrom: (val: string) => void;
  onChangeTo: (val: string) => void;
  summary: FinancialSummary | null;
  expenses: Expense[];
  pendingPaymentOrders: Order[];
  loading: boolean;
  busyOrderId: string | null;
  onRequestPayment: (order: Order) => void;
  onReload: () => Promise<void>;
}

function DeltaPill({ value }: { value?: number | null }) {
  if (value === null || value === undefined) {
    return (
      <span className="text-[11px] font-medium text-stone-400">
        Sem base anterior
      </span>
    );
  }
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-bold px-2 py-0.5 rounded-full ${
        positive
          ? "bg-emerald-50 text-emerald-700"
          : "bg-rose-50 text-rose-700"
      }`}
    >
      {positive ? (
        <ArrowUpRight className="w-3.5 h-3.5" />
      ) : (
        <ArrowDownRight className="w-3.5 h-3.5" />
      )}
      {positive ? "+" : ""}
      {value.toFixed(1).replace(".", ",")}% vs. anterior
    </span>
  );
}

const PAYMENT_COLORS: Record<PaymentMethod, { stroke: string; dot: string; bg: string }> = {
  Pix: { stroke: "#10b981", dot: "bg-emerald-500", bg: "bg-emerald-50 border-emerald-200" },
  Dinheiro: { stroke: "#f59e0b", dot: "bg-amber-500", bg: "bg-amber-50 border-amber-200" },
  Debito: { stroke: "#0ea5e9", dot: "bg-sky-500", bg: "bg-sky-50 border-sky-200" },
  Credito: { stroke: "#8b5cf6", dot: "bg-violet-500", bg: "bg-violet-50 border-violet-200" },
};

function MiniSparkline({
  values,
  strokeColor,
}: {
  values: number[];
  strokeColor: string;
}) {
  const safeValues = values.length >= 2 ? values : [0, ...values, 0];
  const max = Math.max(...safeValues, 1);
  const min = Math.min(...safeValues, 0);
  const range = Math.max(max - min, 1);
  const width = 92;
  const height = 30;
  const points = safeValues
    .map((val, idx) => {
      const x = (idx / Math.max(safeValues.length - 1, 1)) * width;
      const y = height - 4 - ((val - min) / range) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-24 h-8 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function FinancialPanel({
  finFrom,
  finTo,
  onChangeFrom,
  onChangeTo,
  summary,
  expenses,
  pendingPaymentOrders,
  loading,
  busyOrderId,
  onRequestPayment,
  onReload,
}: FinancialPanelProps) {
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [hoveredMethod, setHoveredMethod] = useState<PaymentMethod | null>(null);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const today = getLocalDateInput(0);
  const sevenDaysAgo = getLocalDateInput(-6);
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;

  const isToday = finFrom === today && finTo === today;
  const is7Days = finFrom === sevenDaysAgo && finTo === today;
  const isThisMonth = finFrom === monthStart && finTo === today;

  const hourlyRevenueSeries = useMemo(
    () => (summary?.hourlyMovement ?? []).map((h) => h.revenue),
    [summary]
  );
  const hourlyCountSeries = useMemo(
    () => (summary?.hourlyMovement ?? []).map((h) => h.orderCount),
    [summary]
  );

  const paymentTotal = useMemo(
    () =>
      (summary?.paymentBreakdown ?? []).reduce((acc, item) => acc + item.totalAmount, 0),
    [summary]
  );

  const marginPercent = useMemo(() => {
    if (!summary || summary.paidRevenue <= 0) return 0;
    return (summary.estimatedNetProfit / summary.paidRevenue) * 100;
  }, [summary]);

  const handleDeleteExpense = async (expense: Expense) => {
    if (!window.confirm(`Excluir despesa "${expense.description}"?`)) return;
    await adminApi.deleteExpense(expense.id);
    await onReload();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-stone-200/90 shadow-xs p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeFrom(today);
              onChangeTo(today);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              isToday
                ? "bg-stone-900 text-amber-300 shadow-xs"
                : "bg-stone-100 hover:bg-stone-200 text-stone-700"
            }`}
          >
            Hoje
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeFrom(sevenDaysAgo);
              onChangeTo(today);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              is7Days
                ? "bg-stone-900 text-amber-300 shadow-xs"
                : "bg-stone-100 hover:bg-stone-200 text-stone-700"
            }`}
          >
            Últimos 7 dias
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeFrom(monthStart);
              onChangeTo(today);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              isThisMonth
                ? "bg-stone-900 text-amber-300 shadow-xs"
                : "bg-stone-100 hover:bg-stone-200 text-stone-700"
            }`}
          >
            Este mês
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              De
            </label>
            <input
              type="date"
              value={finFrom}
              onChange={(e) => onChangeFrom(e.target.value)}
              className="h-10 rounded-xl border border-stone-300 px-3 text-sm bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Até
            </label>
            <input
              type="date"
              value={finTo}
              onChange={(e) => onChangeTo(e.target.value)}
              className="h-10 rounded-xl border border-stone-300 px-3 text-sm bg-white"
            />
          </div>
        </div>
      </div>

      {loading || !summary ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white rounded-3xl border border-stone-200 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="h-3.5 w-28 rounded-full skeleton-shimmer" />
                  <div className="w-9 h-9 rounded-2xl skeleton-shimmer" />
                </div>
                <div className="h-8 w-36 rounded-xl skeleton-shimmer" />
                <div className="h-4 w-24 rounded-full skeleton-shimmer" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-64 bg-white rounded-3xl border border-stone-200 p-5 skeleton-shimmer opacity-50" />
            <div className="h-64 bg-white rounded-3xl border border-stone-200 p-5 skeleton-shimmer opacity-50" />
          </div>
        </div>
      ) : (
        <>
          {/* Primary KPIs + Sparklines + Period Comparison */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              className="animate-fade-up bg-white rounded-3xl border border-emerald-200/90 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3"
              style={{ animationDelay: "0ms" }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Faturamento Efetivo
                  </p>
                  <p className="text-3xl font-extrabold text-emerald-900 mt-1 tracking-tight">
                    <AnimatedNumber value={summary.paidRevenue} currency />
                  </p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-stone-500">
                    {summary.paidOrdersCount} pedido(s) pago(s)
                  </p>
                  <DeltaPill value={summary.comparison.revenueDeltaPercent} />
                </div>
                <MiniSparkline values={hourlyRevenueSeries} strokeColor="#10b981" />
              </div>
            </div>

            <div
              className="animate-fade-up bg-white rounded-3xl border border-purple-200/90 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3"
              style={{ animationDelay: "60ms" }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                    Lucro Líquido Estimado
                  </p>
                  <p
                    className={`text-3xl font-extrabold mt-1 tracking-tight ${
                      summary.estimatedNetProfit >= 0 ? "text-purple-950" : "text-rose-700"
                    }`}
                  >
                    <AnimatedNumber value={summary.estimatedNetProfit} currency />
                  </p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-stone-500">
                  Bruto {formatBRL(summary.estimatedGrossProfit)} − Desp.{" "}
                  {formatBRL(summary.totalExpenses)}
                </p>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                    marginPercent >= 0
                      ? "bg-purple-50 text-purple-800"
                      : "bg-rose-50 text-rose-700"
                  }`}
                >
                  {marginPercent.toFixed(0)}% margem
                </span>
              </div>
            </div>

            <div
              className="animate-fade-up bg-white rounded-3xl border border-stone-200 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3"
              style={{ animationDelay: "120ms" }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    Ticket Médio (Pagos)
                  </p>
                  <p className="text-3xl font-extrabold text-stone-900 mt-1 tracking-tight">
                    <AnimatedNumber value={summary.averageTicket} currency />
                  </p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-stone-500">
                    <AnimatedNumber value={summary.totalValidOrders} /> pedidos válidos
                  </p>
                  <DeltaPill value={summary.comparison.ticketDeltaPercent} />
                </div>
                <MiniSparkline values={hourlyCountSeries} strokeColor="#1c1917" />
              </div>
            </div>

            <div
              className="animate-fade-up bg-white rounded-3xl border border-amber-200/90 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3"
              style={{ animationDelay: "180ms" }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    A Receber / Cancelados
                  </p>
                  <p className="text-3xl font-extrabold text-amber-900 mt-1 tracking-tight">
                    <AnimatedNumber value={summary.pendingRevenue} currency />
                  </p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full">
                  {summary.pendingPaymentOrdersCount} pendente(s)
                </span>
                <span className="font-semibold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full">
                  {summary.canceledOrdersCount} cancelado(s)
                </span>
              </div>
            </div>
          </div>

          {/* Profitability Composition Bar */}
          {summary.paidRevenue > 0 && (
            <div className="animate-fade-up bg-white rounded-3xl border border-stone-200 p-5 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-purple-700" />
                  <h3 className="font-bold text-stone-900 text-base sm:text-lg">
                    Composição do Faturamento Pago
                  </h3>
                </div>
                <span className="text-xs font-semibold text-stone-500">
                  Base: {formatBRL(summary.paidRevenue)}
                </span>
              </div>
              {(() => {
                const denom = Math.max(
                  summary.paidRevenue,
                  summary.estimatedProductCost + summary.totalExpenses,
                  1
                );
                const costPct = Math.min(100, (summary.estimatedProductCost / denom) * 100);
                const expPct = Math.min(100 - costPct, (summary.totalExpenses / denom) * 100);
                const profitPct = Math.max(0, 100 - costPct - expPct);
                return (
                  <div className="space-y-2.5">
                    <div className="h-3.5 w-full rounded-full bg-stone-100 overflow-hidden flex gap-0.5 p-0.5">
                      {costPct > 0 && (
                        <div
                          className="h-full rounded-l-full bg-amber-400 animate-grow-x"
                          style={{ width: `${costPct}%` }}
                          title={`Custo de produtos: ${formatBRL(summary.estimatedProductCost)}`}
                        />
                      )}
                      {expPct > 0 && (
                        <div
                          className="h-full bg-rose-500 animate-grow-x"
                          style={{ width: `${expPct}%` }}
                          title={`Despesas: ${formatBRL(summary.totalExpenses)}`}
                        />
                      )}
                      {profitPct > 0 && (
                        <div
                          className="h-full rounded-r-full bg-emerald-500 animate-grow-x"
                          style={{ width: `${profitPct}%` }}
                          title={`Lucro líquido: ${formatBRL(summary.estimatedNetProfit)}`}
                        />
                      )}
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs text-stone-600">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                        Custo dos produtos:{" "}
                        <strong className="text-stone-900">
                          {formatBRL(summary.estimatedProductCost)}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                        Despesas:{" "}
                        <strong className="text-stone-900">
                          {formatBRL(summary.totalExpenses)}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        Lucro líquido:{" "}
                        <strong className="text-emerald-800">
                          {formatBRL(summary.estimatedNetProfit)}
                        </strong>
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Interactive Payment Donut Chart + Breakdown */}
          <div className="animate-fade-up bg-white rounded-3xl border border-stone-200 p-5 space-y-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <PieChart className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900 text-lg">
                    Receita por Forma de Pagamento
                  </h3>
                  <p className="text-xs text-stone-500">
                    Toque ou passe o mouse para destacar cada canal
                  </p>
                </div>
              </div>
              <Wallet className="w-5 h-5 text-stone-300 hidden sm:block" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6 items-center">
              {/* Donut Ring */}
              <div className="relative w-48 h-48 mx-auto flex items-center justify-center">
                {(() => {
                  const radius = 68;
                  const circumference = 2 * Math.PI * radius;
                  let offsetAcc = 0;
                  const activeItem = summary.paymentBreakdown.find(
                    (b) => b.method === hoveredMethod
                  );
                  const activePct =
                    activeItem && paymentTotal > 0
                      ? Math.round((activeItem.totalAmount / paymentTotal) * 100)
                      : null;

                  return (
                    <>
                      <svg
                        viewBox="0 0 180 180"
                        className="w-full h-full -rotate-90"
                        aria-label="Gráfico de formas de pagamento"
                      >
                        <circle
                          cx="90"
                          cy="90"
                          r={radius}
                          fill="none"
                          stroke="#f5f5f4"
                          strokeWidth="22"
                        />
                        {paymentTotal > 0 &&
                          summary.paymentBreakdown.map((item) => {
                            const fraction = item.totalAmount / paymentTotal;
                            const segLength = fraction * circumference;
                            const dashOffset = -offsetAcc;
                            offsetAcc += segLength;
                            const isHovered = hoveredMethod === item.method;
                            const color = PAYMENT_COLORS[item.method]?.stroke ?? "#a8a29e";

                            if (segLength <= 0) return null;
                            return (
                              <circle
                                key={item.method}
                                cx="90"
                                cy="90"
                                r={radius}
                                fill="none"
                                stroke={color}
                                strokeWidth={isHovered ? 26 : 22}
                                strokeDasharray={`${segLength} ${circumference}`}
                                strokeDashoffset={dashOffset}
                                className="transition-all duration-300 cursor-pointer"
                                style={{
                                  opacity:
                                    hoveredMethod && !isHovered ? 0.35 : 1,
                                }}
                                onMouseEnter={() => setHoveredMethod(item.method)}
                                onMouseLeave={() => setHoveredMethod(null)}
                              />
                            );
                          })}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                          {activeItem
                            ? PAYMENT_METHOD_LABELS[activeItem.method]
                            : "Total Pago"}
                        </span>
                        <span className="text-lg font-extrabold text-stone-900 leading-tight mt-0.5">
                          {formatBRL(activeItem ? activeItem.totalAmount : paymentTotal)}
                        </span>
                        {activePct !== null && (
                          <span className="text-xs font-bold text-emerald-700 mt-0.5">
                            {activePct}% do total
                          </span>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {summary.paymentBreakdown.map((item) => {
                  const pct =
                    paymentTotal > 0
                      ? Math.round((item.totalAmount / paymentTotal) * 100)
                      : 0;
                  const palette = PAYMENT_COLORS[item.method];
                  const isHovered = hoveredMethod === item.method;
                  return (
                    <button
                      key={item.method}
                      type="button"
                      onMouseEnter={() => setHoveredMethod(item.method)}
                      onMouseLeave={() => setHoveredMethod(null)}
                      onClick={() =>
                        setHoveredMethod((prev) =>
                          prev === item.method ? null : item.method
                        )
                      }
                      className={`text-left rounded-2xl border p-4 space-y-2 transition-all ${
                        isHovered
                          ? `${palette.bg} shadow-sm scale-[1.01]`
                          : "bg-stone-50/80 border-stone-200 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-600">
                          <span className={`w-2.5 h-2.5 rounded-full ${palette.dot}`} />
                          {PAYMENT_METHOD_LABELS[item.method]}
                        </span>
                        <span className="text-xs font-extrabold text-stone-500">
                          {pct}%
                        </span>
                      </div>
                      <p className="text-xl font-extrabold text-stone-900">
                        {formatBRL(item.totalAmount)}
                      </p>
                      <div className="h-1.5 rounded-full bg-stone-200/80 overflow-hidden">
                        <div
                          className={`h-full rounded-full animate-grow-x ${palette.dot}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-xs text-stone-500">{item.count} pedido(s)</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interactive Peak Hours Vertical Chart & Pending Payments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="animate-fade-up bg-white rounded-3xl border border-stone-200 p-5 space-y-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-2xl bg-sky-50 text-sky-700 flex items-center justify-center">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-stone-900 text-lg">
                      Horários de Maior Movimento
                    </h3>
                    <p className="text-xs text-stone-500">
                      Toque em uma barra para ver pedidos e valor
                    </p>
                  </div>
                </div>
              </div>

              {summary.hourlyMovement.length === 0 ? (
                <p className="text-sm text-stone-500 py-10 text-center">
                  Sem pedidos válidos no período.
                </p>
              ) : (
                (() => {
                  const maxOrders = Math.max(
                    ...summary.hourlyMovement.map((h) => h.orderCount),
                    1
                  );
                  const peakHour = summary.hourlyMovement.find(
                    (h) => h.orderCount === maxOrders
                  );
                  const selectedHourObj =
                    summary.hourlyMovement.find((h) => h.hour === hoveredHour) ??
                    peakHour ??
                    summary.hourlyMovement[0];

                  return (
                    <div className="space-y-4">
                      <div className="rounded-2xl bg-stone-50 border border-stone-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-stone-800">
                          {String(selectedHourObj.hour).padStart(2, "0")}:00 –{" "}
                          {String(selectedHourObj.hour).padStart(2, "0")}:59
                          {selectedHourObj.orderCount === maxOrders && (
                            <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                              Horário Pico
                            </span>
                          )}
                        </span>
                        <span className="font-bold text-sky-800">
                          {selectedHourObj.orderCount} ped. •{" "}
                          {formatBRL(selectedHourObj.revenue)}
                        </span>
                      </div>

                      <div className="h-44 flex items-end gap-2 pt-4 pb-1 px-1 border-b border-stone-200 overflow-x-auto no-scrollbar">
                        {summary.hourlyMovement.map((h, idx) => {
                          const pct = Math.max(
                            10,
                            Math.round((h.orderCount / maxOrders) * 100)
                          );
                          const isPeak = h.orderCount === maxOrders;
                          const isSelected = selectedHourObj.hour === h.hour;
                          return (
                            <button
                              key={h.hour}
                              type="button"
                              onMouseEnter={() => setHoveredHour(h.hour)}
                              onClick={() => setHoveredHour(h.hour)}
                              className="flex-1 min-w-[34px] h-full flex flex-col items-center justify-end gap-1.5 group"
                            >
                              <span className="text-[10px] font-bold text-stone-500 group-hover:text-stone-900">
                                {h.orderCount}
                              </span>
                              <div className="w-full max-w-[36px] flex-1 flex items-end justify-center">
                                <div
                                  className={`w-full rounded-t-xl animate-grow-y transition-all ${
                                    isPeak
                                      ? "bg-gradient-to-t from-amber-500 to-amber-300"
                                      : isSelected
                                        ? "bg-gradient-to-t from-sky-700 to-sky-400"
                                        : "bg-gradient-to-t from-sky-600/80 to-sky-400/80 group-hover:from-sky-700 group-hover:to-sky-400"
                                  } ${isSelected ? "ring-2 ring-stone-900/20" : ""}`}
                                  style={{
                                    height: `${pct}%`,
                                    animationDelay: `${idx * 35}ms`,
                                  }}
                                />
                              </div>
                              <span className="text-[11px] font-semibold text-stone-600">
                                {String(h.hour).padStart(2, "0")}h
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>

            <div className="animate-fade-up bg-white rounded-3xl border border-stone-200 p-5 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-stone-900 text-lg">
                    Pagamentos Pendentes
                  </h3>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
                  {pendingPaymentOrders.length}
                </span>
              </div>

              {pendingPaymentOrders.length === 0 ? (
                <p className="text-sm text-stone-500 py-6 text-center">
                  Todos os pedidos válidos deste período já foram pagos!
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {pendingPaymentOrders.map((order) => (
                    <div
                      key={order.id}
                      className="p-3.5 rounded-2xl border border-stone-200 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm">
                            #{order.orderNumber}
                          </span>
                          <span className="font-bold text-sm text-stone-900">
                            {order.tableName}
                          </span>
                          <AreaBadge area={order.tableArea} />
                          <OrderStatusBadge status={order.status} />
                        </div>
                        <p className="text-xs text-stone-600">
                          {order.customerName} • {formatDateTime(order.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="font-extrabold text-stone-900">
                          {formatBRL(order.totalAmount)}
                        </span>
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => onRequestPayment(order)}
                          className="h-10 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                        >
                          {order.paymentMethod
                            ? `Confirmar (${PAYMENT_METHOD_LABELS[order.paymentMethod]})`
                            : "Confirmar Pagamento"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Top Selling Podium & Least Selling */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="animate-fade-up bg-white rounded-3xl border border-stone-200 p-5 space-y-4 shadow-xs">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-stone-900 text-lg">
                  Produtos Mais Vendidos
                </h3>
              </div>

              {summary.topProducts.length === 0 ? (
                <p className="text-sm text-stone-500 py-6 text-center">
                  Nenhuma venda registrada neste período.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {summary.topProducts.map((item, idx) => {
                    const maxQty = summary.topProducts[0].totalQuantity || 1;
                    const pct = Math.round((item.totalQuantity / maxQty) * 100);
                    const rankClass =
                      idx === 0
                        ? "bg-amber-400 text-stone-950"
                        : idx === 1
                          ? "bg-stone-300 text-stone-900"
                          : idx === 2
                            ? "bg-orange-300 text-stone-950"
                            : "bg-stone-100 text-stone-600";
                    return (
                      <div key={`${item.productId}-${idx}`} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="font-bold text-stone-900 flex items-center gap-2 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-full text-[11px] font-extrabold inline-flex items-center justify-center shrink-0 ${rankClass}`}
                            >
                              {idx + 1}º
                            </span>
                            <span className="truncate">{item.productName}</span>
                          </span>
                          <span className="text-stone-600 font-semibold text-xs sm:text-sm shrink-0">
                            {item.totalQuantity} un. • {formatBRL(item.totalRevenue)}
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full animate-grow-x ${
                              idx === 0
                                ? "bg-gradient-to-r from-purple-600 to-amber-500"
                                : "bg-purple-600"
                            }`}
                            style={{
                              width: `${pct}%`,
                              animationDelay: `${idx * 70}ms`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-orange-600" />
                <h3 className="font-bold text-stone-900 text-lg">
                  Produtos com Menor Saída
                </h3>
              </div>

              {summary.leastSellingProducts.length === 0 ? (
                <p className="text-sm text-stone-500 py-6 text-center">
                  Nenhum produto ativo cadastrado.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {summary.leastSellingProducts.map((item) => (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 border border-stone-200 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-stone-900 truncate">
                          {item.productName}
                        </p>
                        <p className="text-xs text-stone-500">{item.categoryName}</p>
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                          item.totalQuantity === 0
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-stone-200 text-stone-800"
                        }`}
                      >
                        {item.totalQuantity} un.
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Expenses CRUD */}
          <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-rose-700" />
                <div>
                  <h3 className="font-bold text-stone-900 text-lg">
                    Despesas do Período ({formatBRL(summary.totalExpenses)})
                  </h3>
                  <p className="text-xs text-stone-500">
                    Insumos, embalagens, taxas e custos operacionais abatidos do lucro líquido estimado.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExpenseModalOpen(true)}
                className="h-10 px-4 rounded-xl bg-stone-900 hover:bg-stone-950 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Nova Despesa
              </button>
            </div>

            {expenses.length === 0 ? (
              <p className="text-sm text-stone-500 py-4 text-center">
                Nenhuma despesa cadastrada neste período.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {expenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="rounded-2xl border border-stone-200 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700">
                          {exp.category}
                        </span>
                        <span className="text-xs text-stone-500">{exp.expenseDate}</span>
                      </div>
                      <p className="font-bold text-sm text-stone-900 mt-1 truncate">
                        {exp.description}
                      </p>
                      {exp.notes && (
                        <p className="text-xs text-stone-500 truncate">{exp.notes}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-extrabold text-rose-700">
                        − {formatBRL(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(exp)}
                        className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl"
                        aria-label="Excluir despesa"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {expenseModalOpen && (
        <ExpenseFormModal
          defaultDate={finTo || getLocalDateInput(0)}
          onClose={() => setExpenseModalOpen(false)}
          onSaved={async () => {
            setExpenseModalOpen(false);
            await onReload();
          }}
        />
      )}
    </div>
  );
}

function ExpenseFormModal({
  defaultDate,
  onClose,
  onSaved,
}: {
  defaultDate: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Insumos");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(defaultDate);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: UpsertExpensePayload = {
      description: description.trim(),
      category: category.trim() || "Geral",
      amount: Number(amount.replace(",", ".")) || 0,
      expenseDate,
      notes: notes.trim() || null,
    };

    try {
      await adminApi.createExpense(payload);
      await onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao salvar despesa.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="animate-sheet-up bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">Nova Despesa</h3>
          <button type="button" onClick={onClose} className="p-2 text-stone-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Descrição *
          </label>
          <input
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex.: Caixa de morangos, embalagens, gelo..."
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Categoria
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm bg-white"
            >
              <option value="Insumos">Insumos</option>
              <option value="Embalagens">Embalagens</option>
              <option value="Operacional">Operacional</option>
              <option value="Equipe">Equipe</option>
              <option value="Geral">Geral</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Valor (R$) *
            </label>
            <input
              required
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Data *
          </label>
          <input
            required
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Observações
          </label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
        </div>

        {error && <p className="text-sm text-rose-700">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-stone-300 text-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-stone-900 text-white text-sm font-bold"
          >
            {saving ? "Salvando..." : "Salvar Despesa"}
          </button>
        </div>
      </form>
    </div>
  );
}
