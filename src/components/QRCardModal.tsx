import { useEffect, useState } from 'react';
import { Check, Copy, Download, Heart, Link2, Loader2, X } from 'lucide-react';
import QRCode from 'qrcode';
import type { SurpriseConfig } from '../types/surprise';
import { renderQrCardDataUrl } from '../utils/qrCardCanvas';
import { encodeSurpriseForUrl } from '../utils/surpriseLogic';

interface QRCardModalProps {
  open: boolean;
  config: SurpriseConfig;
  onClose: () => void;
  onUpdateQrText: (patch: Partial<Pick<SurpriseConfig, 'qrCardTopText' | 'qrCardBottomText'>>) => void;
}

export function QRCardModal({
  open,
  config,
  onClose,
  onUpdateQrText,
}: QRCardModalProps) {
  const [shareUrl, setShareUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [savingLink, setSavingLink] = useState(false);
  const [linkMode, setLinkMode] = useState<'server' | 'encoded'>('encoded');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Build fallback URL immediately and attempt to persist a short server share URL
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setErrorMsg('');

    const fallbackUrl = `${window.location.origin}/#s=${encodeSurpriseForUrl(config)}`;
    setShareUrl(fallbackUrl);
    setLinkMode('encoded');

    const createServerLink = async () => {
      setSavingLink(true);
      try {
        const response = await fetch('/api/surprises', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ config }),
        });
        if (response.ok) {
          const payload = (await response.json()) as { id?: string };
          if (!cancelled && payload.id) {
            setShareUrl(`${window.location.origin}/?s=${encodeURIComponent(payload.id)}`);
            setLinkMode('server');
          }
        }
      } catch {
        // Fallback encoded hash link remains fully functional offline
      } finally {
        if (!cancelled) {
          setSavingLink(false);
        }
      }
    };

    void createServerLink();
    return () => {
      cancelled = true;
    };
  }, [open, config]);

  // Render crisp burgundy QR code preview matching frame 00:01
  useEffect(() => {
    if (!open || !shareUrl) return;
    let cancelled = false;
    setErrorMsg('');

    QRCode.toDataURL(shareUrl, {
      width: 520,
      margin: 1,
      errorCorrectionLevel: shareUrl.length > 400 ? 'M' : 'H',
      color: {
        dark: '#75192f',
        light: '#fdf8f5',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
          setErrorMsg('');
        }
      })
      .catch(() => {
        if (!cancelled) setErrorMsg('Could not generate QR code for this link.');
      });

    return () => {
      cancelled = true;
    };
  }, [open, shareUrl]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('Copy failed. Please copy the link manually below.');
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    setErrorMsg('');
    try {
      const dataUrl = await renderQrCardDataUrl({
        url: shareUrl,
        topText: config.qrCardTopText || 'a little surprise',
        bottomText: config.qrCardBottomText || 'scan to open it',
        brandText: 'A product of HackifyPro',
      });
      const anchor = document.createElement('a');
      anchor.href = dataUrl;
      const slug = config.recipientName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'surprise';
      anchor.download = `hackifypro-surprise-${slug}-${config.targetYear}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch {
      setErrorMsg('Unable to export PNG card right now. Try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090313]/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Shareable QR Surprise Card"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[94dvh] w-full max-w-[820px] flex-col overflow-hidden rounded-3xl border border-[#442969] bg-[#1a0d2d] shadow-2xl shadow-black/60 md:flex-row">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close QR card dialog"
          className="absolute top-4 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#4a2e72] bg-[#24123d] text-[#e7daf5] transition hover:border-[#f8d77a] hover:text-[#f8d77a]"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Left: Exact Maroon QR Surprise Card replica from video frame 00:01 */}
        <div className="flex flex-1 items-center justify-center bg-[#140923] p-6 sm:p-8">
          <div className="flex w-full max-w-[300px] flex-col items-center rounded-[28px] bg-gradient-to-b from-[#811e35] via-[#731a2f] to-[#5f1325] px-6 py-7 shadow-2xl shadow-black/55 ring-1 ring-[#f8d2d9]/15">
            <p className="font-script mb-4 text-center text-[26px] leading-none text-[#f8d2d9]">
              {config.qrCardTopText || 'a little surprise'}
            </p>

            <div className="relative aspect-square w-full rounded-[20px] bg-[#fdf8f5] p-3.5 shadow-lg shadow-black/25">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Scannable QR code to open this New Year surprise"
                  className="h-full w-full rounded-lg object-contain"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[#75192f]">
                  <Loader2 className="h-7 w-7 animate-spin" />
                </div>
              )}

              {/* Center burgundy heart emblem */}
              <div className="pointer-events-none absolute top-1/2 left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#fdf8f5]">
                <Heart className="h-7 w-7 fill-[#75192f] text-[#75192f]" aria-hidden="true" />
              </div>
            </div>

            <p className="font-script mt-4 text-center text-[21px] leading-none text-[#f8d2d9]">
              {config.qrCardBottomText || 'scan to open it'}
            </p>

            <span className="mt-3 text-[11px] font-medium tracking-wide text-[#f8d2d9]/60">
              A product of HackifyPro
            </span>
          </div>
        </div>

        {/* Right: Card labels, Share link & Download PNG controls */}
        <div className="flex flex-1 flex-col justify-between gap-6 overflow-y-auto p-6 sm:p-8">
          <div className="space-y-5">
            <div>
              <h2 className="font-script text-2xl text-[#f8d77a]">Share your surprise</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#cbbde0]">
                Download the maroon QR card as an image or copy the link to send it anywhere.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                  Top card caption
                </span>
                <input
                  type="text"
                  value={config.qrCardTopText}
                  maxLength={40}
                  onChange={(e) => onUpdateQrText({ qrCardTopText: e.target.value })}
                  className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] placeholder:text-[#8671a3] focus:border-[#f8d77a] focus:outline-none"
                  placeholder="a little surprise"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                  Bottom card caption
                </span>
                <input
                  type="text"
                  value={config.qrCardBottomText}
                  maxLength={40}
                  onChange={(e) => onUpdateQrText({ qrCardBottomText: e.target.value })}
                  className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] placeholder:text-[#8671a3] focus:border-[#f8d77a] focus:outline-none"
                  placeholder="scan to open it"
                />
              </label>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-medium text-[#d8cae8]">Shareable link</span>
                <span className="text-[11px] text-[#a998c2]">
                  {savingLink
                    ? 'Saving short link...'
                    : linkMode === 'server'
                      ? 'Short link ready (includes photos)'
                      : 'Self-contained link'}
                </span>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-[#452a6b] bg-[#140923] px-3 py-2">
                <Link2 className="h-4 w-4 shrink-0 text-[#f8d77a]" aria-hidden="true" />
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  aria-label="Shareable surprise link"
                  className="w-full bg-transparent text-xs text-[#e7daf5] focus:outline-none"
                />
              </div>
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-[#f59cb4]">
                {errorMsg}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading || !shareUrl}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#f8d77a] px-5 py-2.5 text-sm font-semibold text-[#1a0d2d] transition hover:bg-[#fce6a6] disabled:opacity-60"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>{downloading ? 'Exporting...' : 'Download PNG Card'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#5d4285] bg-[#24133d] px-5 py-2.5 text-sm font-medium text-[#f5ecd9] transition hover:border-[#f8d77a] hover:text-[#f8d77a]"
            >
              {copied ? <Check className="h-4 w-4 text-[#f8d77a]" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied!' : 'Copy link'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
