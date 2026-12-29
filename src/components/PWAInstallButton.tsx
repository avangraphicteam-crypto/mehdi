import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface Props {
  variant?: 'button' | 'menu' | 'compact';
  onAction?: () => void;
}

export const PWAInstallButton: React.FC<Props> = ({ variant = 'button', onAction }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onAction?.();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'menu' ? (
        <button
          onClick={handleClick}
          className="flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] text-[var(--fig-text)] hover:bg-[var(--fig-accent)] hover:text-white transition-colors"
        >
          <span className="flex items-center gap-2">
            <Download className="h-3.5 w-3.5" />
            Install desktop app (offline)
          </span>
        </button>
      ) : variant === 'compact' ? (
        <button
          onClick={handleClick}
          title="Install Figma offline app"
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--fig-text-secondary)] hover:bg-[var(--fig-hover)] hover:text-[var(--fig-text)] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Install
        </button>
      ) : (
        <button
          onClick={handleClick}
          className="flex items-center gap-2 rounded-md border border-[var(--fig-border-strong)] bg-[var(--fig-panel)] px-3 py-1.5 text-[12px] font-medium text-[var(--fig-text)] hover:bg-[var(--fig-hover)] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Install App
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="fig-popover w-full max-w-sm rounded-xl p-5 text-[var(--fig-text)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[14px] font-semibold">Install Figma for Offline Use</h3>
              <button
                onClick={() => setShowGuide(false)}
                className="rounded p-1 text-[var(--fig-text-secondary)] hover:bg-[var(--fig-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <p className="text-[12px] leading-relaxed text-[var(--fig-text-secondary)]">
                1. Tap the <strong>Share</strong> icon in Safari.<br />
                2. Select <strong>Add to Home Screen</strong>.<br />
                3. Launch Figma offline anytime from your home screen.
              </p>
            ) : (
              <p className="text-[12px] leading-relaxed text-[var(--fig-text-secondary)]">
                Open your browser menu (or address bar install icon) and choose <strong>Install Figma</strong>. All your files are saved locally in IndexedDB and sync automatically when online.
              </p>
            )}
            <button
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-md bg-[var(--fig-accent)] py-1.5 text-[12px] font-medium text-white hover:bg-[var(--fig-accent-hover)] transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
