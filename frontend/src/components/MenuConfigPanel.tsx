"use client";

import { useEffect, useRef, useState } from "react";
import {
  Download,
  Edit2,
  Eye,
  EyeOff,
  FolderPlus,
  ImagePlus,
  KeyRound,
  Layers,
  Loader2,
  MapPin,
  Palette,
  Plus,
  Printer,
  QrCode,
  SlidersHorizontal,
  Store,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { TableQrModal } from "@/components/TableQrModal";
import { compressProductImage } from "@/lib/imageCompression";
import { STORE_THEMES, cacheThemeId, getStoreTheme } from "@/lib/themes";
import {
  adminApi,
  ApiError,
  authApi,
  publicApi,
  UpsertCategoryPayload,
  UpsertCustomizationGroupPayload,
  UpsertProductPayload,
  UpsertTablePayload,
} from "@/services/api";
import {
  Category,
  CustomizationGroup,
  DiningTable,
  Product,
  TableArea,
} from "@/types/orderflow";
import { formatBRL } from "@/lib/format";
import { ProductImage } from "@/components/ProductImage";
import { AreaBadge } from "@/components/StatusBadge";

const PRESET_IMAGES = [
  { label: "Morango do Amor", url: "/images/products/morango-do-amor.jpg" },
  { label: "Creme de Amora", url: "/images/products/creme-de-amora.jpg" },
  { label: "Açaí Batido", url: "/images/products/acai-batido.jpg" },
  { label: "Potes Viagem", url: "/images/products/potes-viagem.jpg" },
  { label: "Mister Burguer 01", url: "/images/products/mister-burguer-01.jpg" },
  { label: "Mister Burguer 02", url: "/images/products/mister-burguer-02.jpg" },
  { label: "Refrigerante", url: "/images/products/soda.svg" },
  { label: "Suco / Café", url: "/images/products/juice.svg" },
  { label: "Água", url: "/images/products/water.svg" },
];

type SubTab = "produtos" | "categorias" | "personalizacoes" | "mesas" | "loja";

export function MenuConfigPanel({
  onStoreNameChanged,
  onThemeChanged,
}: {
  onStoreNameChanged?: (name: string) => void;
  onThemeChanged?: (themeId: string) => void;
}) {
  const [subTab, setSubTab] = useState<SubTab>("produtos");
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [groups, setGroups] = useState<CustomizationGroup[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [storeName, setStoreName] = useState("Mister M Gourmet");
  const [storeSubtitle, setStoreSubtitle] = useState(
    "Morango do Amor • Açaí & Burguer Artesanal"
  );
  const [isAcceptingOrders, setIsAcceptingOrders] = useState(true);
  const [themePreset, setThemePreset] = useState("creme-gourmet");
  const [savingStore, setSavingStore] = useState(false);
  const [storeSavedMsg, setStoreSavedMsg] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSavedMsg, setPasswordSavedMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);

  const [editingGroup, setEditingGroup] = useState<CustomizationGroup | null>(null);
  const [groupModalOpen, setGroupModalOpen] = useState(false);

  const [editingTable, setEditingTable] = useState<DiningTable | null>(null);
  const [tableModalOpen, setTableModalOpen] = useState(false);

  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrSelectedTable, setQrSelectedTable] = useState<DiningTable | null>(null);

  const loadAll = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const [cats, prods, grps, tbls] = await Promise.all([
        adminApi.getCategories(),
        adminApi.getProducts(),
        adminApi.getCustomizations(),
        adminApi.getTables(),
      ]);
      setCategories(cats);
      setProducts(prods);
      setGroups(grps);
      setTables(tbls);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao carregar configurações.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      adminApi.getCategories(),
      adminApi.getProducts(),
      adminApi.getCustomizations(),
      adminApi.getTables(),
      publicApi.getStoreSettings().catch(() => null),
    ])
      .then(([cats, prods, grps, tbls, settings]) => {
        if (!active) return;
        setCategories(cats);
        setProducts(prods);
        setGroups(grps);
        setTables(tbls);
        if (settings) {
          setStoreName(settings.storeName);
          setStoreSubtitle(settings.subtitle ?? "");
          setIsAcceptingOrders(settings.isAcceptingOrders);
          setThemePreset(getStoreTheme(settings.themePreset).id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Erro ao carregar configurações.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleProduct = async (product: Product) => {
    try {
      const updated = await adminApi.toggleProductAvailability(product.id);
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao atualizar produto.");
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!window.confirm(`Excluir o produto "${product.name}"?`)) return;
    try {
      await adminApi.deleteProduct(product.id);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao excluir produto.");
    }
  };

  const handleDeleteCategory = async (category: Category) => {
    if (!window.confirm(`Excluir a categoria "${category.name}"?`)) return;
    try {
      await adminApi.deleteCategory(category.id);
      setCategories((prev) => prev.filter((c) => c.id !== category.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao excluir categoria.");
    }
  };

  const handleDeleteGroup = async (group: CustomizationGroup) => {
    if (!window.confirm(`Excluir o grupo "${group.name}"?`)) return;
    try {
      await adminApi.deleteCustomizationGroup(group.id);
      await loadAll(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao excluir grupo.");
    }
  };

  const handleToggleTable = async (table: DiningTable) => {
    try {
      const updated = await adminApi.toggleTable(table.id);
      setTables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao atualizar mesa.");
    }
  };

  const handleDeleteTable = async (table: DiningTable) => {
    if (!window.confirm(`Excluir "${table.name}"?`)) return;
    try {
      await adminApi.deleteTable(table.id);
      setTables((prev) => prev.filter((t) => t.id !== table.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao excluir mesa.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-2xl bg-stone-200/70 p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubTab("produtos")}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition ${
              subTab === "produtos"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <UtensilsCrossed className="w-4 h-4" />
            Produtos ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("categorias")}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition ${
              subTab === "categorias"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Layers className="w-4 h-4" />
            Categorias ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("personalizacoes")}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition ${
              subTab === "personalizacoes"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            Personalizações ({groups.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("mesas")}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition ${
              subTab === "mesas"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <MapPin className="w-4 h-4" />
            Mesas ({tables.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("loja")}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition ${
              subTab === "loja"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Store className="w-4 h-4" />
            Loja &amp; Backup
          </button>
        </div>

        <div>
          {subTab === "produtos" && (
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              className="h-11 px-5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-sm flex items-center gap-2 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Novo Produto
            </button>
          )}
          {subTab === "categorias" && (
            <button
              type="button"
              onClick={() => {
                setEditingCategory(null);
                setCategoryModalOpen(true);
              }}
              className="h-11 px-5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-sm flex items-center gap-2 shadow-sm"
            >
              <FolderPlus className="w-4 h-4" />
              Nova Categoria
            </button>
          )}
          {subTab === "personalizacoes" && (
            <button
              type="button"
              onClick={() => {
                setEditingGroup(null);
                setGroupModalOpen(true);
              }}
              className="h-11 px-5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-sm flex items-center gap-2 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Novo Grupo
            </button>
          )}
          {subTab === "mesas" && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setQrSelectedTable(null);
                  setQrModalOpen(true);
                }}
                className="h-11 px-4 rounded-2xl bg-[#141110] hover:bg-black text-amber-300 font-bold text-sm flex items-center gap-2 shadow-sm"
              >
                <Printer className="w-4 h-4" />
                Imprimir QR Codes
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingTable(null);
                  setTableModalOpen(true);
                }}
                className="h-11 px-5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-sm flex items-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Nova Mesa
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-stone-500">Carregando configurações...</div>
      ) : subTab === "produtos" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {products.map((product) => {
            const margin =
              product.price > 0
                ? Math.round(((product.price - product.costPrice) / product.price) * 100)
                : 0;
            return (
              <div
                key={product.id}
                className="bg-white rounded-3xl border border-stone-200 p-4 flex gap-4 items-start"
              >
                <ProductImage
                  src={product.imageUrl}
                  alt={product.name}
                  className="w-20 h-20 rounded-2xl shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-semibold text-purple-700">
                        {product.categoryName}
                      </span>
                      <h4 className="font-bold text-stone-900">{product.name}</h4>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-stone-900 block">
                        {formatBRL(product.price)}
                      </span>
                      <span className="text-[11px] text-stone-500">
                        Custo {formatBRL(product.costPrice)} ({margin}%)
                      </span>
                    </div>
                  </div>
                  {product.description && (
                    <p className="text-xs text-stone-500 line-clamp-2">{product.description}</p>
                  )}
                  {product.customizationGroups.length > 0 && (
                    <p className="text-xs text-stone-600">
                      Grupos: {product.customizationGroups.map((g) => g.name).join(", ")}
                    </p>
                  )}
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleProduct(product)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        product.isAvailable
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-stone-100 text-stone-600 border-stone-300"
                      }`}
                    >
                      {product.isAvailable ? "Disponível" : "Indisponível"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProduct(product);
                        setProductModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-800 flex items-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(product)}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Excluir
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : subTab === "categorias" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="bg-white rounded-3xl border border-stone-200 p-5 flex items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-stone-900">{cat.name}</h4>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                      cat.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-stone-100 text-stone-500"
                    }`}
                  >
                    {cat.isActive ? "Ativa" : "Oculta"}
                  </span>
                </div>
                {cat.description && (
                  <p className="text-xs text-stone-500 mt-1">{cat.description}</p>
                )}
                <p className="text-xs text-stone-400 mt-1">Ordem: {cat.displayOrder}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingCategory(cat);
                    setCategoryModalOpen(true);
                  }}
                  className="p-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700"
                  aria-label="Editar categoria"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat)}
                  className="p-2.5 rounded-xl text-rose-700 hover:bg-rose-50"
                  aria-label="Excluir categoria"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : subTab === "personalizacoes" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groups.map((grp) => (
            <div
              key={grp.id}
              className="bg-white rounded-3xl border border-stone-200 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-stone-900">{grp.name}</h4>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                        grp.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-stone-100 text-stone-500"
                      }`}
                    >
                      {grp.isActive ? "Ativo" : "Inativo"}
                    </span>
                  </div>
                  {grp.description && (
                    <p className="text-xs text-stone-500 mt-0.5">{grp.description}</p>
                  )}
                  <p className="text-xs text-stone-500 mt-1">
                    {grp.isRequired ? "Obrigatório" : "Opcional"} • Min {grp.minSelections} / Máx{" "}
                    {grp.maxSelections === 0 ? "Ilimitado" : grp.maxSelections}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGroup(grp);
                      setGroupModalOpen(true);
                    }}
                    className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteGroup(grp)}
                    className="p-2 rounded-xl text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {grp.options.map((opt) => (
                  <span
                    key={opt.id}
                    className={`text-xs px-2.5 py-1 rounded-xl border ${
                      opt.isAvailable
                        ? "bg-stone-50 border-stone-200 text-stone-800"
                        : "bg-stone-100 border-stone-200 text-stone-400 line-through"
                    }`}
                  >
                    {opt.name}
                    {opt.priceDelta > 0 ? ` (+${formatBRL(opt.priceDelta)})` : ""}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : subTab === "mesas" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tables.map((tbl) => (
            <div
              key={tbl.id}
              className="bg-white rounded-3xl border border-stone-200 p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-extrabold text-lg text-stone-900">{tbl.name}</h4>
                  <div className="flex items-center gap-2 mt-1">
                    <AreaBadge area={tbl.area} />
                    <span className="text-xs text-stone-500">Número {tbl.number}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleTable(tbl)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    tbl.isActive
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : "bg-stone-100 text-stone-500 border-stone-300"
                  }`}
                >
                  {tbl.isActive ? "Ativa" : "Inativa"}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => {
                    setQrSelectedTable(tbl);
                    setQrModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#141110] hover:bg-black text-amber-300 flex items-center gap-1"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  QR Code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTable(tbl);
                    setTableModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-800 flex items-center gap-1"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTable(tbl)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingStore(true);
              setError(null);
              setStoreSavedMsg(null);
              try {
                const updated = await adminApi.updateStoreSettings({
                  storeName: storeName.trim(),
                  subtitle: storeSubtitle.trim() || null,
                  isAcceptingOrders,
                  themePreset,
                });
                setStoreName(updated.storeName);
                setStoreSubtitle(updated.subtitle ?? "");
                setIsAcceptingOrders(updated.isAcceptingOrders);
                const resolvedTheme = getStoreTheme(updated.themePreset).id;
                setThemePreset(resolvedTheme);
                cacheThemeId(resolvedTheme);
                onStoreNameChanged?.(updated.storeName);
                onThemeChanged?.(resolvedTheme);
                setStoreSavedMsg("Configurações e tema da loja salvos com sucesso.");
              } catch (err) {
                setError(err instanceof ApiError ? err.message : "Erro ao salvar configurações.");
              } finally {
                setSavingStore(false);
              }
            }}
            className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4"
          >
            <div>
              <h3 className="text-lg font-bold text-stone-900">
                Identidade e Atendimento da Loja
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Personalize o nome exibido no cardápio digital e pause ou reative novos pedidos a qualquer momento.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome do estabelecimento *
              </label>
              <input
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Ex.: Mister M"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Subtítulo
              </label>
              <input
                value={storeSubtitle}
                onChange={(e) => setStoreSubtitle(e.target.value)}
                placeholder="Ex.: Lanchonete & Açaíteria"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={isAcceptingOrders}
                onChange={(e) => setIsAcceptingOrders(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-purple-700"
              />
              <span>
                <span className="block text-sm font-semibold text-stone-800">
                  Loja aberta (aceitando novos pedidos)
                </span>
                <span className="block text-xs text-stone-500">
                  Desmarque para pausar temporariamente os pedidos pelo cardápio digital / QR Code.
                </span>
              </span>
            </label>

            <div className="pt-2 space-y-2.5">
              <label className="text-xs font-semibold text-stone-700 flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-purple-700" />
                Tema de cores (Cardápio do cliente e Admin)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STORE_THEMES.map((t) => {
                  const selected = themePreset === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={async () => {
                        setThemePreset(t.id);
                        onThemeChanged?.(t.id);
                        cacheThemeId(t.id);
                        setStoreSavedMsg(null);
                        setError(null);
                        try {
                          const updated = await adminApi.updateStoreSettings({
                            storeName: storeName.trim() || "Mister M Gourmet",
                            subtitle: storeSubtitle.trim() || null,
                            isAcceptingOrders,
                            themePreset: t.id,
                          });
                          const resolved = getStoreTheme(updated.themePreset).id;
                          setThemePreset(resolved);
                          cacheThemeId(resolved);
                          onThemeChanged?.(resolved);
                          setStoreSavedMsg(
                            `Tema "${t.name}" salvo e aplicado no cardápio e no Admin!`
                          );
                        } catch (err) {
                          setError(
                            err instanceof ApiError
                              ? err.message
                              : "Erro ao salvar tema da loja."
                          );
                        }
                      }}
                      className={`text-left p-3 rounded-2xl border-2 transition ${
                        selected
                          ? "border-purple-700 bg-purple-50/70 shadow-xs"
                          : "border-stone-200 hover:border-stone-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-stone-900">
                          {t.name}
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          {t.swatches.map((hex, idx) => (
                            <span
                              key={`${t.id}-${idx}`}
                              className="w-4 h-4 rounded-full border border-stone-300"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 mt-1 leading-snug">
                        {t.description}
                      </p>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-stone-500">
                Ao clicar em um tema, ele já é salvo e aplicado automaticamente no cardápio dos clientes e no Admin.
              </p>
            </div>

            {storeSavedMsg && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                {storeSavedMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={savingStore}
              className="h-11 px-5 rounded-2xl bg-purple-700 hover:bg-purple-800 disabled:opacity-60 text-white text-sm font-bold"
            >
              {savingStore ? "Salvando..." : "Salvar Configurações"}
            </button>
          </form>

          <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-stone-900">
                Backup &amp; Segurança dos Dados
              </h3>
              <p className="text-sm text-stone-600">
                Exporte a qualquer momento uma cópia completa em JSON contendo todos os pedidos, itens, despesas, mesas, categorias, produtos e personalizações cadastradas.
              </p>
              <p className="text-xs text-stone-500">
                Dica: na aba <strong>Histórico</strong> você também pode clicar em <strong>Exportar CSV</strong> para abrir o relatório filtrado direto no Excel ou Google Sheets.
              </p>
            </div>

            <div>
              <button
                type="button"
                disabled={backingUp}
                onClick={async () => {
                  setBackingUp(true);
                  setError(null);
                  try {
                    await adminApi.downloadBackupJson();
                  } catch (err) {
                    setError(err instanceof ApiError ? err.message : "Erro ao gerar backup.");
                  } finally {
                    setBackingUp(false);
                  }
                }}
                className="h-12 px-5 rounded-2xl bg-stone-900 hover:bg-stone-950 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                {backingUp ? "Gerando arquivo..." : "Baixar Backup Completo (JSON)"}
              </button>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPasswordError(null);
              setPasswordSavedMsg(null);

              if (!currentPassword) {
                setPasswordError("Informe a senha atual.");
                return;
              }
              if (newPassword.trim().length === 0 || newPassword.length < 6) {
                setPasswordError("A nova senha deve ter pelo menos 6 caracteres.");
                return;
              }
              if (newPassword !== confirmPassword) {
                setPasswordError("A confirmação da nova senha não confere.");
                return;
              }

              setSavingPassword(true);
              try {
                await authApi.changePassword(currentPassword, newPassword);
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
                setShowPasswords(false);
                setPasswordSavedMsg(
                  "Senha administrativa alterada com sucesso! Use a nova senha no próximo login."
                );
              } catch (err) {
                setPasswordError(
                  err instanceof ApiError ? err.message : "Erro ao alterar a senha."
                );
              } finally {
                setSavingPassword(false);
              }
            }}
            className="lg:col-span-2 bg-white rounded-3xl border border-stone-200 p-6 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-purple-700" />
                  Segurança • Alterar Senha do Admin
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Troque a senha de acesso ao painel administrativo diretamente por aqui, sem precisar mexer em configurações de servidor.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 inline-flex items-center gap-1.5"
              >
                {showPasswords ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    Ocultar senhas
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    Mostrar senhas
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Senha atual *
                </label>
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Digite a senha atual"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nova senha * (mín. 6 caracteres)
                </label>
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  minLength={6}
                  maxLength={100}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Digite a nova senha"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Confirmar nova senha *
                </label>
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  minLength={6}
                  maxLength={100}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Repita a nova senha"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {passwordError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                {passwordError}
              </div>
            )}

            {passwordSavedMsg && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                {passwordSavedMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={savingPassword}
              className="h-11 px-5 rounded-2xl bg-purple-700 hover:bg-purple-800 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              {savingPassword ? "Alterando senha..." : "Atualizar Senha do Admin"}
            </button>
          </form>
        </div>
      )}

      {categoryModalOpen && (
        <CategoryFormModal
          initial={editingCategory}
          onClose={() => setCategoryModalOpen(false)}
          onSaved={async () => {
            setCategoryModalOpen(false);
            await loadAll(false);
          }}
        />
      )}

      {productModalOpen && (
        <ProductFormModal
          initial={editingProduct}
          categories={categories}
          groups={groups}
          onClose={() => setProductModalOpen(false)}
          onSaved={async () => {
            setProductModalOpen(false);
            await loadAll(false);
          }}
        />
      )}

      {groupModalOpen && (
        <CustomizationGroupModal
          initial={editingGroup}
          onClose={() => setGroupModalOpen(false)}
          onSaved={async () => {
            setGroupModalOpen(false);
            await loadAll(false);
          }}
        />
      )}

      {tableModalOpen && (
        <TableFormModal
          initial={editingTable}
          nextSuggestedNumber={(tables.at(-1)?.number ?? 0) + 1}
          onClose={() => setTableModalOpen(false)}
          onSaved={async () => {
            setTableModalOpen(false);
            await loadAll(false);
          }}
        />
      )}

      {qrModalOpen && (
        <TableQrModal
          tables={tables}
          selectedTable={qrSelectedTable}
          storeName={storeName}
          onClose={() => setQrModalOpen(false)}
        />
      )}
    </div>
  );
}

function TableFormModal({
  initial,
  nextSuggestedNumber,
  onClose,
  onSaved,
}: {
  initial: DiningTable | null;
  nextSuggestedNumber: number;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [number, setNumber] = useState(initial?.number ?? nextSuggestedNumber);
  const [name, setName] = useState(
    initial?.name ?? `Mesa ${String(nextSuggestedNumber).padStart(2, "0")}`
  );
  const [area, setArea] = useState<TableArea>(initial?.area ?? "Interna");
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: UpsertTablePayload = {
      number: Number(number),
      name: name.trim() || `Mesa ${String(number).padStart(2, "0")}`,
      area,
      isActive,
    };
    try {
      if (initial) {
        await adminApi.updateTable(initial.id, payload);
      } else {
        await adminApi.createTable(payload);
      }
      await onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao salvar mesa.");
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
          <h3 className="text-lg font-bold">{initial ? "Editar Mesa" : "Nova Mesa"}</h3>
          <button type="button" onClick={onClose} className="p-2 text-stone-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Número *
            </label>
            <input
              required
              type="number"
              min="1"
              value={number}
              onChange={(e) => {
                const val = Number(e.target.value);
                setNumber(val);
                if (!initial) {
                  setName(`Mesa ${String(val).padStart(2, "0")}`);
                }
              }}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Área *
            </label>
            <select
              value={area}
              onChange={(e) => setArea(e.target.value as TableArea)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm bg-white"
            >
              <option value="Interna">Interna</option>
              <option value="Externa">Externa</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Nome exibido
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
        </div>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="w-4 h-4 accent-purple-700"
          />
          Mesa ativa para pedidos
        </label>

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
            className="px-5 py-2.5 rounded-xl bg-purple-700 text-white text-sm font-bold"
          >
            {saving ? "Salvando..." : "Salvar Mesa"}
          </button>
        </div>
      </form>
    </div>
  );
}

function CategoryFormModal({
  initial,
  onClose,
  onSaved,
}: {
  initial: Category | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [displayOrder, setDisplayOrder] = useState(initial?.displayOrder ?? 1);
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: UpsertCategoryPayload = {
      name: name.trim(),
      description: description.trim() || null,
      displayOrder: Number(displayOrder) || 0,
      isActive,
    };
    try {
      if (initial) {
        await adminApi.updateCategory(initial.id, payload);
      } else {
        await adminApi.createCategory(payload);
      }
      await onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao salvar categoria.");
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
          <h3 className="text-lg font-bold">
            {initial ? "Editar Categoria" : "Nova Categoria"}
          </h3>
          <button type="button" onClick={onClose} className="p-2 text-stone-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">Nome *</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">Descrição</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 items-center">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Ordem</label>
            <input
              type="number"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(Number(e.target.value))}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 pt-5 text-sm font-medium">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 accent-purple-700"
            />
            Categoria ativa
          </label>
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
            className="px-5 py-2.5 rounded-xl bg-purple-700 text-white text-sm font-bold"
          >
            {saving ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </div>
  );
}

function ProductFormModal({
  initial,
  categories,
  groups,
  onClose,
  onSaved,
}: {
  initial: Product | null;
  categories: Category[];
  groups: CustomizationGroup[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [categoryId, setCategoryId] = useState(
    initial?.categoryId ?? categories[0]?.id ?? ""
  );
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "0");
  const [costPrice, setCostPrice] = useState(initial ? String(initial.costPrice) : "0");
  const [imageUrl, setImageUrl] = useState(
    initial?.imageUrl ?? "/images/products/acai.svg"
  );
  const [displayOrder, setDisplayOrder] = useState(initial?.displayOrder ?? 1);
  const [isAvailable, setIsAvailable] = useState(initial?.isAvailable ?? true);
  const [selectedGroups, setSelectedGroups] = useState<string[]>(
    initial?.customizationGroups.map((g) => g.id) ?? []
  );
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingImage(true);
    setUploadSuccessMsg(null);
    setError(null);
    try {
      const compressed = await compressProductImage(file);
      const res = await adminApi.uploadProductImage(compressed);
      setImageUrl(res.url);
      setUploadSuccessMsg("Foto enviada! Clique em Salvar Produto para confirmar.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao enviar imagem.");
    } finally {
      setUploadingImage(false);
    }
  };

  const toggleGroup = (id: string) => {
    setSelectedGroups((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: UpsertProductPayload = {
      categoryId,
      name: name.trim(),
      description: description.trim() || null,
      price: Number(price.replace(",", ".")) || 0,
      costPrice: Number(costPrice.replace(",", ".")) || 0,
      imageUrl: imageUrl.trim() || null,
      isAvailable,
      displayOrder: Number(displayOrder) || 0,
      customizationGroupIds: selectedGroups,
    };

    try {
      if (initial) {
        await adminApi.updateProduct(initial.id, payload);
      } else {
        await adminApi.createProduct(payload);
      }
      await onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao salvar produto.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="p-5 border-b border-stone-100 flex items-center justify-between">
          <h3 className="text-lg font-bold">
            {initial ? "Editar Produto" : "Novo Produto"}
          </h3>
          <button type="button" onClick={onClose} className="p-2 text-stone-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Categoria *
            </label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Preço de Venda (R$) *
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Custo Unitário (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Nome do produto *
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Descrição
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-2">
              Foto do produto
            </label>

            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5 space-y-3">
              <div className="flex items-center gap-3.5">
                <ProductImage
                  src={imageUrl.trim() || null}
                  alt={name || "Pré-visualização"}
                  className="w-20 h-20 rounded-2xl border border-stone-200 shrink-0"
                />

                <div className="flex-1 min-w-0 space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleImageFileSelected}
                    className="hidden"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      {uploadingImage ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Enviando foto...
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          Enviar foto do celular / PC
                        </>
                      )}
                    </button>
                    {imageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setImageUrl("");
                          setUploadSuccessMsg(null);
                        }}
                        className="px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-500 flex items-center gap-1">
                    <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                    JPG, PNG ou WebP (otimizada automaticamente antes do envio).
                  </p>
                </div>
              </div>

              {uploadSuccessMsg && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800">
                  {uploadSuccessMsg}
                </div>
              )}

              <div>
                <p className="text-[11px] font-semibold text-stone-600 mb-1.5">
                  Ou escolha um ícone pronto / cole uma URL:
                </p>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {PRESET_IMAGES.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setImageUrl(preset.url);
                        setUploadSuccessMsg(null);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs border ${
                        imageUrl === preset.url
                          ? "bg-purple-50 border-purple-500 text-purple-900 font-semibold"
                          : "bg-white border-stone-200 text-stone-600"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  value={imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    setUploadSuccessMsg(null);
                  }}
                  placeholder="/images/products/acai.svg ou https://..."
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Ordem</label>
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 pt-5 text-sm font-medium">
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="w-4 h-4 accent-purple-700"
              />
              Disponível no cardápio
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-2">
              Grupos de personalização vinculados
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {groups.map((grp) => {
                const checked = selectedGroups.includes(grp.id);
                return (
                  <label
                    key={grp.id}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-sm cursor-pointer ${
                      checked
                        ? "bg-purple-50 border-purple-400 text-purple-950 font-medium"
                        : "bg-white border-stone-200"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleGroup(grp.id)}
                      className="w-4 h-4 accent-purple-700"
                    />
                    <span className="truncate">{grp.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {error && <p className="text-sm text-rose-700">{error}</p>}
        </div>

        <div className="p-5 border-t border-stone-100 bg-stone-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-stone-300 bg-white text-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-purple-700 text-white text-sm font-bold"
          >
            {saving ? "Salvando..." : "Salvar Produto"}
          </button>
        </div>
      </form>
    </div>
  );
}

function CustomizationGroupModal({
  initial,
  onClose,
  onSaved,
}: {
  initial: CustomizationGroup | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [isRequired, setIsRequired] = useState(initial?.isRequired ?? false);
  const [minSelections, setMinSelections] = useState(initial?.minSelections ?? 0);
  const [maxSelections, setMaxSelections] = useState(initial?.maxSelections ?? 1);
  const [displayOrder, setDisplayOrder] = useState(initial?.displayOrder ?? 1);
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [options, setOptions] = useState<
    { id?: string | null; name: string; priceDelta: string; isAvailable: boolean }[]
  >(
    initial?.options.map((o) => ({
      id: o.id,
      name: o.name,
      priceDelta: String(o.priceDelta),
      isAvailable: o.isAvailable,
    })) ?? [{ name: "", priceDelta: "0", isAvailable: true }]
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addOptionRow = () => {
    setOptions((prev) => [...prev, { name: "", priceDelta: "0", isAvailable: true }]);
  };

  const removeOptionRow = (index: number) => {
    setOptions((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const payload: UpsertCustomizationGroupPayload = {
      name: name.trim(),
      description: description.trim() || null,
      isRequired,
      minSelections: Number(minSelections) || 0,
      maxSelections: Number(maxSelections) || 0,
      displayOrder: Number(displayOrder) || 0,
      isActive,
      options: options.map((opt, idx) => ({
        id: opt.id ?? null,
        name: opt.name.trim(),
        priceDelta: Number(opt.priceDelta.replace(",", ".")) || 0,
        isAvailable: opt.isAvailable,
        displayOrder: idx + 1,
      })),
    };

    try {
      if (initial) {
        await adminApi.updateCustomizationGroup(initial.id, payload);
      } else {
        await adminApi.createCustomizationGroup(payload);
      }
      await onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao salvar grupo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="p-5 border-b border-stone-100 flex items-center justify-between">
          <h3 className="text-lg font-bold">
            {initial ? "Editar Grupo de Personalização" : "Novo Grupo de Personalização"}
          </h3>
          <button type="button" onClick={onClose} className="p-2 text-stone-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Nome *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Granola, Calda, Adicionais"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Ordem</label>
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Descrição</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-center">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Mínimo</label>
              <input
                type="number"
                min="0"
                value={minSelections}
                onChange={(e) => setMinSelections(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Máximo (0=livre)
              </label>
              <input
                type="number"
                min="0"
                value={maxSelections}
                onChange={(e) => setMaxSelections(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 pt-4 text-xs font-semibold">
              <input
                type="checkbox"
                checked={isRequired}
                onChange={(e) => setIsRequired(e.target.checked)}
                className="w-4 h-4 accent-purple-700"
              />
              Obrigatório
            </label>
            <label className="flex items-center gap-2 pt-4 text-xs font-semibold">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-purple-700"
              />
              Ativo
            </label>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                Opções
              </label>
              <button
                type="button"
                onClick={addOptionRow}
                className="text-xs font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar opção
              </button>
            </div>

            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  required
                  value={opt.name}
                  onChange={(e) =>
                    setOptions((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                    )
                  }
                  placeholder="Nome da opção"
                  className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={opt.priceDelta}
                  onChange={(e) =>
                    setOptions((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, priceDelta: e.target.value } : row
                      )
                    )
                  }
                  placeholder="+R$"
                  className="w-24 rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
                <label className="flex items-center gap-1 text-xs">
                  <input
                    type="checkbox"
                    checked={opt.isAvailable}
                    onChange={(e) =>
                      setOptions((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, isAvailable: e.target.checked } : row
                        )
                      )
                    }
                    className="w-4 h-4 accent-purple-700"
                  />
                  Disp.
                </label>
                {options.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeOptionRow(idx)}
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {error && <p className="text-sm text-rose-700">{error}</p>}
        </div>

        <div className="p-5 border-t border-stone-100 bg-stone-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-stone-300 bg-white text-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-purple-700 text-white text-sm font-bold"
          >
            {saving ? "Salvando..." : "Salvar Grupo"}
          </button>
        </div>
      </form>
    </div>
  );
}
