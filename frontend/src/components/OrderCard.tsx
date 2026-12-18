"use client";

import {
  CheckCircle2,
  Clock,
  DollarSign,
  PackageCheck,
  XCircle,
} from "lucide-react";
import { Order, OrderStatus } from "@/types/orderflow";
import { formatBRL, formatDateTime, formatTime } from "@/lib/format";
import {
  AreaBadge,
  ConsumptionBadge,
  OrderStatusBadge,
  PAYMENT_METHOD_LABELS,
  PaymentStatusBadge,
} from "@/components/StatusBadge";

interface OrderCardProps {
  order: Order;
  busy?: boolean;
  nowMs?: number;
  onChangeStatus: (orderId: string, status: OrderStatus) => void;
  onConfirmPayment: (order: Order) => void;
  onRevertPayment: (orderId: string) => void;
  onRequestCancel: (order: Order) => void;
}

export function OrderCard({
  order,
  busy = false,
  nowMs,
  onChangeStatus,
  onConfirmPayment,
  onRevertPayment,
  onRequestCancel,
}: OrderCardProps) {
  const isCanceled = order.status === "Cancelado";
  const isPaid = order.paymentStatus === "Pago";
  const isPendingPrep =
    order.status === "Recebido" || order.status === "EmPreparo";
  const createdMs = new Date(order.createdAt).getTime();
  const elapsedMinutes =
    nowMs && isPendingPrep && !Number.isNaN(createdMs)
      ? Math.max(0, Math.floor((nowMs - createdMs) / 60000))
      : null;

  const createdDay = new Date(order.createdAt).toLocaleDateString("pt-BR");
  const formatFollowUp = (iso: string) =>
    new Date(iso).toLocaleDateString("pt-BR") === createdDay
      ? `às ${formatTime(iso)}`
      : `em ${formatDateTime(iso)}`;

  return (
    <div
      className={`animate-fade-up rounded-3xl border bg-white shadow-xs hover:shadow-md overflow-hidden transition-all ${
        order.status === "Recebido"
          ? "border-amber-300 ring-2 ring-amber-200/80"
          : isCanceled
            ? "border-rose-200 bg-rose-50/20 opacity-90"
            : "border-stone-200"
      }`}
    >
      <div className="p-4 sm:p-5 border-b border-stone-100 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {order.status === "Recebido" && (
                <span className="relative flex h-2.5 w-2.5" title="Novo pedido">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
                </span>
              )}
              <span className="font-mono font-bold text-base text-stone-900 bg-stone-100 px-2.5 py-0.5 rounded-lg">
                #{order.orderNumber}
              </span>
              <span className="font-bold text-stone-900 text-lg">
                {order.tableName}
              </span>
              <AreaBadge area={order.tableArea} />
              <ConsumptionBadge type={order.consumptionType} />
              {elapsedMinutes !== null && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                    elapsedMinutes >= 12
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : elapsedMinutes >= 5
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {elapsedMinutes === 0 ? "agora" : `há ${elapsedMinutes} min`}
                </span>
              )}
            </div>
            <p className="text-sm text-stone-700">
              Cliente: <strong className="text-stone-900">{order.customerName}</strong>
            </p>
            <p className="text-xs text-stone-500 flex flex-wrap items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              Recebido em {formatDateTime(order.createdAt)}
              {order.readyAt && ` • Feito ${formatFollowUp(order.readyAt)}`}
              {order.paidAt && ` • Pago ${formatFollowUp(order.paidAt)}`}
            </p>
          </div>

          <span className="text-xl font-extrabold text-stone-900 whitespace-nowrap shrink-0">
            {formatBRL(order.totalAmount)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <OrderStatusBadge status={order.status} />
          {!isCanceled && (
            <PaymentStatusBadge
              status={order.paymentStatus}
              method={order.paymentMethod}
            />
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-3">
        <ul className="space-y-2.5">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="rounded-2xl bg-stone-50 border border-stone-200/80 p-3 space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-sm text-stone-900">
                  {item.quantity}x {item.productName}
                </span>
                <span className="text-sm font-semibold text-stone-700 shrink-0">
                  {formatBRL(item.totalPrice)}
                </span>
              </div>

              {item.customizations.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {item.customizations.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-medium bg-purple-50 text-purple-900 border border-purple-200"
                    >
                      {c.optionName}
                      {c.priceDelta > 0 ? ` (+${formatBRL(c.priceDelta)})` : ""}
                    </span>
                  ))}
                </div>
              )}

              {item.notes && (
                <p className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  Obs. item: {item.notes}
                </p>
              )}
            </li>
          ))}
        </ul>

        {order.notes && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-sm text-amber-950">
            <strong>Observação geral:</strong> {order.notes}
          </div>
        )}

        {isCanceled && order.cancellationReason && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-900">
            <strong>Motivo do cancelamento:</strong> {order.cancellationReason}
          </div>
        )}
      </div>

      {!isCanceled && (
        <div className="px-4 sm:px-5 py-3.5 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-2">
            {(order.status === "Recebido" || order.status === "EmPreparo") && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onChangeStatus(order.id, "Pronto")}
                className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-1.5 transition disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                Marcar como Feito
              </button>
            )}

            {order.status === "Pronto" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onChangeStatus(order.id, "Finalizado")}
                className="h-11 px-4 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-sm font-bold flex items-center gap-1.5 transition disabled:opacity-50"
              >
                <PackageCheck className="w-4 h-4" />
                Concluir Pedido
              </button>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                isPaid ? onRevertPayment(order.id) : onConfirmPayment(order)
              }
              className={`h-11 px-4 rounded-xl text-sm font-bold flex items-center gap-1.5 border transition disabled:opacity-50 ${
                isPaid
                  ? "bg-white border-stone-300 text-stone-700 hover:bg-stone-100"
                  : "bg-amber-500 hover:bg-amber-600 border-amber-500 text-white"
              }`}
            >
              <DollarSign className="w-4 h-4" />
              {isPaid
                ? "Estornar Pagamento"
                : order.paymentMethod
                  ? `Confirmar Pagamento (${PAYMENT_METHOD_LABELS[order.paymentMethod]})`
                  : "Registrar Pagamento"}
            </button>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onRequestCancel(order)}
            className="h-11 px-3.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-sm font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <XCircle className="w-4 h-4" />
            Cancelar
          </button>
        </div>
      )}
    </div>
  );
}
