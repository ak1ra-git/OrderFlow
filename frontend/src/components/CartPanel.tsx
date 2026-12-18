"use client";

import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { CartItem } from "@/types/orderflow";
import { formatBRL } from "@/lib/format";
import { getStoreTheme, StoreTheme } from "@/lib/themes";

export function calculateCartItemTotal(item: CartItem): number {
  const delta = item.selectedOptions.reduce((sum, s) => sum + s.option.priceDelta, 0);
  return Math.max(0, item.product.price + delta) * item.quantity;
}

interface CartPanelProps {
  items: CartItem[];
  orderNotes: string;
  onOrderNotesChange: (value: string) => void;
  onUpdateQuantity: (cartItemId: string, delta: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onReviewOrder: () => void;
  theme?: StoreTheme;
}

export function CartPanel({
  items,
  orderNotes,
  onOrderNotesChange,
  onUpdateQuantity,
  onRemoveItem,
  onReviewOrder,
  theme,
}: CartPanelProps) {
  const activeTheme = theme ?? getStoreTheme();
  const total = items.reduce((sum, item) => sum + calculateCartItemTotal(item), 0);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="bg-white rounded-3xl border border-stone-200 shadow-sm flex flex-col h-full overflow-hidden">
      <div className="p-5 border-b border-stone-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center"
            style={{
              backgroundColor: activeTheme.badgeBg,
              color: activeTheme.badgeText,
            }}
          >
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-stone-900">Seu Pedido</h2>
            <p className="text-xs text-stone-500">
              {totalCount === 0
                ? "Nenhum item selecionado"
                : `${totalCount} ${totalCount === 1 ? "item" : "itens"}`}
            </p>
          </div>
        </div>
        {total > 0 && (
          <span className="font-bold text-lg text-stone-900">{formatBRL(total)}</span>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {items.length === 0 ? (
          <div className="text-center py-12 px-4 text-stone-400">
            <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm font-medium text-stone-500">
              Seu carrinho está vazio.
            </p>
            <p className="text-xs mt-1">
              Toque em qualquer produto do cardápio para adicionar e personalizar.
            </p>
          </div>
        ) : (
          items.map((item) => {
            const lineTotal = calculateCartItemTotal(item);
            return (
              <div
                key={item.cartItemId}
                className="animate-fade-up p-3.5 rounded-2xl border border-stone-200 bg-stone-50/70 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-semibold text-sm text-stone-900">
                      {item.product.name}
                    </h4>
                    {item.selectedOptions.length > 0 && (
                      <ul className="mt-1 space-y-0.5">
                        {item.selectedOptions.map((s) => (
                          <li
                            key={`${item.cartItemId}-${s.option.id}`}
                            className="text-xs text-stone-600 flex items-center justify-between gap-2"
                          >
                            <span>• {s.option.name}</span>
                            {s.option.priceDelta > 0 && (
                              <span className="text-red-700 font-semibold">
                                +{formatBRL(s.option.priceDelta)}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    {item.notes && (
                      <p className="mt-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                        Obs.: {item.notes}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.cartItemId)}
                    aria-label="Remover item"
                    className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2 bg-white border border-stone-200 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(item.cartItemId, -1)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-stone-100"
                      aria-label="Diminuir"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(item.cartItemId, 1)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-stone-100"
                      aria-label="Aumentar"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <span className="font-bold text-sm text-stone-900">
                    {formatBRL(lineTotal)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {items.length > 0 && (
        <div className="p-4 border-t border-stone-200 bg-stone-50 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Observações gerais do pedido (opcional)
            </label>
            <input
              type="text"
              value={orderNotes}
              onChange={(e) => onOrderNotesChange(e.target.value)}
              maxLength={400}
              placeholder="Ex.: trazer tudo junto..."
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex items-center justify-between text-base font-bold text-stone-900">
            <span>Total</span>
            <span className="text-xl text-stone-900">{formatBRL(total)}</span>
          </div>

          <button
            type="button"
            onClick={onReviewOrder}
            style={{
              backgroundColor: activeTheme.primaryBg,
              color: activeTheme.primaryText,
            }}
            className="w-full h-14 rounded-2xl hover:opacity-95 font-bold text-base shadow-md transition active:scale-[0.99]"
          >
            Revisar e Confirmar Pedido
          </button>
        </div>
      )}
    </div>
  );
}
