"use client";

import {
  ConsumptionType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  TableArea,
} from "@/types/orderflow";

const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; className: string }
> = {
  Recebido: {
    label: "Recebido",
    className: "bg-amber-100 text-amber-900 border-amber-300",
  },
  EmPreparo: {
    label: "Em preparo",
    className: "bg-sky-100 text-sky-900 border-sky-300",
  },
  Pronto: {
    label: "Pedido feito (Pronto)",
    className: "bg-emerald-100 text-emerald-900 border-emerald-300",
  },
  Finalizado: {
    label: "Concluído",
    className: "bg-stone-200 text-stone-800 border-stone-300",
  },
  Cancelado: {
    label: "Cancelado",
    className: "bg-rose-100 text-rose-900 border-rose-300",
  },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  Pix: "Pix",
  Dinheiro: "Dinheiro",
  Debito: "Cartão Débito",
  Credito: "Cartão Crédito",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const cfg = ORDER_STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}

export function PaymentStatusBadge({
  status,
  method,
}: {
  status: PaymentStatus;
  method?: PaymentMethod | null;
}) {
  const isPaid = status === "Pago";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${
        isPaid
          ? "bg-emerald-50 text-emerald-800 border-emerald-300"
          : "bg-orange-50 text-orange-800 border-orange-300"
      }`}
    >
      {isPaid
        ? method
          ? `Pago • ${PAYMENT_METHOD_LABELS[method]}`
          : "Pago"
        : method
          ? `Pendente • ${PAYMENT_METHOD_LABELS[method]}`
          : "Pagamento pendente"}
    </span>
  );
}

export function AreaBadge({ area }: { area: TableArea }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${
        area === "Interna"
          ? "bg-purple-50 text-purple-800 border border-purple-200"
          : "bg-teal-50 text-teal-800 border border-teal-200"
      }`}
    >
      Área {area}
    </span>
  );
}

export function ConsumptionBadge({ type }: { type: ConsumptionType }) {
  const isTakeout = type === "ParaLevar";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold border ${
        isTakeout
          ? "bg-orange-100 text-orange-900 border-orange-300"
          : "bg-sky-50 text-sky-900 border-sky-200"
      }`}
    >
      {isTakeout ? "Para levar" : "Comer na hora"}
    </span>
  );
}
