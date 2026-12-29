"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export function PwaInstall() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    setInstalled(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onPrompt = (event: Event) => { event.preventDefault(); setPromptEvent(event as InstallPromptEvent); };
    const onInstalled = () => { setInstalled(true); setPromptEvent(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (installed || dismissed || (!promptEvent && !ios)) return null;

  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPromptEvent(null);
  }

  return (
    <div className="mb-3 flex items-center gap-3 rounded-2xl border border-primary/15 bg-primary-soft px-4 py-3 text-sm text-primary">
      <Download size={20} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Install Brokerage Hisab</p>
        <p className="text-xs text-black/60">{ios ? "Use Share, then Add to Home Screen." : "Add it to your home screen or desktop for app-like access."}</p>
      </div>
      {promptEvent && <button type="button" onClick={() => void install()} className="shrink-0 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-white">Install</button>}
      <button type="button" aria-label="Dismiss install message" onClick={() => setDismissed(true)} className="shrink-0 rounded-lg p-1 text-black/50 hover:bg-white/70"><X size={17} /></button>
    </div>
  );
}
