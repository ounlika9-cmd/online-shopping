import React, { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Copy,
  ImagePlus,
  Landmark,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import {
  EXCHANGE_RATE,
  PAYMENT_STATUS_META,
  formatKHR,
  formatKhmerDate,
  formatUSD,
} from '../utils/format';
import { compressImageToDataUrl } from '../utils/crypto';

export function OrderChatBox({
  order,
  role = 'customer', // 'seller' | 'customer'
  sellerBankAccount = null,
  onSendMessage,
  onMarkPaid,
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');

  // Image attachment (general photo) or payment slip mode
  const [slipOpen, setSlipOpen] = useState(false);
  const [slipImage, setSlipImage] = useState('');
  const [paidInput, setPaidInput] = useState('');
  const [paidCurrency, setPaidCurrency] = useState('USD');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [copiedAcc, setCopiedAcc] = useState(false);

  const photoInputRef = useRef(null);
  const slipInputRef = useRef(null);
  const listEndRef = useRef(null);

  const messages = Array.isArray(order?.messages) ? order.messages : [];
  const payMeta =
    PAYMENT_STATUS_META[order?.paymentStatus] || PAYMENT_STATUS_META.unpaid;

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, order?.id]);

  if (!order) return null;

  const hasBankQr = Boolean(
    sellerBankAccount?.qrImage || sellerBankAccount?.accountNumber
  );

  const handleCopyAccount = async (accNum) => {
    if (!accNum) return;
    try {
      await navigator.clipboard.writeText(accNum);
      setCopiedAcc(true);
      setTimeout(() => setCopiedAcc(false), 1800);
    } catch {
      // ignore
    }
  };

  const handlePickPhoto = async (e, asSlip = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setChatError('');
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 640, 0.82);
      if (asSlip) {
        setSlipImage(dataUrl);
      } else {
        setSending(true);
        await onSendMessage({
          type: 'image',
          text: text.trim(),
          image: dataUrl,
        });
        setText('');
      }
    } catch (err) {
      setChatError(err?.message || 'មិនអាចបញ្ចូលរូបភាពបានទេ');
    } finally {
      setUploadingPhoto(false);
      setSending(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleSendText = async (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || sending) return;
    setChatError('');
    setSending(true);
    try {
      const ok = await onSendMessage({ type: 'text', text: clean });
      if (ok !== false) setText('');
    } catch (err) {
      setChatError(err?.message || 'មិនអាចផ្ញើសារបានទេ');
    } finally {
      setSending(false);
    }
  };

  const handleSendBankQr = async () => {
    if (!hasBankQr || sending) {
      setChatError('សូមបញ្ចូល QR Code ឬលេខគណនីធនាគារក្នុង Tab «ហាង & ធនាគារ» ជាមុនសិន!');
      return;
    }
    setChatError('');
    setSending(true);
    try {
      await onSendMessage({
        type: 'bank_qr',
        text: 'សូមស្កេន QR Code ឬបាញ់ប្រាក់តាមគណនីខាងក្រោម ហើយផ្ញើស្លីបមកទីនេះ៖',
        bankInfo: sellerBankAccount,
      });
    } catch (err) {
      setChatError(err?.message || 'មិនអាចផ្ញើ QR បង់ប្រាក់បានទេ');
    } finally {
      setSending(false);
    }
  };

  const handleSendSlip = async (e) => {
    e.preventDefault();
    setChatError('');
    if (!slipImage) {
      setChatError('សូមជ្រើសរូបភាពស្លីបបាញ់ប្រាក់ជាមុនសិន!');
      return;
    }
    const rawNum = Number(paidInput);
    if (!paidInput || Number.isNaN(rawNum) || rawNum <= 0) {
      setChatError('សូមបញ្ចូលចំនួនទឹកប្រាក់ដែលបានបាញ់!');
      return;
    }
    const amountUsd =
      paidCurrency === 'KHR'
        ? Number((rawNum / EXCHANGE_RATE).toFixed(2))
        : Number(rawNum.toFixed(2));
    const paidDisplay =
      paidCurrency === 'KHR'
        ? `${Math.round(rawNum).toLocaleString('en-US')} ៛`
        : formatUSD(amountUsd);

    setSending(true);
    try {
      const ok = await onSendMessage({
        type: 'payment_slip',
        text: text.trim() || `បានបាញ់ប្រាក់ ${paidDisplay} រួចរាល់`,
        image: slipImage,
        amountUsd,
        paidDisplay,
      });
      if (ok !== false) {
        setSlipOpen(false);
        setSlipImage('');
        setPaidInput('');
        setText('');
      }
    } catch (err) {
      setChatError(err?.message || 'មិនអាចផ្ញើស្លីបបង់ប្រាក់បានទេ');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="no-print bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden flex flex-col">
      {/* Chat Header */}
      <div className="px-4 py-3 border-b border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)] border border-[var(--brand-soft-border)] flex items-center justify-center shrink-0">
            <MessageCircle className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-extrabold text-stone-900">
              {role === 'seller'
                ? `ជជែក & ទូទាត់ប្រាក់ជាមួយ ${order.customer?.name || 'អតិថិជន'}`
                : `ជជែក & បង់ប្រាក់ជាមួយ ${order.shopSnapshot?.name || 'ម្ចាស់ហាង'}`}
            </div>
            <div className="text-[11px] text-stone-500">
              {order.invoiceNumber} · សរុប {formatUSD(order.grandTotal)} ({formatKHR(order.grandTotal)})
            </div>
          </div>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${payMeta.color}`}
        >
          {payMeta.label}
        </span>
      </div>

      {/* Chat Messages Feed */}
      <div className="p-3.5 sm:p-4 space-y-3 max-h-80 overflow-y-auto bg-stone-50/50">
        {/* Initial Order Summary Pill */}
        <div className="rounded-xl bg-white border border-stone-200 px-3 py-2.5 text-xs space-y-1 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-1 font-extrabold text-stone-800">
            <span>📦 សង្ខេបការកម្មង់ ({order.items?.length || 0} មុខ)</span>
            <span className="text-[var(--brand-primary)]">
              {formatUSD(order.grandTotal)}
            </span>
          </div>
          <div className="text-[11px] text-stone-600 line-clamp-2">
            {(order.items || [])
              .map((it) => `${it.title} ×${it.quantity}`)
              .join(' · ')}
          </div>
          <div className="text-[10px] text-stone-400">
            វិធីទូទាត់៖ {order.paymentMethod} · {order.delivery?.methodName}
          </div>
        </div>

        {messages.length === 0 ? (
          <div className="py-5 text-center text-xs text-stone-400 font-semibold">
            {role === 'seller'
              ? 'ចាប់ផ្ដើមផ្ញើសារ ឬចុច «ផ្ញើ QR បង់ប្រាក់» ទៅអតិថិជនខាងក្រោម...'
              : 'អាចផ្ញើសារសួរម្ចាស់ហាង ឬផ្ញើស្លីបបាញ់ប្រាក់នៅទីនេះ...'}
          </div>
        ) : (
          messages.map((m) => {
            const isMine = m.sender === role;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs space-y-2 ${
                    isMine
                      ? 'bg-[var(--brand-primary)] text-white rounded-br-sm'
                      : 'bg-white text-stone-800 border border-stone-200 rounded-bl-sm'
                  }`}
                >
                  <div
                    className={`text-[10px] font-bold ${
                      isMine ? 'text-white/80' : 'text-stone-400'
                    }`}
                  >
                    {m.sender === 'seller'
                      ? order.shopSnapshot?.name || 'អ្នកលក់'
                      : order.customer?.name || 'អតិថិជន'}{' '}
                    · {formatKhmerDate(m.createdAt)}
                  </div>

                  {m.text && (
                    <p className="whitespace-pre-wrap leading-relaxed font-medium">
                      {m.text}
                    </p>
                  )}

                  {m.type === 'bank_qr' && m.bankInfo && (
                    <div className="rounded-xl bg-white text-stone-900 p-3 border border-amber-200 space-y-2">
                      <div className="font-extrabold text-xs text-amber-800 flex items-center gap-1.5">
                        <Landmark className="w-3.5 h-3.5" />
                        <span>{m.bankInfo.bankName || 'ABA / KHQR'}</span>
                      </div>
                      {m.bankInfo.qrImage && (
                        <img
                          src={m.bankInfo.qrImage}
                          alt="Bank QR"
                          className="w-40 h-40 object-contain rounded-lg border border-stone-200 bg-white mx-auto"
                        />
                      )}
                      {m.bankInfo.accountName && (
                        <div className="text-[11px] font-bold text-stone-700 text-center">
                          ឈ្មោះគណនី៖ {m.bankInfo.accountName}
                        </div>
                      )}
                      {m.bankInfo.accountNumber && (
                        <div className="flex items-center justify-center gap-2">
                          <span className="font-mono font-extrabold text-xs text-stone-900">
                            {m.bankInfo.accountNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyAccount(m.bankInfo.accountNumber)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700 cursor-pointer"
                          >
                            {copiedAcc ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                ចម្លងរួច
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                ចម្លង
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {m.type === 'payment_slip' && (
                    <div className="rounded-xl bg-emerald-50 text-emerald-950 p-2 border border-emerald-200 space-y-1.5">
                      <div className="text-[11px] font-extrabold text-emerald-700 flex items-center gap-1">
                        <BadgeCheck className="w-3.5 h-3.5" />
                        ស្លីបបង់ប្រាក់: {m.paidDisplay || formatUSD(m.amountUsd)}
                      </div>
                      {m.image && (
                        <img
                          src={m.image}
                          alt="Payment Slip"
                          className="max-h-48 w-auto rounded-lg border border-emerald-200 object-contain"
                        />
                      )}
                    </div>
                  )}

                  {m.type === 'image' && m.image && (
                    <img
                      src={m.image}
                      alt="Chat Attachment"
                      className="max-h-48 w-auto rounded-lg object-contain"
                    />
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Quick Action Bar */}
      <div className="px-3.5 pt-2.5 pb-1.5 border-t border-stone-200 bg-white space-y-2">
        {chatError && (
          <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
            ⚠️ {chatError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {role === 'seller' && (
            <>
              <button
                type="button"
                disabled={sending}
                onClick={handleSendBankQr}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-extrabold border border-amber-300 cursor-pointer disabled:opacity-50"
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>ផ្ញើ QR បង់ប្រាក់</span>
              </button>
              {onMarkPaid && order.paymentStatus !== 'paid' && (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => onMarkPaid(order.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-extrabold border border-emerald-300 cursor-pointer disabled:opacity-50"
                >
                  <BadgeCheck className="w-3.5 h-3.5" />
                  <span>បញ្ជាក់ទទួលប្រាក់រួច (Paid)</span>
                </button>
              )}
            </>
          )}

          {role === 'customer' && order.paymentStatus !== 'paid' && (
            <button
              type="button"
              onClick={() => {
                setChatError('');
                setSlipOpen((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer transition ${
                slipOpen
                  ? 'bg-stone-900 text-amber-300 border-stone-900'
                  : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border-amber-300'
              }`}
            >
              <Landmark className="w-3.5 h-3.5" />
              <span>{slipOpen ? 'បិទផ្ទាំងផ្ញើស្លីប' : '💳 បង់ប្រាក់ & ផ្ញើស្លីប'}</span>
            </button>
          )}
        </div>

        {/* Customer Payment Slip Drawer inside Chat */}
        {role === 'customer' && slipOpen && (
          <form
            onSubmit={handleSendSlip}
            className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 space-y-2.5"
          >
            <div className="flex items-center justify-between text-[11px] font-extrabold text-stone-800">
              <span>ផ្ញើស្លីបបាញ់ប្រាក់ទៅអ្នកលក់</span>
              <span className="text-[var(--brand-primary)]">
                ត្រូវបង់ {formatUSD(order.grandTotal)}
              </span>
            </div>

            {hasBankQr && (
              <div className="rounded-xl bg-white p-2.5 border border-amber-200 flex items-center gap-3">
                {sellerBankAccount.qrImage && (
                  <img
                    src={sellerBankAccount.qrImage}
                    alt="Shop QR"
                    className="w-20 h-20 object-contain rounded-lg border border-stone-200 shrink-0"
                  />
                )}
                <div className="min-w-0 text-[11px] space-y-0.5">
                  <div className="font-extrabold text-amber-800">
                    {sellerBankAccount.bankName || 'ABA / KHQR'}
                  </div>
                  {sellerBankAccount.accountName && (
                    <div className="font-bold text-stone-700 truncate">
                      {sellerBankAccount.accountName}
                    </div>
                  )}
                  {sellerBankAccount.accountNumber && (
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-extrabold text-stone-900">
                        {sellerBankAccount.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyAccount(sellerBankAccount.accountNumber)}
                        className="px-1.5 py-0.5 rounded bg-stone-100 hover:bg-stone-200 text-[10px] font-bold cursor-pointer"
                      >
                        {copiedAcc ? '✓' : 'ចម្លង'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <input
              ref={slipInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handlePickPhoto(e, true)}
              className="hidden"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden">
                <input
                  type="number"
                  step={paidCurrency === 'USD' ? '0.01' : '100'}
                  min="0"
                  value={paidInput}
                  onChange={(e) => {
                    setChatError('');
                    setPaidInput(e.target.value);
                  }}
                  placeholder={
                    paidCurrency === 'USD'
                      ? Number(order.grandTotal || 0).toFixed(2)
                      : String(Math.round(Number(order.grandTotal || 0) * EXCHANGE_RATE))
                  }
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs font-bold focus:outline-none"
                />
                <select
                  value={paidCurrency}
                  onChange={(e) => setPaidCurrency(e.target.value)}
                  className="bg-stone-50 border-l border-stone-200 px-2 py-1.5 text-xs font-extrabold cursor-pointer"
                >
                  <option value="USD">$</option>
                  <option value="KHR">៛</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => slipInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-amber-300 hover:border-[var(--brand-primary)] text-xs font-bold cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-[var(--brand-primary)]" />
                {uploadingPhoto
                  ? 'កំពុងបញ្ចូល...'
                  : slipImage
                    ? '✓ រើសស្លីបរួច (ប្តូរ)'
                    : 'ជ្រើសរូបស្លីប *'}
              </button>
            </div>

            {slipImage && (
              <div className="relative inline-block">
                <img
                  src={slipImage}
                  alt="Slip preview"
                  className="h-24 rounded-lg border border-stone-200 object-contain bg-white"
                />
                <button
                  type="button"
                  onClick={() => setSlipImage('')}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={sending || uploadingPhoto}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-hover)] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {sending ? 'កំពុងផ្ទៀងផ្ទាត់ & ផ្ញើ...' : 'បញ្ជូនស្លីបបង់ប្រាក់ ✓'}
            </button>
          </form>
        )}

        {/* Text Message Input Bar */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => handlePickPhoto(e, false)}
          className="hidden"
        />
        <form onSubmit={handleSendText} className="flex items-center gap-2 pb-2">
          <button
            type="button"
            disabled={sending || uploadingPhoto}
            onClick={() => photoInputRef.current?.click()}
            title="ផ្ញើរូបភាព"
            className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer shrink-0 disabled:opacity-40"
          >
            <ImagePlus className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              role === 'seller'
                ? 'សរសេរសារជជែកជាមួយអតិថិជន...'
                : 'សរសេរសារជជែកជាមួយម្ចាស់ហាង...'
            }
            className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-[var(--brand-primary)]"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white text-xs font-extrabold cursor-pointer shrink-0 disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
            <span>ផ្ញើ</span>
          </button>
        </form>
      </div>
    </div>
  );
}
