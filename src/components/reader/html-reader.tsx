"use client";

import { ExternalLink, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/**
 * Xem trang HTML người dùng tải lên trong iframe cách ly.
 * sandbox chỉ có allow-scripts (KHÔNG allow-same-origin): trang chạy với origin mờ nên không chạm được
 * cookie/phiên của portal. Máy chủ cũng gửi CSP `sandbox allow-scripts` cho tệp HTML, nên mở thẳng URL
 * ở tab mới vẫn bị cô lập như trong iframe.
 * Gắn `#lang=<ngôn ngữ giao diện>` vào URL: trang HTML đa ngôn ngữ đọc hash này để hiện đúng thứ tiếng
 * (trang không đọc được cookie của portal vì origin mờ). Đổi ngôn ngữ chỉ đổi hash, trang tự xử lý.
 */
export function HtmlReader({ url, title }: { url: string; title: string }) {
  const t = useTranslations("reader");
  const locale = useLocale();
  const src = `${url.split("#")[0]}#lang=${encodeURIComponent(locale)}`;
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5" aria-hidden /> {t("htmlSandboxed")}
        </p>
        <Button asChild variant="ghost" size="sm">
          <a href={src} target="_blank" rel="noopener noreferrer">
            <ExternalLink /> {t("openInNewTab")}
          </a>
        </Button>
      </div>
      <iframe
        src={src}
        title={title}
        sandbox="allow-scripts"
        allow="clipboard-write"
        referrerPolicy="no-referrer"
        loading="lazy"
        className="h-[80vh] min-h-[480px] w-full rounded-2xl border-0 bg-white shadow-soft"
      />
    </div>
  );
}
