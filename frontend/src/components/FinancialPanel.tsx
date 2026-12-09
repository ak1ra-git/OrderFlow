"use client";

import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  DollarSign,
  Plus,
  Receipt,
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
import { Expense, FinancialSummary, Order } from "@/types/orderflow";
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

  const handleDeleteExpense = async (expense: Expense) => {
    if (!window.confirm(`Excluir despesa "${expense.description}"?`)) return;
    await adminApi.deleteExpense(expense.id);
    await onReload();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-stone-200 p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const d = getLocalDateInput(0);
              onChangeFrom(d);
              onChangeTo(d);
            }}
            className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold"
          >
            Hoje
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeFrom(getLocalDateInput(-6));
              onChangeTo(getLocalDateInput(0));
            }}
            className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold"
          >
            Últimos 7 dias
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              const first = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
              onChangeFrom(first);
              onChangeTo(getLocalDateInput(0));
            }}
            className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold"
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
              className="h-10 rounded-xl border border-stone-300 px-3 text-sm"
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
              className="h-10 rounded-xl border border-stone-300 px-3 text-sm"
            />
          </div>
        </div>
      </div>

      {loading || !summary ? (
        <div className="text-center py-12 text-stone-500">
          Calculando resumo financeiro...
        </div>
      ) : (
        <>
          {/* Primary KPIs + Period Comparison */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-3xl border border-emerald-200 p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Faturamento Efetivo (Pago)
              </p>
              <p className="text-3xl font-extrabold text-emerald-800">
                {formatBRL(summary.paidRevenue)}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-stone-500">
                  {summary.paidOrdersCount} pedido(s) pago(s)
                </span>
                <DeltaPill value={summary.comparison.revenueDeltaPercent} />
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-purple-200 p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-purple-700">
                Lucro Líquido Estimado
              </p>
              <p
                className={`text-3xl font-extrabold ${
                  summary.estimatedNetProfit >= 0 ? "text-purple-900" : "text-rose-700"
                }`}
              >
                {formatBRL(summary.estimatedNetProfit)}
              </p>
              <p className="text-xs text-stone-500">
                Bruto {formatBRL(summary.estimatedGrossProfit)} − Despesas{" "}
                {formatBRL(summary.totalExpenses)}
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Ticket Médio (Pagos)
              </p>
              <p className="text-3xl font-extrabold text-stone-900">
                {formatBRL(summary.averageTicket)}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-stone-500">
                  {summary.totalValidOrders} válidos
                </span>
                <DeltaPill value={summary.comparison.ticketDeltaPercent} />
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-amber-200 p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Pendentes / Cancelados
              </p>
              <p className="text-3xl font-extrabold text-amber-800">
                {formatBRL(summary.pendingRevenue)}
              </p>
              <p className="text-xs text-stone-500">
                {summary.pendingPaymentOrdersCount} pendente(s) •{" "}
                <span className="text-rose-700 font-medium">
                  {summary.canceledOrdersCount} cancelado(s)
                </span>
              </p>
            </div>
          </div>

          {/* Payment Method Breakdown */}
          <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-emerald-700" />
              <h3 className="font-bold text-stone-900 text-lg">
                Receita por Forma de Pagamento
              </h3>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {summary.paymentBreakdown.map((item) => (
                <div
                  key={item.method}
                  className="rounded-2xl bg-stone-50 border border-stone-200 p-4 space-y-1"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    {PAYMENT_METHOD_LABELS[item.method]}
                  </p>
                  <p className="text-xl font-extrabold text-stone-900">
                    {formatBRL(item.totalAmount)}
                  </p>
                  <p className="text-xs text-stone-500">{item.count} pedido(s)</p>
                </div>
              ))}
            </div>
          </div>

          {/* Peak Hours & Pending Payments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-sky-700" />
                <h3 className="font-bold text-stone-900 text-lg">
                  Horários de Maior Movimento
                </h3>
              </div>

              {summary.hourlyMovement.length === 0 ? (
                <p className="text-sm text-stone-500 py-6 text-center">
                  Sem pedidos válidos no período.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {(() => {
                    const maxOrders = Math.max(
                      ...summary.hourlyMovement.map((h) => h.orderCount),
                      1
                    );
                    return summary.hourlyMovement.map((h) => {
                      const pct = Math.round((h.orderCount / maxOrders) * 100);
                      const isPeak = h.orderCount === maxOrders;
                      return (
                        <div key={h.hour} className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-stone-800">
                              {String(h.hour).padStart(2, "0")}:00 –{" "}
                              {String(h.hour).padStart(2, "0")}:59{" "}
                              {isPeak && (
                                <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                                  Pico
                                </span>
                              )}
                            </span>
                            <span className="text-stone-600">
                              {h.orderCount} ped. • {formatBRL(h.revenue)}
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isPeak ? "bg-amber-500" : "bg-sky-600"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-amber-600" />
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

          {/* Top Selling & Least Selling */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-purple-700" />
                <h3 className="font-bold text-stone-900 text-lg">
                  Produtos Mais Vendidos
                </h3>
              </div>

              {summary.topProducts.length === 0 ? (
                <p className="text-sm text-stone-500 py-6 text-center">
                  Nenhuma venda registrada neste período.
                </p>
              ) : (
                <div className="space-y-3">
                  {summary.topProducts.map((item, idx) => {
                    const maxQty = summary.topProducts[0].totalQuantity || 1;
                    const pct = Math.round((item.totalQuantity / maxQty) * 100);
                    return (
                      <div key={`${item.productId}-${idx}`} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-bold text-stone-900">
                            {idx + 1}. {item.productName}
                          </span>
                          <span className="text-stone-600 font-semibold">
                            {item.totalQuantity} un. • {formatBRL(item.totalRevenue)}
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-purple-600"
                            style={{ width: `${pct}%` }}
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl"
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
