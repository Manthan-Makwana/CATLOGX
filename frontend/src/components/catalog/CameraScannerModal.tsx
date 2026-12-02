import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, X, ScanLine, RefreshCw } from 'lucide-react';
import { useToast } from '../ui/ToastProvider';
import { Button } from '../ui/Primitives';

export const CameraScannerModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [errorMsg, setErrorMsg] = useState('');
  const [starting, setStarting] = useState(false);
  const [snapshotUrl, setSnapshotUrl] = useState('');
  const [detectedCode, setDetectedCode] = useState('');

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const startCamera = async () => {
    setErrorMsg('');
    setSnapshotUrl('');
    setDetectedCode('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Camera access is not supported in this browser.');
      return;
    }

    setStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Camera permission denied or unavailable (${err.message}).`
          : 'Camera permission denied.'
      );
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    void startCamera();
    return () => {
      stopCamera();
    };
  }, [open]);

  const handleScanOrCapture = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      setSnapshotUrl(canvas.toDataURL('image/jpeg', 0.85));
    }

    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => {
          detect: (src: CanvasImageSource) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;

    if (BarcodeDetectorCtor) {
      try {
        const detector = new BarcodeDetectorCtor({
          formats: ['qr_code', 'ean_13', 'code_128'],
        });
        const results = await detector.detect(canvas);
        const val = results?.[0]?.rawValue;
        if (val) {
          setDetectedCode(val);
          showToast(`Detected code: ${val}`, 'success');
          if (val.startsWith('http://') || val.startsWith('https://')) {
            try {
              const parsed = new URL(val);
              if (parsed.origin === window.location.origin) {
                onClose();
                navigate(parsed.pathname + parsed.search);
                return;
              }
            } catch {
              // ignore URL parse
            }
          }
          onClose();
          navigate(`/catalog?search=${encodeURIComponent(val)}`);
          return;
        }
      } catch {
        // Fallback to snapshot preview
      }
    }

    showToast('Camera frame captured', 'info');
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Camera QR and Visual Scanner"
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border max-w-lg w-full p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-accent">
            <Camera className="w-4 h-4" />
            <span>QR Passport &amp; Visual Scanner</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera scanner"
            className="w-9 h-9 border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg ? (
          <div className="border border-danger/40 bg-danger/10 p-4 space-y-3 text-sm text-danger">
            <p>{errorMsg}</p>
            <Button variant="secondary" size="sm" onClick={() => void startCamera()}>
              <RefreshCw className="w-4 h-4" /> Request Camera Again
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative aspect-video bg-black border border-border overflow-hidden">
              <video
                ref={videoRef}
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              {starting && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs font-mono text-white">
                  Requesting Camera Permission…
                </div>
              )}
            </div>

            {detectedCode && (
              <p className="text-xs font-mono text-success">Detected: {detectedCode}</p>
            )}

            {snapshotUrl && (
              <div className="border border-border p-2 flex items-center gap-3">
                <img
                  src={snapshotUrl}
                  alt="Captured frame"
                  className="w-20 h-14 object-cover border border-border"
                />
                <span className="text-xs font-mono text-muted-foreground">
                  Snapshot captured cleanly
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={onClose}>
                Close
              </Button>
              <Button variant="filled" onClick={() => void handleScanOrCapture()}>
                <ScanLine className="w-4 h-4" /> Scan QR / Capture Frame
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
