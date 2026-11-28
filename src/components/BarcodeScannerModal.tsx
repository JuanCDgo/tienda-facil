import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X } from 'lucide-react';

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  onClose,
  onDetected,
}) => {
  const rawId = useId().replace(/:/g, '');
  const containerId = `barcode-reader-${rawId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [error, setError] = useState<string>('');
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    setError('');

    const startScanner = async () => {
      try {
        const qr = new Html5Qrcode(containerId);
        scannerRef.current = qr;
        await qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 140 } },
          (decodedText) => {
            if (!active) return;
            onDetected(decodedText.trim());
            onClose();
          },
          () => {
            // ignore frame decode errors
          }
        );
      } catch {
        if (active) {
          setError('No se pudo acceder a la cámara. Podés ingresar el código manualmente o usar un lector USB.');
        }
      }
    };

    void startScanner();

    return () => {
      active = false;
      const qr = scannerRef.current;
      scannerRef.current = null;
      if (qr) {
        qr.stop()
          .then(() => qr.clear())
          .catch(() => {
            // ignore stop errors
          });
      }
    };
  }, [open, containerId, onDetected, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="comic-card w-full max-w-md rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-yellow-400" />
            <h3 className="font-display text-lg font-bold">Escanear código de barras</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800"
            aria-label="Cerrar escáner"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          id={containerId}
          className="mb-3 min-h-[220px] w-full overflow-hidden rounded-xl bg-slate-950"
        />

        {error && (
          <p className="mb-3 rounded-lg bg-amber-500/15 px-3 py-2 text-xs text-amber-600 dark:text-amber-300">
            {error}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualCode.trim()) return;
            onDetected(manualCode.trim());
            setManualCode('');
            onClose();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="O escribí / escaneá con USB..."
            className="flex-1 rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-yellow-400 dark:border-slate-700"
          />
          <button
            type="submit"
            className="rounded-xl bg-yellow-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-yellow-300"
          >
            Usar
          </button>
        </form>
      </div>
    </div>
  );
};
