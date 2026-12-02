import React, { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'auto' | 'light' | 'dark';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: (errorCode?: string) => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

let turnstileScriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (turnstileScriptPromise) return turnstileScriptPromise;

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[data-turnstile-api="1"]') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          turnstileScriptPromise = null;
          reject(new Error('Failed to load Turnstile script'));
        },
        { once: true }
      );
      if (window.turnstile) resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.turnstileApi = '1';
    script.onload = () => resolve();
    script.onerror = () => {
      turnstileScriptPromise = null;
      reject(new Error('Failed to load Turnstile script'));
    };
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

export function TurnstileWidget({
  siteKey,
  onToken,
  resetKey,
}: {
  siteKey?: string | null;
  onToken: (token: string | null) => void;
  resetKey?: number | string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  const [widgetError, setWidgetError] = useState<string | null>(null);
  const [retrySeq, setRetrySeq] = useState(0);

  useEffect(() => {
    if (!siteKey) {
      setWidgetError(null);
      return;
    }
    let active = true;
    setWidgetError(null);

    void loadTurnstileScript()
      .then(() => {
        if (!active || !containerRef.current || !window.turnstile) return;
        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // ignore
          }
          widgetIdRef.current = null;
        }
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'auto',
          callback: (token: string) => {
            if (!active) return;
            setWidgetError(null);
            onTokenRef.current(token);
          },
          'expired-callback': () => {
            if (!active) return;
            onTokenRef.current(null);
          },
          'error-callback': (errorCode?: string) => {
            if (!active) return;
            onTokenRef.current(null);
            setWidgetError(
              errorCode
                ? `تعذر تحميل التحقق الأمني (${errorCode})`
                : 'تعذر تحميل التحقق الأمني، يرجى المحاولة مجدداً'
            );
          },
        });
      })
      .catch(() => {
        if (!active) return;
        onTokenRef.current(null);
        setWidgetError('تعذر الاتصال بخدمة التحقق الأمني');
      });

    return () => {
      active = false;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, retrySeq]);

  useEffect(() => {
    if (resetKey === undefined || !siteKey) return;
    onTokenRef.current(null);
    setWidgetError(null);
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // ignore
      }
    }
  }, [resetKey, siteKey]);

  if (!siteKey) return null;

  return (
    <div className="space-y-1.5">
      <div ref={containerRef} className="flex justify-center py-1 min-h-[65px]" />
      {widgetError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-center text-xs text-amber-700 dark:text-amber-300 space-y-1">
          <div>{widgetError}</div>
          <button
            type="button"
            onClick={() => setRetrySeq((n) => n + 1)}
            className="font-bold underline cursor-pointer"
          >
            إعادة تحميل التحقق
          </button>
        </div>
      )}
    </div>
  );
}
