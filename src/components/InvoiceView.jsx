import React, { useState } from 'react';
import {
  Printer,
  Truck,
  Phone,
  MapPin,
  CreditCard,
  CheckCircle2,
  Package,
  Calendar,
  FileText,
  Landmark,
  Copy,
  Check,
  QrCode,
  Send,
} from 'lucide-react';
import {
  PAYMENT_STATUS_META,
  formatKHR,
  formatKhmerDate,
  formatUSD,
  ORDER_STATUS_META,
} from '../utils/format';

export function InvoiceView({
  order,
  onPrint,
  compact = false,
  actionSlot = null,
  invoiceStyleId = '',
}) {
  const [copiedAcc, setCopiedAcc] = useState(false);

  if (!order) return null;
  const activeStyleId =
    invoiceStyleId || order.shopSnapshot?.invoiceStyleId || 'modern_classic';
  const isKhmerInv = activeStyleId === 'khmer_heritage';
  const isThermal = activeStyleId === 'thermal_pos';
  const isMinimal = activeStyleId === 'minimal_bw';
  const isLuxury = activeStyleId === 'luxury_vip';
  const isSoft = activeStyleId === 'soft_boutique';

  const statusMeta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending;
  const paymentMeta =
    PAYMENT_STATUS_META[order.paymentStatus] ||
    (order.sentToCustomer
      ? PAYMENT_STATUS_META.awaiting_payment
      : PAYMENT_STATUS_META.unpaid);

  const handlePrint = () => {
    if (onPrint) {
      onPrint();
    } else {
      window.print();
    }
  };

  const handleCopyAccount = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAcc(true);
      setTimeout(() => setCopiedAcc(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className={`print-only-area bg-white overflow-hidden ${
        isThermal
          ? 'max-w-md mx-auto rounded-xl border-2 border-dashed border-stone-400 shadow-sm font-mono'
          : isKhmerInv
            ? 'rounded-2xl border-2 border-[#D4AF37]/80 shadow-sm'
            : isMinimal
              ? 'rounded-none border border-stone-800'
              : isLuxury
                ? 'rounded-2xl border border-amber-400/60 shadow-md'
                : 'rounded-2xl border border-stone-200 shadow-sm'
      }`}
    >
      {/* Top decorative strip (hidden on minimal/thermal/dark/khmer banner styles) */}
      {!isThermal && !isMinimal && !isKhmerInv && !isLuxury && (
        <div className="h-2 w-full khmer-border-strip" />
      )}

      {/* Custom Header Banner for Khmer Heritage or Luxury VIP */}
      {(isKhmerInv || isLuxury) && (
        <div
          style={
            isKhmerInv
              ? {
                  backgroundImage:
                    'linear-gradient(135deg, #450A0F 0%, #7C151E 60%, #9A6B16 100%)',
                }
              : {
                  backgroundImage:
                    'linear-gradient(135deg, #09090B 0%, #18181B 60%, #78350F 100%)',
                }
          }
          className={`px-5 py-4 text-white flex flex-col sm:flex-row print:flex-row sm:items-center print:items-center justify-between gap-3 ${
            isKhmerInv ? 'border-b-2 border-[#D4AF37]' : 'border-b border-amber-500/40'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={order.shopSnapshot?.logo || '/app-logo.png'}
              alt={order.shopSnapshot?.name || 'ហាងខ្មែរ'}
              className="w-12 h-12 rounded-xl object-cover border border-amber-300/70 bg-white shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                {isKhmerInv
                  ? '✦ វិក្កយបត្រហាងកូនខ្មែរ (AUTO INVOICE) ✦'
                  : 'VIP AUTO INVOICE'}
              </div>
              <h2 className="text-lg font-extrabold text-white truncate">
                {order.shopSnapshot?.name || 'ហាងខ្មែរ'}
              </h2>
              <p className="text-[11px] text-amber-100/85 truncate">
                {order.shopSnapshot?.address || ''}
                {order.shopSnapshot?.phone ? ` · Tel: ${order.shopSnapshot.phone}` : ''}
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right print:text-right shrink-0">
            <div className="text-[10px] text-amber-200/80 uppercase font-bold">
              INVOICE NO.
            </div>
            <div className="text-lg font-extrabold text-amber-300 font-mono">
              {order.invoiceNumber}
            </div>
            <div className="text-[11px] text-white/80">
              {formatKhmerDate(order.createdAt)}
            </div>
          </div>
        </div>
      )}

      <div className={compact ? 'p-4 sm:p-5' : isThermal ? 'p-4 sm:p-5' : 'p-5 sm:p-7 print:p-5'}>
        {/* Standard / Thermal / Minimal / Soft Invoice Header */}
        {!isKhmerInv && !isLuxury && (
          <div
            className={`pb-4 border-b border-dashed border-stone-300 ${
              isThermal
                ? 'text-center space-y-2'
                : isSoft
                  ? 'flex flex-col sm:flex-row print:flex-row sm:items-start print:items-start justify-between gap-4 bg-[var(--brand-soft)] -mx-5 sm:-mx-7 print:-mx-5 -mt-5 sm:-mt-7 print:-mt-5 px-5 sm:px-7 print:px-5 pt-5 mb-4 border-b border-[var(--brand-soft-border)]'
                  : 'flex flex-col sm:flex-row print:flex-row sm:items-start print:items-start justify-between gap-4'
            }`}
          >
            <div
              className={`flex ${
                isThermal ? 'flex-col items-center' : 'items-start gap-3 flex-1 min-w-0'
              }`}
            >
              <img
                src={order.shopSnapshot?.logo || '/app-logo.png'}
                alt={order.shopSnapshot?.name || 'ហាងខ្មែរ'}
                className={`${
                  isThermal ? 'w-12 h-12 mb-1' : 'w-14 h-14'
                } rounded-2xl object-cover border border-stone-200 shadow-xs shrink-0 bg-white`}
              />
              <div className="min-w-0">
                {!isThermal && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold mb-1.5 ${
                      isMinimal
                        ? 'bg-white border border-stone-800 text-stone-900'
                        : 'bg-[var(--brand-soft)] border border-[var(--brand-soft-border)] text-[var(--brand-primary)]'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    វិក្កយបត្រស្វ័យប្រវត្តិ (AUTO INVOICE)
                  </div>
                )}
                <h2 className="text-lg sm:text-xl print:text-xl font-extrabold text-stone-900 leading-snug">
                  {order.shopSnapshot?.name || 'ហាងកូនខ្មែរ · HANG KON KHMER'}
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  {order.shopSnapshot?.address || 'រាជធានីភ្នំពេញ ព្រះរាជាណាចក្រកម្ពុជា'}
                  {order.shopSnapshot?.phone ? ` · Tel: ${order.shopSnapshot.phone}` : ''}
                </p>
              </div>
            </div>

            <div
              className={`${
                isThermal ? 'text-center pt-1' : 'text-left sm:text-right print:text-right shrink-0'
              }`}
            >
              <div className="text-[11px] uppercase tracking-wider text-stone-400 font-bold">
                លេខវិក្កយបត្រ / Invoice No.
              </div>
              <div
                className={`text-lg sm:text-xl print:text-lg font-extrabold font-mono ${
                  isMinimal || isThermal
                    ? 'text-stone-900'
                    : 'text-[var(--brand-primary)]'
                }`}
              >
                {order.invoiceNumber}
              </div>
              <div
                className={`flex items-center gap-1.5 text-xs text-stone-500 mt-0.5 ${
                  isThermal ? 'justify-center' : 'sm:justify-end print:justify-end'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{formatKhmerDate(order.createdAt)}</span>
              </div>
              <div className="mt-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.color}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                  {statusMeta.label}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Customer & Delivery Info Grid (Side-by-side on Print & Desktop) */}
        <div
          className={`grid gap-3.5 py-4 border-b border-stone-200 ${
            isThermal ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 print:grid-cols-2'
          }`}
        >
          {/* Customer Box */}
          <div
            className={`rounded-xl p-3.5 flex flex-col justify-between ${
              isMinimal || isThermal
                ? 'bg-white border border-stone-300'
                : 'bg-stone-50 border border-stone-200/80'
            }`}
          >
            <div>
              <div className="text-[11px] font-bold text-stone-400 uppercase mb-1.5">
                ព័ត៌មានអតិថិជន (Customer)
              </div>
              <div className="font-extrabold text-stone-900 text-sm">
                {order.customer?.name}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-stone-700 mt-1">
                <Phone className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
                <span className="font-semibold">{order.customer?.phone}</span>
              </div>
              <div className="flex items-start gap-1.5 text-xs text-stone-600 mt-1">
                <MapPin className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                <span>
                  {order.customer?.province ? `[${order.customer.province}] ` : ''}
                  {order.customer?.address}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-stone-600 mt-2.5 pt-2 border-t border-stone-200/80">
              <CreditCard className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>
                ទូទាត់: <strong className="text-stone-800">{order.paymentMethod}</strong>
              </span>
            </div>
          </div>

          {/* Delivery Box */}
          <div
            className={`rounded-xl p-3.5 flex flex-col justify-between ${
              isMinimal || isThermal
                ? 'bg-white border border-stone-300'
                : 'bg-[var(--brand-soft)] border border-[var(--brand-soft-border)]'
            }`}
          >
            <div>
              <div className="text-[11px] font-bold text-[var(--brand-primary)] uppercase mb-1.5 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" />
                ព័ត៌មានដឹកជញ្ជូន (Delivery)
              </div>
              <div className="font-extrabold text-stone-900 text-sm">
                {order.delivery?.methodName}
              </div>
              <div className="text-xs text-stone-600 mt-1">
                រយៈពេលប៉ាន់ស្មាន: <strong>{order.delivery?.estimatedTime}</strong>
              </div>
              {order.delivery?.freeShippingApplied && (
                <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full mt-1.5">
                  <CheckCircle2 className="w-3 h-3" />
                  ដឹកជញ្ជូនឥតគិតថ្លៃ
                </div>
              )}
              {order.delivery?.note && (
                <div className="mt-2 text-xs bg-white/90 rounded-lg px-2.5 py-1.5 border border-[var(--brand-soft-border)] text-stone-700">
                  <span className="font-semibold text-stone-500">កំណត់ចំណាំ: </span>
                  {order.delivery.note}
                </div>
              )}
              {order.delivery?.driverInfo && (
                <div className="mt-2 text-xs bg-emerald-50 rounded-lg px-2.5 py-1.5 border border-emerald-200 text-emerald-800 font-medium">
                  អ្នកដឹក / លេខតាមដាន: {order.delivery.driverInfo}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Itemized Products Table */}
        <div className="py-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-[var(--brand-primary)]" />
              បញ្ជីមុខទំនិញដែលបានកម្មង់ ({order.items?.length || 0} មុខ)
            </h3>
          </div>

          <div
            className={`overflow-x-auto rounded-xl border ${
              isMinimal || isThermal ? 'border-stone-400' : 'border-stone-200'
            }`}
          >
            <table className="w-full text-sm text-left">
              <thead
                className={`text-xs font-bold ${
                  isKhmerInv
                    ? 'bg-[#FDF6E9] text-[#7C151E] border-b border-[#E4C580]'
                    : isLuxury
                      ? 'bg-stone-900 text-amber-300'
                      : isMinimal || isThermal
                        ? 'bg-white text-stone-900 border-b border-stone-400'
                        : 'bg-stone-100/90 text-stone-600'
                }`}
              >
                <tr>
                  <th className="py-2.5 px-3 w-10 text-center">ល.រ</th>
                  <th className="py-2.5 px-3">ឈ្មោះទំនិញ & ជម្រើស</th>
                  <th className="py-2.5 px-3 text-right">តម្លៃរាយ</th>
                  <th className="py-2.5 px-3 text-center">ចំនួន</th>
                  <th className="py-2.5 px-3 text-right">សរុប</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(order.items || []).map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`} className="hover:bg-stone-50/60">
                    <td className="py-3 px-3 text-center text-stone-500 font-medium">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.title}
                            className="w-10 h-10 rounded-lg object-cover border border-stone-200 shrink-0"
                          />
                        )}
                        <div>
                          <div className="font-semibold text-stone-900 leading-snug">
                            {item.title}
                          </div>
                          <div className="text-xs text-stone-500 mt-0.5">
                            ជម្រើស: <span className="text-stone-700 font-medium">{item.variant}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-medium text-stone-700">
                      {formatUSD(item.unitPrice)}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-stone-900">
                      ×{item.quantity}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-stone-900">
                      {formatUSD(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals Footer */}
        <div className="flex flex-col sm:flex-row print:flex-row sm:items-end print:items-end justify-between gap-4 pt-4 border-t border-dashed border-stone-300">
          <div className="text-xs text-stone-500 space-y-1">
            <p className="font-semibold text-stone-700">
              សូមអរគុណសម្រាប់ការគាំទ្រផលិតផល និងសេវាកម្មរបស់ហាងយើងខ្ញុំ!
            </p>
            <p>អត្រាប្តូរប្រាក់: 1 USD = 4,000 ៛</p>
          </div>

          <div className="w-full sm:w-72 print:w-72 bg-stone-50 rounded-xl p-3.5 border border-stone-200 space-y-1.5 shrink-0">
            <div className="flex justify-between text-sm text-stone-600">
              <span>សរុបទំនិញ (Subtotal):</span>
              <span className="font-semibold text-stone-900">{formatUSD(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-stone-600">
              <span>ថ្លៃដឹកជញ្ជូន (Delivery):</span>
              <span className="font-semibold text-stone-900">
                {order.deliveryFee === 0 ? (
                  <span className="text-emerald-600 font-bold">ឥតគិតថ្លៃ ($0.00)</span>
                ) : (
                  formatUSD(order.deliveryFee)
                )}
              </span>
            </div>
            <div className="pt-2 border-t border-stone-200 flex justify-between items-baseline">
              <span className="font-bold text-stone-900">សរុបត្រូវបង់:</span>
              <div className="text-right">
                <div className="text-xl font-extrabold text-[var(--brand-primary)]">
                  {formatUSD(order.grandTotal)}
                </div>
                <div className="text-xs font-bold text-stone-500">
                  ({formatKHR(order.grandTotal)})
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Attached Seller Bank Account / KHQR Box (shown once sent or attached) */}
        {order.bankInfo && (
          <div className="mt-5 rounded-2xl border-2 border-amber-300/80 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/60 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-amber-200/70">
              <div className="flex items-center gap-2 font-extrabold text-stone-900 text-sm">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                  <Landmark className="w-4 h-4" />
                </div>
                <div>
                  <div>ព័ត៌មានកុងធនាគារសម្រាប់បាញ់ប្រាក់ (Bank / KHQR)</div>
                  {order.sentAt && (
                    <div className="text-[11px] font-medium text-stone-500">
                      បានផ្ញើទៅអតិថិជននៅ {formatKhmerDate(order.sentAt)}
                    </div>
                  )}
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${paymentMeta.color}`}
              >
                {paymentMeta.label}
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-7 space-y-2 text-sm">
                {order.bankInfo.bankName && (
                  <div className="flex items-center justify-between bg-white rounded-xl px-3 py-2 border border-amber-200/60">
                    <span className="text-xs text-stone-500">ធនាគារ (Bank):</span>
                    <span className="font-extrabold text-stone-900">
                      {order.bankInfo.bankName}
                    </span>
                  </div>
                )}
                {order.bankInfo.accountName && (
                  <div className="flex items-center justify-between bg-white rounded-xl px-3 py-2 border border-amber-200/60">
                    <span className="text-xs text-stone-500">ឈ្មោះគណនី:</span>
                    <span className="font-extrabold text-stone-900">
                      {order.bankInfo.accountName}
                    </span>
                  </div>
                )}
                {order.bankInfo.accountNumber && (
                  <div className="flex items-center justify-between bg-white rounded-xl px-3 py-2 border border-amber-200/60 gap-2">
                    <span className="text-xs text-stone-500">លេខគណនី:</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-extrabold text-base text-[var(--brand-primary)]">
                        {order.bankInfo.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyAccount(order.bankInfo.accountNumber)
                        }
                        className="no-print inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold cursor-pointer"
                      >
                        {copiedAcc ? (
                          <>
                            <Check className="w-3 h-3" /> បានចម្លង
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> ចម្លង
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
                {order.bankInfo.note && (
                  <p className="text-xs text-stone-600 leading-relaxed pt-1">
                    {order.bankInfo.note}
                  </p>
                )}
              </div>

              <div className="sm:col-span-5 flex flex-col items-center justify-center">
                {order.bankInfo.qrImage ? (
                  <div className="bg-white p-2.5 rounded-2xl border border-amber-200 shadow-xs text-center">
                    <img
                      src={order.bankInfo.qrImage}
                      alt="Bank QR Code"
                      className="w-44 h-44 object-contain rounded-xl mx-auto"
                    />
                    <div className="text-[11px] font-bold text-stone-600 mt-1.5">
                      ស្កេន QR Code ដើម្បីបាញ់ប្រាក់ ({formatUSD(order.grandTotal)})
                    </div>
                  </div>
                ) : (
                  <div className="w-full max-w-[170px] bg-white p-3 rounded-2xl border border-dashed border-amber-300 text-center">
                    <QrCode className="w-16 h-16 text-amber-600/80 mx-auto" />
                    <div className="text-[11px] font-bold text-stone-600 mt-1">
                      បាញ់តាមលេខគណនី
                    </div>
                    <div className="text-xs font-extrabold text-[var(--brand-primary)] mt-0.5">
                      {formatUSD(order.grandTotal)}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {order.paymentProof && (
              <div className="mt-3.5 pt-3 border-t border-amber-200/70 flex flex-wrap items-center gap-3">
                {order.paymentProof.slipUrl && (
                  <a
                    href={order.paymentProof.slipUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0"
                  >
                    <img
                      src={order.paymentProof.slipUrl}
                      alt="Payment Slip"
                      className="w-16 h-16 object-cover rounded-xl border border-emerald-300 shadow-xs"
                    />
                  </a>
                )}
                <div className="text-xs">
                  <div className="font-extrabold text-emerald-800 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    អតិថិជនបានផ្ញើស្លីបបញ្ជាក់ការបាញ់ប្រាក់!
                  </div>
                  {order.paymentProof.note && (
                    <div className="text-stone-600 mt-0.5">
                      កំណត់ចំណាំ: {order.paymentProof.note}
                    </div>
                  )}
                  <div className="text-stone-400 text-[11px] mt-0.5">
                    {formatKhmerDate(order.paymentProof.submittedAt)}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Print & Send Actions */}
        <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="text-xs text-stone-500">
            {order.sentToCustomer ? (
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                <Send className="w-3.5 h-3.5" />
                បានផ្ញើវិក្កយបត្រ & កុងធនាគារទៅអតិថិជនរួចហើយ
              </span>
            ) : (
              <span>មិនទាន់ផ្ញើវិក្កយបត្របង់ប្រាក់ទៅអតិថិជននៅឡើយ</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {actionSlot}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-semibold transition cursor-pointer shadow-sm"
            >
              <Printer className="w-4 h-4" />
              បោះពុម្ពវិក្កយបត្រ (Print / PDF)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
