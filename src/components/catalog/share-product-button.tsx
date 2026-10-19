"use client";

import { track } from "@/lib/analytics";
import { useT } from "@/lib/i18n/client";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils/cn";

type ShareProductButtonProps = {
  productId: string;
  /** Текст сообщения: название, цена, магазин */
  text: string;
  /** icon — круглая кнопка для нижней панели на телефоне */
  variant?: "full" | "icon";
  className?: string;
};

function ShareIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  );
}

/** «Поделиться» товаром: системное меню на телефоне (WhatsApp, Telegram…), на компьютере — копирование ссылки */
export function ShareProductButton({ productId, text, variant = "full", className }: ShareProductButtonProps) {
  const t = useT();
  const share = async () => {
    const url = `${window.location.origin}/products/${productId}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: text, text, url });
        track({ type: "share", productId });
        return;
      } catch (error) {
        // Закрыли меню — ничего не делаем; иначе пробуем скопировать
        if ((error as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      track({ type: "share", productId });
      showToast({ message: t.productPage.shareCopied });
    } catch {
      showToast({ message: url });
    }
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={() => void share()}
        aria-label={t.productPage.share}
        className={cn("flex h-11 w-11 items-center justify-center rounded-full text-stone-700 ring-1 ring-stone-200", className)}
      >
        <ShareIcon className="h-5 w-5" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void share()}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50",
        className,
      )}
    >
      <ShareIcon className="h-5 w-5" />
      {t.productPage.share}
    </button>
  );
}
