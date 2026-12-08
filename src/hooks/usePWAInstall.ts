import { useSyncExternalStore } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallPromptOutcome = 'accepted' | 'dismissed' | 'unavailable';

interface PWAWindow extends Window {
  __pwaInstallPrompt?: BeforeInstallPromptEvent | null;
  __pwaInstalled?: boolean;
}

interface PWAInstallSnapshot {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isInstalling: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isInAppBrowser: boolean;
}

function getPWAWindow(): PWAWindow | null {
  return typeof window === 'undefined' ? null : (window as PWAWindow);
}

function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;

  const win = getPWAWindow();
  if (win?.__pwaInstalled) return true;

  const displayModes = [
    '(display-mode: standalone)',
    '(display-mode: fullscreen)',
    '(display-mode: minimal-ui)',
    '(display-mode: window-controls-overlay)',
  ];

  const matchesDisplayMode =
    typeof window.matchMedia === 'function' &&
    displayModes.some((query) => window.matchMedia(query).matches);

  const navigatorStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

  const androidTwaReferrer =
    typeof document !== 'undefined' && document.referrer.startsWith('android-app://');

  return matchesDisplayMode || navigatorStandalone || androidTwaReferrer;
}

function detectPlatformFlags() {
  if (typeof window === 'undefined') {
    return { isIOS: false, isAndroid: false, isInAppBrowser: false };
  }
  const ua = window.navigator.userAgent || '';
  const lower = ua.toLowerCase();
  const isIOS =
    /iphone|ipad|ipod/.test(lower) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const isAndroid = /android/.test(lower);
  const isInAppBrowser =
    /(whatsapp|fban|fbav|instagram|line\/|tiktok|musical_ly|snapchat|micromessenger|gsa\/)/i.test(
      ua
    ) ||
    (isAndroid && /; wv\)/i.test(ua));

  return { isIOS, isAndroid, isInAppBrowser };
}

const initialPlatform = detectPlatformFlags();

let snapshot: PWAInstallSnapshot = {
  deferredPrompt: getPWAWindow()?.__pwaInstallPrompt ?? null,
  isInstalled: detectStandaloneMode(),
  isInstalling: false,
  isIOS: initialPlatform.isIOS,
  isAndroid: initialPlatform.isAndroid,
  isInAppBrowser: initialPlatform.isInAppBrowser,
};

const listeners = new Set<() => void>();

function emitSnapshot(partial: Partial<PWAInstallSnapshot>) {
  const next: PWAInstallSnapshot = { ...snapshot, ...partial };
  if (
    next.deferredPrompt === snapshot.deferredPrompt &&
    next.isInstalled === snapshot.isInstalled &&
    next.isInstalling === snapshot.isInstalling &&
    next.isIOS === snapshot.isIOS &&
    next.isAndroid === snapshot.isAndroid &&
    next.isInAppBrowser === snapshot.isInAppBrowser
  ) {
    return;
  }
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function clearStoredPrompt() {
  const win = getPWAWindow();
  if (win) {
    win.__pwaInstallPrompt = null;
  }
  emitSnapshot({ deferredPrompt: null });
}

let initialized = false;

function ensurePWAListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const syncFromWindow = () => {
    const win = getPWAWindow();
    const standalone = detectStandaloneMode();
    const promptEvent = standalone ? null : (win?.__pwaInstallPrompt ?? snapshot.deferredPrompt);
    emitSnapshot({
      isInstalled: standalone,
      deferredPrompt: promptEvent,
    });
  };

  const handleBeforeInstallPrompt = (event: Event) => {
    event.preventDefault();
    const promptEvent = event as BeforeInstallPromptEvent;
    const win = getPWAWindow();
    if (win) {
      win.__pwaInstallPrompt = promptEvent;
    }
    emitSnapshot({
      deferredPrompt: promptEvent,
      isInstalled: detectStandaloneMode(),
    });
  };

  const handlePromptReady = () => {
    const win = getPWAWindow();
    if (win?.__pwaInstallPrompt) {
      emitSnapshot({
        deferredPrompt: win.__pwaInstallPrompt,
        isInstalled: detectStandaloneMode(),
      });
    }
  };

  const handleAppInstalled = () => {
    const win = getPWAWindow();
    if (win) {
      win.__pwaInstallPrompt = null;
      win.__pwaInstalled = true;
    }
    emitSnapshot({
      deferredPrompt: null,
      isInstalled: true,
      isInstalling: false,
    });
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('pwa:prompt-ready', handlePromptReady);
  window.addEventListener('appinstalled', handleAppInstalled);
  window.addEventListener('pwa:app-installed', handleAppInstalled);
  window.addEventListener('pageshow', syncFromWindow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncFromWindow();
    }
  });

  if (typeof window.matchMedia === 'function') {
    const standaloneMedia = window.matchMedia('(display-mode: standalone)');
    const handleMediaChange = () => syncFromWindow();
    if (typeof standaloneMedia.addEventListener === 'function') {
      standaloneMedia.addEventListener('change', handleMediaChange);
    } else if (typeof standaloneMedia.addListener === 'function') {
      standaloneMedia.addListener(handleMediaChange);
    }
  }

  syncFromWindow();
}

ensurePWAListeners();

function subscribe(listener: () => void): () => void {
  ensurePWAListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): PWAInstallSnapshot {
  return snapshot;
}

export async function triggerPWAInstall(): Promise<InstallPromptOutcome> {
  ensurePWAListeners();
  const promptEvent = snapshot.deferredPrompt ?? getPWAWindow()?.__pwaInstallPrompt ?? null;
  if (!promptEvent || snapshot.isInstalled) {
    return 'unavailable';
  }

  emitSnapshot({ isInstalling: true });
  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    clearStoredPrompt();
    if (outcome === 'accepted') {
      const win = getPWAWindow();
      if (win) win.__pwaInstalled = true;
      emitSnapshot({ isInstalled: true, isInstalling: false });
      return 'accepted';
    }
    emitSnapshot({ isInstalling: false });
    return 'dismissed';
  } catch {
    clearStoredPrompt();
    emitSnapshot({ isInstalling: false });
    return 'unavailable';
  }
}

export function usePWAInstall() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return {
    isInstallable: Boolean(state.deferredPrompt) && !state.isInstalled,
    isInstalled: state.isInstalled,
    isInstalling: state.isInstalling,
    isIOS: state.isIOS,
    isAndroid: state.isAndroid,
    isInAppBrowser: state.isInAppBrowser,
    install: triggerPWAInstall,
  };
}
