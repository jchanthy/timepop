import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  Camera,
  Check,
  Copy,
  Download,
  Flame,
  Gamepad2,
  ImagePlus,
  QrCode,
  RefreshCw,
  ScanLine,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { encodeFriendQrPayload, sanitizeFriendCode } from '../lib/friendQr';
import { playWrongSound } from '../lib/sound';
import { FriendProfile } from '../types';
import { AvatarBadge } from './AvatarBadge';

export type FriendsModalTab = 'my_qr' | 'scan' | 'friends';

interface FriendsQrModalProps {
  open: boolean;
  initialTab?: FriendsModalTab;
  onClose: () => void;
  onPlayGames?: () => void;
}

type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
};

export function FriendsQrModal({
  open,
  initialTab = 'my_qr',
  onClose,
  onPlayGames,
}: FriendsQrModalProps) {
  const {
    activeProfile,
    friends,
    addFriendFromQr,
    addFriendByCode,
    removeFriend,
  } = useApp();

  const [tab, setTab] = useState<FriendsModalTab>(initialTab);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedState, setCopiedState] = useState<'none' | 'code' | 'link'>('none');

  // Scanner state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const processingScanRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraState, setCameraState] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scannedFriend, setScannedFriend] = useState<{
    friend: FriendProfile;
    alreadyExisted: boolean;
  } | null>(null);

  // Manual 6-char friend code fallback
  const [codeInput, setCodeInput] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);

  const friendCode = useMemo(
    () => sanitizeFriendCode(activeProfile.friendCode, activeProfile.profileId),
    [activeProfile.friendCode, activeProfile.profileId]
  );

  const qrPayload = useMemo(
    () => encodeFriendQrPayload(activeProfile),
    [activeProfile]
  );

  // Sync initialTab when modal opens
  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setScanError(null);
      setScannedFriend(null);
      setCodeInput('');
    }
  }, [open, initialTab]);

  // Generate crisp QR image locally
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    QRCode.toDataURL(qrPayload, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, qrPayload]);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    processingScanRef.current = false;
  }, []);

  const handleDecodedValue = useCallback(
    async (rawValue: string) => {
      if (processingScanRef.current) return;
      processingScanRef.current = true;
      setScanError(null);

      const res = await addFriendFromQr(rawValue);
      if (res.ok && res.friend) {
        stopCamera();
        setCameraState('idle');
        setScannedFriend({
          friend: res.friend,
          alreadyExisted: Boolean(res.alreadyExisted),
        });
      } else {
        playWrongSound();
        setScanError(res.error || 'QR មិនត្រឹមត្រូវទេ។ សូមសាកល្បងម្តងទៀត!');
        window.setTimeout(() => {
          processingScanRef.current = false;
        }, 1200);
      }
    },
    [addFriendFromQr, stopCamera]
  );

  const startCamera = useCallback(async () => {
    stopCamera();
    setScanError(null);
    setCameraError(null);
    setScannedFriend(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('error');
      setCameraError('ឧបករណ៍នេះមិនគាំទ្រកាមេរ៉ាក្នុងកម្មវិធីទេ។ សូមរើសរូប QR ជំនួស!');
      return;
    }

    setCameraState('starting');

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 720 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        // Fallback to any available camera (e.g., laptops without rear camera)
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      const videoEl = videoRef.current;
      if (!videoEl) {
        stopCamera();
        return;
      }

      videoEl.srcObject = stream;
      await videoEl.play();
      setCameraState('active');

      // Prefer native BarcodeDetector when available, with jsQR fallback
      let detector: BarcodeDetectorLike | null = null;
      const win = window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike;
      };
      if (typeof win.BarcodeDetector === 'function') {
        try {
          detector = new win.BarcodeDetector({ formats: ['qr_code'] });
        } catch {
          detector = null;
        }
      }

      scanTimerRef.current = window.setInterval(async () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || processingScanRef.current) return;
        if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;

        // 1. Hardware BarcodeDetector path
        if (detector) {
          try {
            const barcodes = await detector.detect(video);
            const firstValue = barcodes.find((b) => b.rawValue)?.rawValue;
            if (firstValue) {
              void handleDecodedValue(firstValue);
              return;
            }
          } catch {
            detector = null;
          }
        }

        // 2. Universal jsQR canvas fallback (iOS Safari, Firefox, Desktop)
        const targetWidth = Math.min(480, video.videoWidth);
        const scale = targetWidth / video.videoWidth;
        const targetHeight = Math.max(1, Math.round(video.videoHeight * scale));
        if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
          canvas.width = targetWidth;
          canvas.height = targetHeight;
        }
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
        const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });
        if (decoded?.data) {
          void handleDecodedValue(decoded.data);
        }
      }, 170);
    } catch (err) {
      stopCamera();
      setCameraState('error');
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError('សូមអនុញ្ញាតកាមេរ៉ា ឬចុច «រើសរូប QR» ដើម្បីបន្ថែមមិត្ត!');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('រកមិនឃើញកាមេរ៉ាទេ។ សូមប្រើ «រើសរូប QR» ឬវាយកូដមិត្ត!');
      } else {
        setCameraError('មិនអាចបើកកាមេរ៉ាបានទេ។ សូមសាកម្តងទៀត ឬរើសរូប QR!');
      }
    }
  }, [facingMode, handleDecodedValue, stopCamera]);

  // Manage camera lifecycle whenever modal opens/closes or tab changes
  useEffect(() => {
    if (open && tab === 'scan' && !scannedFriend) {
      void startCamera();
    } else {
      stopCamera();
      setCameraState('idle');
    }
    return () => {
      stopCamera();
    };
  }, [open, tab, scannedFriend, startCamera, stopCamera]);

  const handlePickQrPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanError(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read_failed'));
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('img_failed'));
        image.src = dataUrl;
      });

      const maxDim = 900;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('ctx_failed');
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const decoded = jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });

      if (decoded?.data) {
        await handleDecodedValue(decoded.data);
      } else {
        playWrongSound();
        setScanError('រកមិនឃើញ QR ក្នុងរូបភាពនេះទេ។ សូមរើសរូប QR ច្បាស់ជាងនេះ!');
      }
    } catch {
      playWrongSound();
      setScanError('មិនអាចអានរូបភាពនេះបានទេ។ សូមសាកល្បងម្តងទៀត!');
    }
  };

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim() || codeBusy) return;
    setCodeBusy(true);
    setScanError(null);
    try {
      const res = await addFriendByCode(codeInput);
      if (res.ok && res.friend) {
        stopCamera();
        setCodeInput('');
        setScannedFriend({
          friend: res.friend,
          alreadyExisted: Boolean(res.alreadyExisted),
        });
      } else {
        playWrongSound();
        setScanError(res.error || 'រកមិនឃើញកូដនេះទេ។');
      }
    } finally {
      setCodeBusy(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(friendCode);
      setCopiedState('code');
      window.setTimeout(() => setCopiedState('none'), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleShareLink = async () => {
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: `TimesPop · ${activeProfile.displayName}`,
          text: `មកលេងមេគុណជាមួយ ${activeProfile.displayName} នៅលើ TimesPop!`,
          url: qrPayload,
        });
        return;
      }
    } catch {
      // Fall back to copy
    }

    try {
      await navigator.clipboard.writeText(qrPayload);
      setCopiedState('link');
      window.setTimeout(() => setCopiedState('none'), 2000);
    } catch {
      // Ignore
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `timespop-qr-${friendCode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="friends-qr-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border-t sm:border-2 border-violet-100 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span className="w-11 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-violet-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-violet-100 text-violet-600 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <h2
              id="friends-qr-modal-title"
              className="font-display text-xl font-extrabold text-slate-900"
            >
              QR មិត្តភក្តិ
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="បិទ"
            className="min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-violet-50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Big Colorful Mode Tabs */}
        <div className="px-4 pt-3.5 pb-2 bg-violet-50/50 border-b border-violet-100">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setScannedFriend(null);
                setTab('my_qr');
              }}
              className={`min-h-[46px] px-2 py-2 rounded-2xl text-xs sm:text-sm font-display font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                tab === 'my_qr'
                  ? 'bg-violet-500 border-b-4 border-violet-700 text-white shadow-xs'
                  : 'bg-white border-2 border-violet-100 text-slate-700 hover:border-violet-300'
              }`}
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span>QR ខ្ញុំ</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setScannedFriend(null);
                setTab('scan');
              }}
              className={`min-h-[46px] px-2 py-2 rounded-2xl text-xs sm:text-sm font-display font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                tab === 'scan'
                  ? 'bg-emerald-500 border-b-4 border-emerald-700 text-white shadow-xs'
                  : 'bg-white border-2 border-emerald-100 text-slate-700 hover:border-emerald-300'
              }`}
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span>ស្កេន QR</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setScannedFriend(null);
                setTab('friends');
              }}
              className={`min-h-[46px] px-2 py-2 rounded-2xl text-xs sm:text-sm font-display font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                tab === 'friends'
                  ? 'bg-amber-500 border-b-4 border-amber-700 text-white shadow-xs'
                  : 'bg-white border-2 border-amber-100 text-slate-700 hover:border-amber-300'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>មិត្ត ({friends.length})</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* TAB 1: MY QR CODE */}
          {tab === 'my_qr' && (
            <div className="space-y-4 text-center">
              <div className="bg-gradient-to-b from-violet-50 via-sky-50/60 to-white border-2 border-violet-200 rounded-3xl p-5 flex flex-col items-center">
                <div className="flex items-center gap-2.5 mb-3">
                  <AvatarBadge avatarId={activeProfile.avatarId} size="md" />
                  <div className="text-left">
                    <div className="font-display text-lg font-extrabold text-slate-900 leading-tight">
                      {activeProfile.displayName}
                    </div>
                    <div className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-600 tabular-nums mt-0.5">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                      {activeProfile.weeklyPoints} ពិន្ទុ
                    </div>
                  </div>
                </div>

                {/* High-contrast QR container */}
                <div className="p-3 bg-white rounded-3xl border-4 border-violet-300 shadow-sm">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR ${activeProfile.displayName}`}
                      className="w-52 h-52 sm:w-56 sm:h-56 block rounded-xl"
                    />
                  ) : (
                    <div className="w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center text-slate-400">
                      <QrCode className="w-14 h-14 animate-pulse" />
                    </div>
                  )}
                </div>

                {/* 6-char friend code pill */}
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border-2 border-sky-200 hover:border-sky-400 transition-colors cursor-pointer"
                >
                  <span className="text-xs font-bold text-slate-500">កូដ៖</span>
                  <span className="font-mono text-lg font-extrabold tracking-widest text-sky-700">
                    {friendCode}
                  </span>
                  {copiedState === 'code' ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4 text-slate-400" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  disabled={!qrDataUrl}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-sky-100 border-b-4 border-sky-300 text-sky-900 font-display text-sm font-extrabold hover:bg-sky-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  រក្សាទុក QR
                </button>
                <button
                  type="button"
                  onClick={handleShareLink}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-violet-500 border-b-4 border-violet-700 text-white font-display text-sm font-extrabold hover:bg-violet-600 transition-colors cursor-pointer"
                >
                  {copiedState === 'link' ? (
                    <>
                      <Check className="w-4 h-4" />
                      បានចម្លង!
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4" />
                      ចែករំលែក
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setTab('scan')}
                className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-base font-extrabold hover:bg-emerald-600 transition-colors cursor-pointer"
              >
                <ScanLine className="w-5 h-5" />
                បើកកាមេរ៉ាស្កេន QR មិត្ត
              </button>
            </div>
          )}

          {/* TAB 2: CAMERA QR SCANNER */}
          {tab === 'scan' && (
            <div className="space-y-4">
              {scannedFriend ? (
                <div className="bg-emerald-50 border-2 border-emerald-300 rounded-3xl p-6 text-center space-y-4">
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500 text-white text-xs font-extrabold">
                    <Sparkles className="w-4 h-4" />
                    {scannedFriend.alreadyExisted ? 'បានធ្វើបច្ចុប្បន្នភាព!' : 'បានបន្ថែមមិត្តហើយ!'}
                  </div>

                  <div className="flex flex-col items-center">
                    <AvatarBadge avatarId={scannedFriend.friend.avatarId} size="xl" />
                    <div className="font-display text-2xl font-extrabold text-slate-900 mt-3">
                      {scannedFriend.friend.displayName}
                    </div>
                    <div className="flex items-center gap-3 mt-1.5 text-sm font-extrabold">
                      <span className="inline-flex items-center gap-1 text-amber-600 tabular-nums">
                        <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                        {scannedFriend.friend.weeklyPoints} ពិន្ទុ
                      </span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 tabular-nums">
                        {scannedFriend.friend.masteredCount}/72
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setScannedFriend(null);
                        setTab('my_qr');
                      }}
                      className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-violet-500 border-b-4 border-violet-700 text-white font-display text-sm font-extrabold hover:bg-violet-600 transition-colors cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" />
                      បង្ហាញ QR ខ្ញុំវិញ
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScannedFriend(null);
                      }}
                      className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-sm font-extrabold hover:bg-emerald-600 transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      ស្កេនមិត្តទៀត
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Camera Viewfinder */}
                  <div className="relative mx-auto w-full max-w-[300px] aspect-square rounded-3xl overflow-hidden bg-slate-950 border-4 border-emerald-400 shadow-inner flex items-center justify-center">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className={`w-full h-full object-cover ${
                        cameraState === 'active' ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                    <canvas ref={canvasRef} className="hidden" />

                    {/* Animated Corner Reticle Overlay */}
                    {cameraState === 'active' && (
                      <div className="pointer-events-none absolute inset-6">
                        <span className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-amber-400 rounded-tl-2xl" />
                        <span className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-amber-400 rounded-tr-2xl" />
                        <span className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-amber-400 rounded-bl-2xl" />
                        <span className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-amber-400 rounded-br-2xl" />
                        <div className="absolute left-3 right-3 top-1/2 -translate-y-1/2 h-1 rounded-full bg-emerald-400/80 shadow-[0_0_12px_rgba(52,211,153,0.9)] animate-pulse" />
                      </div>
                    )}

                    {/* Flip Camera button */}
                    {cameraState === 'active' && (
                      <button
                        type="button"
                        onClick={() =>
                          setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                        }
                        aria-label="ប្តូរកាមេរ៉ា"
                        className="absolute top-3 right-3 w-10 h-10 rounded-2xl bg-slate-900/70 text-white flex items-center justify-center hover:bg-slate-900 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-5 h-5" />
                      </button>
                    )}

                    {/* Starting spinner */}
                    {cameraState === 'starting' && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white p-4 text-center">
                        <Camera className="w-10 h-10 text-emerald-400 animate-bounce" />
                        <span className="text-sm font-bold">កំពុងបើកកាមេរ៉ា...</span>
                      </div>
                    )}

                    {/* Error fallback inside viewfinder */}
                    {cameraState === 'error' && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white p-5 text-center bg-slate-900">
                        <Camera className="w-10 h-10 text-rose-400" />
                        <p className="text-xs font-bold text-slate-200 leading-relaxed">
                          {cameraError}
                        </p>
                        <button
                          type="button"
                          onClick={() => void startCamera()}
                          className="min-h-[40px] px-4 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-extrabold hover:bg-emerald-600 transition-colors cursor-pointer"
                        >
                          សាកម្តងទៀត
                        </button>
                      </div>
                    )}
                  </div>

                  {scanError && (
                    <div className="px-4 py-2.5 rounded-2xl bg-rose-50 border-2 border-rose-200 text-xs font-bold text-rose-700 text-center">
                      {scanError}
                    </div>
                  )}

                  {/* Pick QR from Gallery (for screenshots / devices without webcam) */}
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePickQrPhoto}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-sky-100 border-b-4 border-sky-300 text-sky-900 font-display text-sm font-extrabold hover:bg-sky-200 transition-colors cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" />
                      រើសរូប QR ពីទូរស័ព្ទ
                    </button>
                  </div>

                  {/* Manual 6-character code fallback */}
                  <form
                    onSubmit={handleCodeSubmit}
                    className="pt-3 border-t border-slate-100 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                      maxLength={6}
                      placeholder="ឬវាយកូដ 6 តួ (ឧ. K7M4P2)"
                      className="flex-1 h-11 px-3.5 rounded-2xl border-2 border-sky-200 bg-sky-50/40 font-mono text-sm font-extrabold tracking-wider text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:font-semibold placeholder:text-slate-400 focus:bg-white focus:border-sky-500"
                    />
                    <button
                      type="submit"
                      disabled={codeBusy || codeInput.trim().length < 6}
                      className="min-h-[44px] px-4 rounded-2xl bg-amber-500 border-b-4 border-amber-700 text-white font-display text-sm font-extrabold hover:bg-amber-600 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                    >
                      បន្ថែម
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {/* TAB 3: FRIENDS LIST */}
          {tab === 'friends' && (
            <div className="space-y-3">
              {friends.length === 0 ? (
                <div className="py-8 px-4 text-center space-y-3 bg-amber-50/70 border-2 border-dashed border-amber-200 rounded-3xl">
                  <Users className="w-12 h-12 text-amber-400 mx-auto" />
                  <div className="font-display text-lg font-extrabold text-slate-900">
                    មិនទាន់មានមិត្តភក្តិទេ
                  </div>
                  <p className="text-xs font-semibold text-slate-600">
                    ស្កេន QR របស់មិត្តភក្តិដើម្បីលេងប្រកួតគ្នា!
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('scan')}
                    className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-sm font-extrabold hover:bg-emerald-600 transition-colors cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    ស្កេន QR ឥឡូវនេះ
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {friends.map((friend) => (
                      <div
                        key={friend.profileId}
                        className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white border-2 border-amber-100 hover:border-amber-300 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <AvatarBadge avatarId={friend.avatarId} size="sm" />
                          <div className="min-w-0">
                            <div className="font-display font-extrabold text-base text-slate-900 truncate">
                              {friend.displayName}
                            </div>
                            <div className="flex items-center gap-2.5 text-xs font-bold text-slate-500 tabular-nums mt-0.5">
                              <span className="inline-flex items-center gap-0.5 text-amber-600">
                                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                                {friend.weeklyPoints}
                              </span>
                              <span className="text-emerald-700">{friend.masteredCount}/72</span>
                              <span className="inline-flex items-center gap-0.5 text-orange-600">
                                <Flame className="w-3.5 h-3.5" />
                                {friend.bestStreak}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void removeFriend(friend.profileId)}
                          aria-label={`លុប ${friend.displayName}`}
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setTab('scan')}
                      className="min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-sm font-extrabold hover:bg-emerald-600 transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      ស្កេនបន្ថែម
                    </button>
                    {onPlayGames && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onPlayGames();
                        }}
                        className="min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-sky-500 border-b-4 border-sky-700 text-white font-display text-sm font-extrabold hover:bg-sky-600 transition-colors cursor-pointer"
                      >
                        <Gamepad2 className="w-4 h-4" />
                        លេងប្រកួត
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
