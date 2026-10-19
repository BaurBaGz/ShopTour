"use client";

import { track } from "@/lib/analytics";
import { useT } from "@/lib/i18n/client";
import { showToast } from "@/lib/toast";

/** «Поделиться» витриной: системное меню на телефоне, иначе — копирование ссылки */
export function ShareStoreButton({ slug, name, storeId, className }: { slug: string; name: string; storeId?: string; className?: string }) {
  const t = useT();
  const share = async () => {
    const url = `${window.location.origin}/s/${slug}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${name} — ShopTour`, url });
        if (storeId) track({ type: "share", storeId });
        return;
      } catch (error) {
        // Закрыли меню — ничего не делаем; иначе пробуем скопировать
        if ((error as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      if (storeId) track({ type: "share", storeId });
      showToast({ message: t.store.shareCopied });
    } catch {
      showToast({ message: url });
    }
  };

  return (
    <button
      type="button"
      onClick={() => void share()}
      className={className ?? "rounded-full bg-white/10 px-4 py-2 font-medium backdrop-blur-sm transition hover:bg-white/20"}
    >
      {t.store.share}
    </button>
  );
}
