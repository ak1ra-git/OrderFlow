"use client";

import { useState } from "react";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  CreditCard,
  QrCode,
  ShoppingBag,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import {
  CartItem,
  ConsumptionType,
  DiningTable,
  PaymentMethod,
} from "@/types/orderflow";
import { formatBRL } from "@/lib/format";
import { calculateCartItemTotal } from "@/components/CartPanel";
import { AreaBadge } from "@/components/StatusBadge";

const CONSUMPTION_OPTIONS: {
  type: ConsumptionType;
  label: string;
  description: string;
  icon: typeof Utensils;
}[] = [
  {
    type: "ComerNaHora",
    label: "Comer na hora",
    description: "Servir na mesa",
    icon: Utensils,
  },
  {
    type: "ParaLevar",
    label: "Para levar",
    description: "Embalado para viagem",
    icon: ShoppingBag,
  },
];

const PAYMENT_OPTIONS: {
  method: PaymentMethod;
  label: string;
  icon: typeof QrCode;
}[] = [
  { method: "Pix", label: "Pix", icon: QrCode },
  { method: "Dinheiro", label: "Dinheiro", icon: Banknote },
  { method: "Debito", label: "Débito", icon: CreditCard },
  { method: "Credito", label: "Crédito", icon: Wallet },
];

interface OrderReviewModalProps {
  table: DiningTable;
  customerName: string;
  items: CartItem[];
  orderNotes: string;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (paymentMethod: PaymentMethod, consumptionType: ConsumptionType) => void;
}

export function OrderReviewModal({
  table,
  customerName,
  items,
  orderNotes,
  submitting,
  error,
  onClose,
  onConfirm,
}: OrderReviewModalProps) {
  const [consumptionType, setConsumptionType] = useState<ConsumptionType | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const total = items.reduce((sum, item) => sum + calculateCartItemTotal(item), 0);

  const handleConfirmClick = () => {
    if (!consumptionType) {
      setValidationError("Informe se o pedido é para comer na hora ou para levar.");
      return;
    }
    if (!selectedMethod) {
      setValidationError("Escolha como vai pagar no caixa para confirmar o pedido.");
      return;
    }
    setValidationError(null);
    onConfirm(selectedMethod, consumptionType);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-6 backdrop-blur-sm">
      <div className="animate-sheet-up bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-xl max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden border border-stone-200">
        <div className="p-5 border-b border-stone-100 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-stone-900">Resumo do Pedido</h2>
            <p className="text-sm text-stone-500">Confira tudo antes de enviar para a cozinha</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-2 rounded-full hover:bg-stone-100 text-stone-500"
            aria-label="Fechar"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                Identificação
              </p>
              <p className="font-bold text-stone-900 text-lg mt-0.5">{customerName}</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-stone-900">{table.name}</p>
              <AreaBadge area={table.area} />
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-stone-500">
              Itens do pedido
            </h3>
            {items.map((item) => (
              <div
                key={item.cartItemId}
                className="p-3.5 rounded-2xl border border-stone-200 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-bold text-stone-900">
                    {item.quantity}x {item.product.name}
                  </p>
                  <span className="font-bold text-stone-900 shrink-0">
                    {formatBRL(calculateCartItemTotal(item))}
                  </span>
                </div>
                {item.selectedOptions.length > 0 && (
                  <p className="text-xs text-stone-600">
                    {item.selectedOptions
                      .map((s) =>
                        s.option.priceDelta > 0
                          ? `${s.option.name} (+${formatBRL(s.option.priceDelta)})`
                          : s.option.name
                      )
                      .join(" • ")}
                  </p>
                )}
                {item.notes && (
                  <p className="text-xs text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg">
                    Obs.: {item.notes}
                  </p>
                )}
              </div>
            ))}
          </div>

          {orderNotes.trim() && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-sm text-amber-900">
              <span className="font-semibold">Observações gerais: </span>
              {orderNotes.trim()}
            </div>
          )}

          {/* Consumption Type: Comer na hora vs Para levar */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-stone-500">
              Onde vai consumir? *
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {CONSUMPTION_OPTIONS.map(({ type, label, description, icon: Icon }) => {
                const active = consumptionType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setConsumptionType(type);
                      setValidationError(null);
                    }}
                    className={`p-3.5 rounded-2xl border-2 flex items-center gap-3 text-left transition-all active:scale-[0.98] ${
                      active
                        ? "border-[#141110] bg-amber-50 text-stone-950 shadow-xs"
                        : "border-stone-200 hover:border-amber-400 bg-white text-stone-700"
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <div>
                      <p className="text-sm font-bold">{label}</p>
                      <p className="text-[11px] text-stone-500">{description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Customer chooses intended payment method for the cashier */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-stone-500">
              Como deseja pagar no caixa? *
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {PAYMENT_OPTIONS.map(({ method, label, icon: Icon }) => {
                const active = selectedMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setSelectedMethod(method);
                      setValidationError(null);
                    }}
                    className={`h-20 rounded-2xl border-2 p-2.5 flex flex-col items-center justify-center gap-1.5 transition-all active:scale-[0.97] ${
                      active
                        ? "border-[#141110] bg-amber-50 text-stone-950 shadow-xs"
                        : "border-stone-200 hover:border-amber-400 bg-white text-stone-700"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-xs font-bold">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-stone-100 p-4 flex items-start gap-3 text-xs text-stone-700">
            <AlertCircle className="w-5 h-5 text-stone-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-stone-900">Importante</p>
              <p className="mt-0.5">
                Após confirmar, o pedido não poderá ser alterado pelo celular. O pagamento será realizado presencialmente no caixa.
              </p>
            </div>
          </div>

          {(validationError || error) && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800 font-medium">
              {validationError || error}
            </div>
          )}
        </div>

        <div className="p-5 border-t border-stone-200 bg-stone-50 space-y-3">
          <div className="flex items-center justify-between text-lg font-bold">
            <span>Total do Pedido</span>
            <span className="text-2xl text-stone-900">{formatBRL(total)}</span>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-14 px-5 rounded-2xl border border-stone-300 bg-white font-semibold text-stone-700 hover:bg-stone-100 transition"
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={handleConfirmClick}
              disabled={submitting}
              className="flex-1 h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-base flex items-center justify-center gap-2 shadow-md transition"
            >
              <CheckCircle2 className="w-5 h-5" />
              {submitting ? "Enviando pedido..." : "Confirmar e Enviar Pedido"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
