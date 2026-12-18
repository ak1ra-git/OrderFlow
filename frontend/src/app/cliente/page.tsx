"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  QrCode,
  Search,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { ApiError, publicApi } from "@/services/api";
import {
  CartItem,
  Category,
  ConsumptionType,
  DiningTable,
  Order,
  PaymentMethod,
  Product,
  StoreSettings,
} from "@/types/orderflow";
import { formatBRL, formatDateTime } from "@/lib/format";
import { cacheThemeId, getStoreTheme } from "@/lib/themes";
import { ProductImage } from "@/components/ProductImage";
import { ProductModal } from "@/components/ProductModal";
import { CartPanel, calculateCartItemTotal } from "@/components/CartPanel";
import { OrderReviewModal } from "@/components/OrderReviewModal";
import { AreaBadge, PAYMENT_METHOD_LABELS } from "@/components/StatusBadge";

type CustomerStep = "identify" | "menu" | "confirmed";

const CLIENT_DRAFT_KEY = "orderflow_client_draft_v1";

interface ClientDraft {
  tableId: number | null;
  customerName: string;
  cartItems: CartItem[];
  orderNotes: string;
  step: CustomerStep;
}

export default function CustomerPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center p-6">
          <p className="font-semibold text-stone-600">Carregando cardápio...</p>
        </main>
      }
    >
      <CustomerPageContent />
    </Suspense>
  );
}

function CustomerPageContent() {
  const searchParams = useSearchParams();
  const mesaParam = searchParams.get("mesa");
  const qrTableNumber =
    mesaParam && /^\d+$/.test(mesaParam.trim())
      ? Number(mesaParam.trim())
      : null;

  const [step, setStep] = useState<CustomerStep>("identify");
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Identification
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [identifyError, setIdentifyError] = useState<string | null>(null);
  const [qrTableUnavailable, setQrTableUnavailable] = useState(false);

  // Menu & Cart
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [orderNotes, setOrderNotes] = useState("");
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Checkout
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [cartBump, setCartBump] = useState(false);
  const [addedToast, setAddedToast] = useState<string | null>(null);

  const restoreDraft = useCallback(
    (
      tablesData: DiningTable[],
      productsData: Product[],
      qrMatchedTable: DiningTable | null
    ) => {
      if (typeof window === "undefined") return;
      try {
        const raw = window.sessionStorage.getItem(CLIENT_DRAFT_KEY);
        if (!raw) return;
        const draft = JSON.parse(raw) as Partial<ClientDraft>;

        const productMap = new Map(productsData.map((p) => [p.id, p]));
        const restoredCart: CartItem[] = Array.isArray(draft.cartItems)
          ? draft.cartItems
              .map((item) => {
                const liveProduct = item?.product?.id
                  ? productMap.get(item.product.id)
                  : undefined;
                if (!liveProduct || !liveProduct.isAvailable) return null;
                const qty = Number(item.quantity);
                if (!Number.isFinite(qty) || qty <= 0) return null;
                return {
                  cartItemId:
                    typeof item.cartItemId === "string"
                      ? item.cartItemId
                      : `${liveProduct.id}-${Date.now()}`,
                  product: liveProduct,
                  quantity: qty,
                  notes: typeof item.notes === "string" ? item.notes : "",
                  selectedOptions: Array.isArray(item.selectedOptions)
                    ? item.selectedOptions
                    : [],
                } satisfies CartItem;
              })
              .filter((x): x is CartItem => x !== null)
          : [];

        if (restoredCart.length > 0) {
          setCartItems(restoredCart);
        }
        if (typeof draft.orderNotes === "string" && draft.orderNotes) {
          setOrderNotes(draft.orderNotes);
        }
        if (typeof draft.customerName === "string" && draft.customerName) {
          setCustomerName(draft.customerName);
        }

        const resolvedTableId = qrMatchedTable
          ? qrMatchedTable.id
          : typeof draft.tableId === "number" &&
              tablesData.some((t) => t.id === draft.tableId)
            ? draft.tableId
            : null;

        if (!qrMatchedTable && resolvedTableId !== null) {
          setSelectedTableId(resolvedTableId);
        }

        if (
          draft.step === "menu" &&
          resolvedTableId !== null &&
          typeof draft.customerName === "string" &&
          draft.customerName.trim().length > 0
        ) {
          setStep("menu");
        }
      } catch {
        // Ignore corrupted draft data
      }
    },
    []
  );

  const loadInitialData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [tablesData, menuData, settingsData] = await Promise.all([
        publicApi.getTables(),
        publicApi.getMenu(),
        publicApi.getStoreSettings().catch(() => null),
      ]);
      setTables(tablesData);
      setCategories(menuData.categories);
      setProducts(menuData.products);
      if (settingsData) {
        setStoreSettings(settingsData);
        if (settingsData.themePreset) {
          cacheThemeId(settingsData.themePreset);
        }
      }
      let qrMatched: DiningTable | null = null;
      if (qrTableNumber !== null) {
        const matched = tablesData.find((t) => t.number === qrTableNumber);
        if (matched) {
          qrMatched = matched;
          setSelectedTableId(matched.id);
          setQrTableUnavailable(false);
        } else {
          setQrTableUnavailable(true);
        }
      }
      restoreDraft(tablesData, menuData.products, qrMatched);
    } catch (err) {
      setLoadError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível carregar o cardápio. Verifique se o servidor está ativo."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      publicApi.getTables(),
      publicApi.getMenu(),
      publicApi.getStoreSettings().catch(() => null),
    ])
      .then(([tablesData, menuData, settingsData]) => {
        if (!active) return;
        setTables(tablesData);
        setCategories(menuData.categories);
        setProducts(menuData.products);
        if (settingsData) {
          setStoreSettings(settingsData);
          if (settingsData.themePreset) {
            cacheThemeId(settingsData.themePreset);
          }
        }
        let qrMatched: DiningTable | null = null;
        if (qrTableNumber !== null) {
          const matched = tablesData.find((t) => t.number === qrTableNumber);
          if (matched) {
            qrMatched = matched;
            setSelectedTableId(matched.id);
            setQrTableUnavailable(false);
          } else {
            setQrTableUnavailable(true);
          }
        }
        restoreDraft(tablesData, menuData.products, qrMatched);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof ApiError
            ? err.message
            : "Não foi possível carregar o cardápio. Verifique se o servidor está ativo."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [qrTableNumber, restoreDraft]);

  useEffect(() => {
    if (loading || typeof window === "undefined") return;
    if (step === "confirmed") {
      window.sessionStorage.removeItem(CLIENT_DRAFT_KEY);
      return;
    }
    try {
      const draft: ClientDraft = {
        tableId: selectedTableId,
        customerName,
        cartItems,
        orderNotes,
        step,
      };
      window.sessionStorage.setItem(CLIENT_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [loading, selectedTableId, customerName, cartItems, orderNotes, step]);

  const lockedQrTable = useMemo(
    () =>
      qrTableNumber !== null
        ? tables.find((t) => t.number === qrTableNumber) ?? null
        : null,
    [tables, qrTableNumber]
  );

  const isTableLockedByQr = lockedQrTable !== null;

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) ?? null,
    [tables, selectedTableId]
  );

  const internalTables = useMemo(
    () => tables.filter((t) => t.area === "Interna"),
    [tables]
  );
  const externalTables = useMemo(
    () => tables.filter((t) => t.area === "Externa"),
    [tables]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (activeCategoryId !== "all" && p.categoryId !== activeCategoryId) {
        return false;
      }
      if (searchTerm.trim()) {
        const term = searchTerm.trim().toLowerCase();
        return (
          p.name.toLowerCase().includes(term) ||
          (p.description?.toLowerCase().includes(term) ?? false)
        );
      }
      return true;
    });
  }, [products, activeCategoryId, searchTerm]);

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + calculateCartItemTotal(item), 0),
    [cartItems]
  );
  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const handleStartOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTableId) {
      setIdentifyError("Selecione a sua mesa para continuar.");
      return;
    }
    if (!customerName.trim()) {
      setIdentifyError("Informe o seu nome para identificar o pedido.");
      return;
    }
    setIdentifyError(null);
    setStep("menu");
  };

  const handleAddToCart = (item: CartItem) => {
    setCartItems((prev) => [...prev, item]);
    setActiveProduct(null);
    setCartBump(false);
    window.requestAnimationFrame(() => setCartBump(true));
    setAddedToast(`${item.quantity}x ${item.product.name} adicionado`);
    window.setTimeout(() => setCartBump(false), 450);
    window.setTimeout(() => setAddedToast(null), 2200);
  };

  const handleUpdateCartQuantity = (cartItemId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.cartItemId === cartItemId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (cartItemId: string) => {
    setCartItems((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const handleConfirmOrder = async (
    paymentMethod: PaymentMethod,
    consumptionType: ConsumptionType
  ) => {
    if (!selectedTable) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const order = await publicApi.createOrder({
        tableId: selectedTable.id,
        customerName: customerName.trim(),
        notes: orderNotes.trim() || null,
        paymentMethod,
        consumptionType,
        items: cartItems.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          notes: item.notes || null,
          customizationOptionIds: item.selectedOptions.map((s) => s.option.id),
        })),
      });

      setConfirmedOrder(order);
      setCartItems([]);
      setOrderNotes("");
      setReviewOpen(false);
      setMobileCartOpen(false);
      setStep("confirmed");
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : "Erro ao enviar pedido."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleNewOrder = (keepIdentification: boolean) => {
    setConfirmedOrder(null);
    setActiveCategoryId("all");
    setSearchTerm("");
    if (keepIdentification && selectedTable && customerName.trim()) {
      setStep("menu");
    } else {
      setSelectedTableId(isTableLockedByQr && lockedQrTable ? lockedQrTable.id : null);
      setCustomerName("");
      setStep("identify");
    }
  };

  const displayStoreName =
    storeSettings?.storeName && storeSettings.storeName !== "OrderFlow"
      ? storeSettings.storeName
      : "Mister M Gourmet";
  const theme = getStoreTheme(storeSettings?.themePreset);

  if (loading) {
    return (
      <main
        className="min-h-screen p-4 sm:p-6"
        style={{ backgroundColor: theme.pageBg, color: theme.pageText }}
      >
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="bg-white/90 rounded-3xl border border-stone-200 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full skeleton-shimmer" />
              <div className="space-y-2">
                <div className="h-4 w-36 rounded-lg skeleton-shimmer" />
                <div className="h-3 w-24 rounded-lg skeleton-shimmer" />
              </div>
            </div>
            <div className="h-10 w-40 rounded-2xl skeleton-shimmer hidden sm:block" />
          </div>

          <div className="flex gap-2 overflow-hidden">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-10 w-28 rounded-2xl skeleton-shimmer shrink-0" />
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="bg-white rounded-3xl border border-stone-200 p-4 flex gap-4"
              >
                <div className="w-28 h-28 rounded-2xl skeleton-shimmer shrink-0" />
                <div className="flex-1 space-y-2.5 py-1">
                  <div className="h-3 w-20 rounded-full skeleton-shimmer" />
                  <div className="h-5 w-40 rounded-lg skeleton-shimmer" />
                  <div className="h-3.5 w-full rounded-lg skeleton-shimmer" />
                  <div className="h-6 w-24 rounded-lg skeleton-shimmer mt-2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-rose-200 p-6 text-center space-y-4">
          <p className="font-bold text-rose-800">{loadError}</p>
          <div className="flex justify-center gap-3">
            <Link
              href="/"
              className="px-4 py-2.5 rounded-xl border border-stone-300 font-semibold text-sm"
            >
              Voltar
            </Link>
            <button
              type="button"
              onClick={loadInitialData}
              className="px-5 py-2.5 rounded-xl bg-[#141110] text-amber-300 font-bold text-sm"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (step === "identify") {
    return (
      <main
        className="min-h-screen p-4 sm:p-8 flex flex-col transition-colors duration-200"
        style={{ backgroundColor: theme.pageBg }}
      >
        <div className="max-w-3xl w-full mx-auto space-y-6">
          <div className="flex items-center justify-between">
            {!isTableLockedByQr && qrTableNumber === null ? (
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-stone-900 bg-white px-4 py-2 rounded-full border border-stone-200"
              >
                <ArrowLeft className="w-4 h-4" />
                Início
              </Link>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3.5 py-1.5 rounded-full border"
                style={{
                  backgroundColor: theme.badgeBg,
                  color: theme.badgeText,
                  borderColor: "rgba(0,0,0,0.12)",
                }}
              >
                <QrCode className="w-3.5 h-3.5" />
                Autoatendimento na Mesa
              </span>
            )}
            <span
              className="inline-flex items-center gap-2 text-sm font-bold"
              style={{ color: theme.pageText }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/mister-m-logo.png"
                alt={displayStoreName}
                className="w-7 h-7 rounded-full object-cover"
              />
              {displayStoreName}
            </span>
          </div>

          {storeSettings && !storeSettings.isAcceptingOrders && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 px-5 py-4 text-sm font-semibold text-amber-950">
              No momento os pedidos pelo cardápio digital estão pausados. Caso precise de atendimento, chame um atendente no balcão.
            </div>
          )}

          {qrTableUnavailable && qrTableNumber !== null && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-5 py-4 text-sm font-semibold text-rose-800">
              A Mesa {String(qrTableNumber).padStart(2, "0")} não está disponível no momento. Selecione outra mesa ativa abaixo ou fale com o atendente.
            </div>
          )}

          <form
            onSubmit={handleStartOrder}
            className="animate-fade-up bg-white rounded-3xl border border-stone-200 shadow-sm p-6 sm:p-8 space-y-7"
          >
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900">
                {isTableLockedByQr
                  ? `Bem-vindo à ${lockedQrTable.name}`
                  : "Antes de começar, identifique sua mesa"}
              </h1>
              <p className="text-sm text-stone-600 mt-1">
                {isTableLockedByQr
                  ? "Sua mesa foi identificada automaticamente pelo QR Code. Informe apenas o seu nome para abrir o cardápio."
                  : "Selecione onde você está sentado e informe seu nome para enviarmos seu pedido corretamente."}
              </p>
            </div>

            {isTableLockedByQr ? (
              <div className="rounded-2xl bg-amber-50 border-2 border-[#141110] p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#141110] text-amber-300 flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                      Mesa identificada via QR Code
                    </p>
                    <p className="text-xl font-extrabold text-stone-900">
                      {lockedQrTable.name}
                    </p>
                  </div>
                </div>
                <AreaBadge area={lockedQrTable.area} />
              </div>
            ) : (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4" />
                    Área Interna (Mesas 01 a 04)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {internalTables.map((table) => {
                      const selected = selectedTableId === table.id;
                      return (
                        <button
                          key={table.id}
                          type="button"
                          onClick={() => {
                            setSelectedTableId(table.id);
                            setIdentifyError(null);
                          }}
                          className={`h-24 rounded-2xl border-2 p-3 flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.97] ${
                            selected
                              ? "border-[#141110] bg-amber-50 text-stone-950 shadow-sm"
                              : "border-stone-200 hover:border-amber-400 bg-white text-stone-800"
                          }`}
                        >
                          <span className="text-xl font-extrabold">{table.name}</span>
                          <span className="text-xs font-medium text-stone-500">Interna</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-800 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4" />
                    Área Externa (Mesas 05 e 06)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {externalTables.map((table) => {
                      const selected = selectedTableId === table.id;
                      return (
                        <button
                          key={table.id}
                          type="button"
                          onClick={() => {
                            setSelectedTableId(table.id);
                            setIdentifyError(null);
                          }}
                          className={`h-24 rounded-2xl border-2 p-3 flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.97] ${
                            selected
                              ? "border-teal-600 bg-teal-50 text-teal-950 shadow-sm"
                              : "border-stone-200 hover:border-teal-300 bg-white text-stone-800"
                          }`}
                        >
                          <span className="text-xl font-extrabold">{table.name}</span>
                          <span className="text-xs font-medium text-stone-500">Externa</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-sm font-bold text-stone-800">
                Seu nome *
              </label>
              <div className="relative">
                <User className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    setIdentifyError(null);
                  }}
                  maxLength={80}
                  placeholder="Ex.: Mariana, João..."
                  className="w-full h-14 rounded-2xl border border-stone-300 pl-12 pr-4 text-base font-medium focus:outline-none focus:ring-2 focus:ring-[#141110]"
                />
              </div>
            </div>

            {identifyError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-800">
                {identifyError}
              </div>
            )}

            <button
              type="submit"
              style={{ backgroundColor: theme.primaryBg, color: theme.primaryText }}
              className="w-full h-15 rounded-2xl hover:opacity-95 active:scale-[0.99] font-bold text-lg shadow-md transition"
            >
              Acessar Cardápio →
            </button>
          </form>
        </div>
      </main>
    );
  }

  if (step === "confirmed" && confirmedOrder) {
    return (
      <main
        className="min-h-screen p-4 sm:p-8 flex items-center justify-center transition-colors duration-200"
        style={{ backgroundColor: theme.pageBg }}
      >
        <div className="animate-pop-in max-w-lg w-full bg-white rounded-3xl border border-stone-200 shadow-xl p-7 sm:p-8 space-y-6 text-center">
          <div className="relative w-18 h-18 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300/50 opacity-75" />
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="relative w-9 h-9"
              aria-hidden="true"
            >
              <path d="M5 13l4 4L19 7" className="animate-check-draw" />
            </svg>
          </div>

          <div className="space-y-1.5">
            <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
              Pedido enviado para a cozinha!
            </span>
            <h1 className="text-3xl font-extrabold text-stone-900">
              Pedido #{confirmedOrder.orderNumber}
            </h1>
            <p className="text-xs font-semibold text-stone-500">
              Pedido recebido em {formatDateTime(confirmedOrder.createdAt)}
            </p>
            <p className="text-sm text-stone-600 pt-1">
              Obrigado, <strong>{confirmedOrder.customerName}</strong>!{" "}
              {confirmedOrder.consumptionType === "ParaLevar" ? (
                <>
                  Seu pedido foi marcado <strong>Para levar</strong> e avisaremos assim que estiver embalado ({confirmedOrder.tableName}).
                </>
              ) : (
                <>
                  Assim que ficar pronto, entregaremos na{" "}
                  <strong>{confirmedOrder.tableName}</strong> (Área {confirmedOrder.tableArea}).
                </>
              )}
            </p>
          </div>

          <div className="rounded-2xl bg-stone-50 border border-dashed border-stone-300 p-4 text-left space-y-2.5">
            {confirmedOrder.items.map((item) => (
              <div key={item.id} className="text-sm">
                <div className="flex justify-between font-bold text-stone-900">
                  <span>
                    {item.quantity}x {item.productName}
                  </span>
                  <span>{formatBRL(item.totalPrice)}</span>
                </div>
                {item.customizations.length > 0 && (
                  <p className="text-xs text-stone-600">
                    {item.customizations.map((c) => c.optionName).join(" • ")}
                  </p>
                )}
              </div>
            ))}
            <div className="pt-2.5 border-t border-dashed border-stone-300 flex justify-between font-extrabold text-base text-stone-900">
              <span>Total</span>
              <span className="text-stone-900">
                {formatBRL(confirmedOrder.totalAmount)}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 font-medium space-y-1">
            {confirmedOrder.paymentMethod && (
              <p>
                Forma selecionada:{" "}
                <strong>{PAYMENT_METHOD_LABELS[confirmedOrder.paymentMethod]}</strong>
              </p>
            )}
            <p>
              O pagamento será realizado presencialmente no caixa após o consumo.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => handleNewOrder(true)}
              style={{ backgroundColor: theme.primaryBg, color: theme.primaryText }}
              className="flex-1 h-13 rounded-2xl hover:opacity-95 font-bold text-sm transition"
            >
              Fazer outro pedido nesta mesa
            </button>
            <button
              type="button"
              onClick={() => handleNewOrder(false)}
              className="h-13 px-5 rounded-2xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 font-semibold text-sm transition"
            >
              {isTableLockedByQr ? "Trocar nome" : "Trocar mesa / cliente"}
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col transition-colors duration-200"
      style={{ backgroundColor: theme.pageBg }}
    >
      {/* Sticky header */}
      <header
        className="sticky top-0 z-30 backdrop-blur-sm border-b px-4 sm:px-6 py-3.5 transition-colors duration-200"
        style={{
          backgroundColor: theme.clientHeaderBg,
          borderColor: theme.clientHeaderBorder,
        }}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep("identify")}
              style={{
                backgroundColor: theme.clientHeaderBackBg,
                color: theme.clientHeaderBackText,
              }}
              className="p-2.5 rounded-xl hover:opacity-85 transition"
              title="Alterar mesa ou nome"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mister-m-logo.png"
              alt={displayStoreName}
              className="w-10 h-10 rounded-full shrink-0 object-cover"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1
                  className="font-extrabold text-lg"
                  style={{ color: theme.clientHeaderText }}
                >
                  {selectedTable?.name}
                </h1>
                {selectedTable && <AreaBadge area={selectedTable.area} />}
              </div>
              <p className="text-xs" style={{ color: theme.clientHeaderSub }}>
                {displayStoreName} • Cliente:{" "}
                <strong style={{ color: theme.clientHeaderText }}>
                  {customerName}
                </strong>
              </p>
            </div>
          </div>

          <div className="relative flex-1 max-w-sm min-w-[200px]">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar no cardápio..."
              className="w-full h-11 rounded-2xl border border-stone-200 bg-white/95 text-stone-900 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
        </div>
      </header>

      {/* Main layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start">
        <div className="space-y-5 pb-24 lg:pb-6">
          {/* Category pills */}
          <div className="space-y-2">
            <p
              className="text-xs font-extrabold uppercase tracking-wider opacity-80"
              style={{ color: theme.pageText }}
            >
              Categorias
            </p>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap">
              <button
                type="button"
                onClick={() => setActiveCategoryId("all")}
                style={
                  activeCategoryId === "all"
                    ? { backgroundColor: theme.primaryBg, color: theme.primaryText }
                    : undefined
                }
                className={`h-9 sm:h-11 px-3.5 sm:px-5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold transition-all active:scale-[0.97] shrink-0 ${
                  activeCategoryId === "all"
                    ? "shadow-md ring-2 ring-black/15"
                    : "bg-white border border-stone-300 text-stone-800 shadow-xs hover:bg-stone-50"
                }`}
              >
                Todos
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategoryId(cat.id)}
                  style={
                    activeCategoryId === cat.id
                      ? { backgroundColor: theme.primaryBg, color: theme.primaryText }
                      : undefined
                  }
                  className={`h-9 sm:h-11 px-3.5 sm:px-5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold transition-all active:scale-[0.97] shrink-0 ${
                    activeCategoryId === cat.id
                      ? "shadow-md ring-2 ring-black/15"
                      : "bg-white border border-stone-300 text-stone-800 shadow-xs hover:bg-stone-50"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Products Grid */}
          {filteredProducts.length === 0 ? (
            <div className="animate-fade-up bg-white rounded-3xl border border-stone-200 p-10 text-center text-stone-500">
              Nenhum produto encontrado nesta busca.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredProducts.map((product, idx) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => setActiveProduct(product)}
                  style={{ animationDelay: `${Math.min(idx, 8) * 35}ms` }}
                  className="animate-fade-up group text-left bg-white rounded-3xl border border-stone-200 hover:border-amber-500 hover:shadow-lg p-4 flex gap-4 transition-all active:scale-[0.98]"
                >
                  <ProductImage
                    src={product.imageUrl}
                    alt={product.name}
                    className="w-28 h-28 rounded-2xl shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <span
                        className="text-[11px] font-bold uppercase tracking-wider"
                        style={{ color: theme.categoryTag }}
                      >
                        {product.categoryName}
                      </span>
                      <h3 className="font-bold text-stone-900 text-base leading-snug mt-0.5">
                        {product.name}
                      </h3>
                      {product.description && (
                        <p className="text-xs text-stone-500 line-clamp-2 mt-1">
                          {product.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 flex items-center justify-between gap-2">
                      <span className="font-extrabold text-base text-stone-900">
                        {formatBRL(product.price)}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-xl transition-colors"
                        style={{
                          backgroundColor: theme.badgeBg,
                          color: theme.badgeText,
                        }}
                      >
                        {product.customizationGroups.length > 0 && (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        {product.customizationGroups.length > 0
                          ? "Personalizar"
                          : "Adicionar"}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Desktop sticky Cart */}
        <aside className="hidden lg:block sticky top-24 h-[calc(100vh-120px)]">
          <CartPanel
            items={cartItems}
            orderNotes={orderNotes}
            onOrderNotesChange={setOrderNotes}
            onUpdateQuantity={handleUpdateCartQuantity}
            onRemoveItem={handleRemoveCartItem}
            onReviewOrder={() => {
              setSubmitError(null);
              setReviewOpen(true);
            }}
            theme={theme}
          />
        </aside>
      </div>

      {addedToast && (
        <div className="animate-fade-up fixed top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-stone-900 text-amber-300 text-xs font-bold shadow-xl flex items-center gap-2 border border-amber-400/40 whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          {addedToast}
        </div>
      )}

      {/* Mobile / Portrait Tablet floating cart bar */}
      {cartCount > 0 && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 p-4 bg-white/95 backdrop-blur-sm border-t border-stone-200">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            style={{ backgroundColor: theme.primaryBg, color: theme.primaryText }}
            className={`w-full h-14 rounded-2xl hover:opacity-95 font-bold px-5 flex items-center justify-between shadow-lg transition active:scale-[0.98] ${
              cartBump ? "animate-cart-bump" : ""
            }`}
          >
            <span className="flex items-center gap-2.5">
              <ShoppingBag className="w-5 h-5" />
              Ver Pedido ({cartCount} {cartCount === 1 ? "item" : "itens"})
            </span>
            <span className="text-lg">{formatBRL(cartTotal)}</span>
          </button>
        </div>
      )}

      {/* Mobile Cart Drawer */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="animate-sheet-up w-full sm:max-w-lg h-[85vh] bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col">
            <div className="p-3 border-b border-stone-100 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="p-2 rounded-full hover:bg-stone-100 text-stone-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <CartPanel
                items={cartItems}
                orderNotes={orderNotes}
                onOrderNotesChange={setOrderNotes}
                onUpdateQuantity={handleUpdateCartQuantity}
                onRemoveItem={handleRemoveCartItem}
                onReviewOrder={() => {
                  setSubmitError(null);
                  setReviewOpen(true);
                }}
                theme={theme}
              />
            </div>
          </div>
        </div>
      )}

      {activeProduct && (
        <ProductModal
          product={activeProduct}
          onClose={() => setActiveProduct(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      {reviewOpen && selectedTable && (
        <OrderReviewModal
          table={selectedTable}
          customerName={customerName.trim()}
          items={cartItems}
          orderNotes={orderNotes}
          submitting={submitting}
          error={submitError}
          onClose={() => setReviewOpen(false)}
          onConfirm={handleConfirmOrder}
        />
      )}
    </div>
  );
}
