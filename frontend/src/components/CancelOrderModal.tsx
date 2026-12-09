"use client";

import { useState } from "react";
import { X, AlertTriangle } from "lucide-react";
import { Order } from "@/types/orderflow";

const QUICK_REASONS = [
  "Cliente desistiu do pedido",
  "Ingrediente ou produto em falta",
  "Pedido duplicado por engano",
  "Erro na mesa ou identificação",
];

interface CancelOrderModalProps {
  order: Order;
  submitting: boolean;
  onClose: () => void;
  onConfirmCancel: (reason: string) => void;
}

export function CancelOrderModal({
  order,
  submitting,
  onClose,
  onConfirmCancel,
}: CancelOrderModalProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError("Informe o motivo do cancelamento.");
      return;
    }
    onConfirmCancel(reason.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-stone-200"
      >
        <div className="p-5 border-b border-stone-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-stone-900">
                Cancelar Pedido #{order.orderNumber}
              </h2>
              <p className="text-xs text-stone-500">
                {order.tableName} • {order.customerName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-stone-100 text-stone-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-stone-600">
            O pedido permanecerá salvo no histórico para consulta, mas{" "}
            <strong className="text-stone-900">não será contabilizado no faturamento</strong>.
          </p>

          <div className="flex flex-wrap gap-2">
            {QUICK_REASONS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setReason(preset);
                  setError(null);
                }}
                className={`text-xs px-3 py-1.5 rounded-full border transition ${
                  reason === preset
                    ? "bg-rose-50 border-rose-400 text-rose-900 font-semibold"
                    : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-sm font-semibold text-stone-800 mb-1.5">
              Motivo do cancelamento *
            </label>
            <textarea
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError(null);
              }}
              rows={3}
              maxLength={400}
              placeholder="Descreva o motivo..."
              className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          {error && (
            <p className="text-sm font-medium text-rose-700">{error}</p>
          )}
        </div>

        <div className="p-5 border-t border-stone-200 bg-stone-50 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-12 px-5 rounded-2xl border border-stone-300 bg-white font-semibold text-stone-700 hover:bg-stone-100"
          >
            Voltar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-12 px-6 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-bold"
          >
            {submitting ? "Cancelando..." : "Confirmar Cancelamento"}
          </button>
        </div>
      </form>
    </div>
  );
}
