"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer, QrCode, X } from "lucide-react";
import { DiningTable } from "@/types/orderflow";
import { AreaBadge } from "@/components/StatusBadge";

interface TableQrModalProps {
  tables: DiningTable[];
  selectedTable: DiningTable | null; // null = all active tables
  storeName: string;
  onClose: () => void;
}

interface GeneratedQr {
  table: DiningTable;
  url: string;
  dataUrl: string;
}

export function TableQrModal({
  tables,
  selectedTable,
  storeName,
  onClose,
}: TableQrModalProps) {
  const [items, setItems] = useState<GeneratedQr[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const targetTables = selectedTable
      ? [selectedTable]
      : tables.filter((t) => t.isActive);

    Promise.all(
      targetTables.map(async (table) => {
        const url = `${origin}/cliente?mesa=${table.number}`;
        const dataUrl = await QRCode.toDataURL(url, {
          width: 440,
          margin: 2,
          color: {
            dark: "#141110",
            light: "#FFFFFF",
          },
        });
        return { table, url, dataUrl };
      })
    )
      .then((generated) => {
        if (active) setItems(generated);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tables, selectedTable]);

  const handleDownloadSingle = (item: GeneratedQr) => {
    const link = document.createElement("a");
    link.href = item.dataUrl;
    link.download = `qrcode-mesa-${String(item.table.number).padStart(2, "0")}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handlePrintAll = () => {
    const win = window.open("", "_blank", "width=960,height=720");
    if (!win) return;

    const logoUrl = `${window.location.origin}/images/mister-m-logo.png`;
    const cardsHtml = items
      .map(
        (item) => `
      <div class="qr-card">
        <div class="qr-head">
          <img class="qr-logo" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(storeName)}" />
          <div>
            <div class="qr-store">${escapeHtml(storeName)}</div>
            <div class="qr-sub">Cardápio Digital</div>
          </div>
        </div>
        <div class="qr-table">${escapeHtml(item.table.name)}</div>
        <div class="qr-area">Área ${escapeHtml(item.table.area)}</div>
        <img class="qr-code" src="${item.dataUrl}" alt="${escapeHtml(item.table.name)}" />
        <div class="qr-cta">Aponte a câmera do celular para fazer seu pedido</div>
        <div class="qr-url">${escapeHtml(item.url)}</div>
      </div>`
      )
      .join("");

    win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>QR Codes das Mesas — ${escapeHtml(storeName)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; font-family: "Segoe UI", Arial, sans-serif; }
    body { margin: 0; background: #fff; color: #141110; }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 14px;
    }
    .qr-card {
      border: 2px solid #141110;
      border-radius: 18px;
      padding: 16px;
      text-align: center;
      page-break-inside: avoid;
      background: #FAF7F2;
    }
    .qr-head {
      background: #141110;
      color: #FACC15;
      border-radius: 12px;
      padding: 8px 12px;
      margin-bottom: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      text-align: left;
    }
    .qr-logo { width: 38px; height: 38px; border-radius: 9999px; object-fit: cover; flex-shrink: 0; border: 1px solid rgba(250, 204, 21, 0.4); }
    .qr-store { font-weight: 900; font-size: 16px; }
    .qr-sub { font-size: 11px; color: #E7E5E4; }
    .qr-table { font-weight: 900; font-size: 24px; margin-top: 4px; }
    .qr-area { font-size: 12px; font-weight: 700; color: #B45309; margin-bottom: 8px; }
    .qr-card img.qr-code { width: 175px; height: 175px; border-radius: 12px; border: 1px solid #E7E5E4; background: #fff; padding: 6px; }
    .qr-cta { font-size: 12px; font-weight: 700; margin-top: 8px; }
    .qr-url { font-size: 9px; color: #78716C; margin-top: 4px; word-break: break-all; }
  </style>
</head>
<body>
  <div class="grid">${cardsHtml}</div>
  <script>
    window.onload = () => { window.print(); };
  </script>
</body>
</html>`);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-stone-200">
        <div className="p-5 border-b border-stone-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#141110] text-amber-300 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-stone-900">
                {selectedTable
                  ? `QR Code • ${selectedTable.name}`
                  : "QR Codes das Mesas Ativas"}
              </h3>
              <p className="text-xs text-stone-500">
                O cliente escaneia e abre o cardápio já travado na mesa correspondente.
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

        <div className="flex-1 min-h-0 overflow-y-auto p-5">
          {loading ? (
            <div className="text-center py-12 text-stone-500">
              Gerando QR Codes...
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-12 text-stone-500">
              Nenhuma mesa ativa encontrada.
            </div>
          ) : (
            <div
              className={`grid gap-4 ${
                items.length === 1 ? "grid-cols-1 max-w-sm mx-auto" : "grid-cols-1 sm:grid-cols-2"
              }`}
            >
              {items.map((item) => (
                <div
                  key={item.table.id}
                  className="rounded-3xl border-2 border-[#141110] bg-[#FAF7F2] p-5 text-center space-y-3"
                >
                  <div className="rounded-2xl bg-[#141110] text-amber-300 px-3 py-2 flex items-center justify-center gap-2.5 text-left">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/mister-m-logo.png"
                      alt={storeName}
                      className="w-9 h-9 rounded-full object-cover border border-amber-400/40 shrink-0"
                    />
                    <div>
                      <p className="font-extrabold text-sm leading-tight">{storeName}</p>
                      <p className="text-[11px] text-stone-300">Cardápio Digital</p>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-2xl font-extrabold text-stone-900">
                      {item.table.name}
                    </h4>
                    <div className="mt-1">
                      <AreaBadge area={item.table.area} />
                    </div>
                  </div>

                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.dataUrl}
                    alt={`QR Code ${item.table.name}`}
                    className="w-48 h-48 mx-auto rounded-2xl border border-stone-200 bg-white p-2"
                  />

                  <p className="text-xs font-semibold text-stone-700">
                    Aponte a câmera do celular para fazer seu pedido
                  </p>
                  <p className="text-[11px] font-mono text-stone-500 break-all">
                    {item.url}
                  </p>

                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(item)}
                    className="w-full h-10 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-xs font-bold text-stone-800 inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    Baixar PNG
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 border-t border-stone-100 bg-stone-50 flex flex-wrap justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-5 rounded-2xl border border-stone-300 bg-white text-sm font-semibold text-stone-700"
          >
            Fechar
          </button>
          {items.length > 0 && (
            <button
              type="button"
              onClick={handlePrintAll}
              className="h-11 px-5 rounded-2xl bg-[#141110] hover:bg-black text-amber-300 text-sm font-bold inline-flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              {items.length === 1
                ? "Imprimir Plaquinha"
                : "Imprimir Todas as Plaquinhas"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
