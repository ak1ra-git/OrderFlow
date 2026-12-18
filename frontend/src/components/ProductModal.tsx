"use client";

import { useMemo, useState } from "react";
import { Minus, Plus, X, Check } from "lucide-react";
import { CartItem, CustomizationGroup, CustomizationOption, Product } from "@/types/orderflow";
import { formatBRL } from "@/lib/format";
import { ProductImage } from "@/components/ProductImage";

interface ProductModalProps {
  product: Product;
  onClose: () => void;
  onAddToCart: (item: CartItem) => void;
}

export function ProductModal({ product, onClose, onAddToCart }: ProductModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [selectedByGroup, setSelectedByGroup] = useState<Record<string, CustomizationOption[]>>({});
  const [validationError, setValidationError] = useState<string | null>(null);

  const toggleOption = (group: CustomizationGroup, option: CustomizationOption) => {
    setValidationError(null);
    setSelectedByGroup((prev) => {
      const current = prev[group.id] ?? [];
      const exists = current.some((o) => o.id === option.id);

      if (group.maxSelections === 1) {
        if (exists && !group.isRequired && group.minSelections === 0) {
          return { ...prev, [group.id]: [] };
        }
        return { ...prev, [group.id]: [option] };
      }

      if (exists) {
        return { ...prev, [group.id]: current.filter((o) => o.id !== option.id) };
      }

      if (group.maxSelections > 0 && current.length >= group.maxSelections) {
        setValidationError(`Em "${group.name}", escolha no máximo ${group.maxSelections} opções.`);
        return prev;
      }

      return { ...prev, [group.id]: [...current, option] };
    });
  };

  const customizationsDelta = useMemo(() => {
    return Object.values(selectedByGroup)
      .flat()
      .reduce((sum, opt) => sum + opt.priceDelta, 0);
  }, [selectedByGroup]);

  const unitTotal = Math.max(0, product.price + customizationsDelta);
  const itemTotal = unitTotal * quantity;

  const handleConfirm = () => {
    for (const group of product.customizationGroups) {
      const count = (selectedByGroup[group.id] ?? []).length;
      const min = group.isRequired ? Math.max(1, group.minSelections) : group.minSelections;
      if (count < min) {
        setValidationError(`Selecione pelo menos ${min} opção(ões) em "${group.name}".`);
        return;
      }
      if (group.maxSelections > 0 && count > group.maxSelections) {
        setValidationError(`Selecione no máximo ${group.maxSelections} opção(ões) em "${group.name}".`);
        return;
      }
    }

    const selectedOptions = product.customizationGroups.flatMap((group) =>
      (selectedByGroup[group.id] ?? []).map((option) => ({
        groupId: group.id,
        groupName: group.name,
        option,
      }))
    );

    onAddToCart({
      cartItemId: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      product,
      quantity,
      notes: notes.trim(),
      selectedOptions,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-6 backdrop-blur-sm">
      <div className="animate-sheet-up bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-2xl max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden border border-stone-200">
        <div className="flex items-start gap-4 p-5 border-b border-stone-100">
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            className="w-24 h-20 rounded-2xl shrink-0"
          />
          <div className="flex-1 min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-red-700">
              {product.categoryName}
            </span>
            <h2 className="text-xl font-bold text-stone-900 mt-0.5">{product.name}</h2>
            {product.description && (
              <p className="text-sm text-stone-600 mt-1">{product.description}</p>
            )}
            <p className="text-base font-bold text-stone-900 mt-2">
              {formatBRL(product.price)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-2.5 rounded-full hover:bg-stone-100 text-stone-500 transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {product.customizationGroups.map((group) => {
            const min = group.isRequired ? Math.max(1, group.minSelections) : group.minSelections;
            const selected = selectedByGroup[group.id] ?? [];

            return (
              <div key={group.id} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-stone-900">{group.name}</h3>
                    {group.description && (
                      <p className="text-xs text-stone-500">{group.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {min > 0 ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800">
                        Obrigatório
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-stone-100 text-stone-600">
                        Opcional
                      </span>
                    )}
                    {group.maxSelections > 1 && (
                      <span className="text-xs text-stone-500">
                        Até {group.maxSelections}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {group.options.map((opt) => {
                    const isSelected = selected.some((o) => o.id === opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleOption(group, opt)}
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition-all active:scale-[0.98] min-h-[54px] ${
                          isSelected
                            ? "border-[#141110] bg-amber-50 text-stone-950 shadow-xs"
                            : "border-stone-200 hover:border-amber-400 bg-white text-stone-800"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                              isSelected
                                ? "bg-[#141110] border-[#141110] text-amber-400"
                                : "border-stone-300 bg-white"
                            }`}
                          >
                            {isSelected && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <span className="font-medium text-sm truncate">{opt.name}</span>
                        </div>
                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            opt.priceDelta > 0 ? "text-red-700" : "text-stone-500"
                          }`}
                        >
                          {opt.priceDelta > 0 ? `+ ${formatBRL(opt.priceDelta)}` : "Grátis"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-stone-800">
              Observações deste item (opcional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={300}
              placeholder="Ex.: tirar cebola, mandar colher descartável, pouca calda..."
              className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {validationError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-800">
              {validationError}
            </div>
          )}
        </div>

        <div className="p-5 border-t border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 bg-white border border-stone-300 rounded-2xl p-1.5">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-11 h-11 rounded-xl flex items-center justify-center hover:bg-stone-100 text-stone-700 transition"
              aria-label="Diminuir quantidade"
            >
              <Minus className="w-5 h-5" />
            </button>
            <span className="w-8 text-center font-bold text-lg">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="w-11 h-11 rounded-xl flex items-center justify-center hover:bg-stone-100 text-stone-700 transition"
              aria-label="Aumentar quantidade"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 min-w-[200px] h-14 rounded-2xl bg-[#141110] hover:bg-black active:scale-[0.99] text-white font-bold text-base px-6 flex items-center justify-between transition shadow-md"
          >
            <span>Adicionar ao pedido</span>
            <span className="text-amber-300">{formatBRL(itemTotal)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
