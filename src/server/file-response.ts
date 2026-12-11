import "server-only";
import { fileSize, openFile } from "./storage";

/**
 * CSP cho trang HTML do người dùng tải lên.
 * - `sandbox allow-scripts` KHÔNG kèm `allow-same-origin`: trang chạy với origin mờ (opaque),
 *   nên script trong trang không đọc được cookie/phiên, localStorage hay gọi API của portal,
 *   kể cả khi người xem mở thẳng URL tệp ở tab mới (không qua iframe).
 *   Không có allow-forms/allow-popups/allow-top-navigation: trang không gửi form, không mở cửa sổ,
 *   không điều hướng được trang portal bên ngoài.
 * - Script/CSS/ảnh/font inline và data: chạy được (trang tự chứa, ảnh base64);
 *   tài nguyên https từ CDN (font, thư viện) cũng được phép vì origin đã bị cô lập.
 * - `connect-src 'none'` + `form-action 'none'`: trang không tự gửi dữ liệu đi bằng fetch/XHR/WebSocket/form.
 * - `frame-ancestors 'self'`: chỉ portal được nhúng trang này.
 */
const HTML_DOCUMENT_CSP = [
  "sandbox allow-scripts",
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval' data: blob: https:",
  "style-src 'unsafe-inline' data: https:",
  "img-src data: blob: https:",
  "font-src data: https:",
  "media-src data: blob: https:",
  "frame-src https:",
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'self'",
].join("; ");

/**
 * Trả tệp dạng stream; inline để đọc trực tiếp, attachment khi tải xuống.
 * Hỗ trợ header Range (206) để trình phát video tua được mà không tải cả tệp.
 */
export async function fileResponse(
  key: string,
  opts: { title: string; mime: string | null; download: boolean; range?: string | null },
): Promise<Response> {
  const ext = key.split(".").pop() ?? "";
  const filename = `${opts.title}${ext ? `.${ext}` : ""}`;
  const disposition = `${opts.download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(filename)}`;
  const stored = opts.mime && !opts.mime.endsWith("/*") ? opts.mime : guessMime(ext);
  const isHtml = /^text\/html\b/i.test(stored);
  // HTML không có charset trong header dễ bị đọc sai tiếng Việt; tệp người dùng gần như luôn là UTF-8
  const contentType = isHtml && !/charset=/i.test(stored) ? "text/html; charset=utf-8" : stored;
  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Content-Disposition": disposition,
    "Cache-Control": "private, max-age=300",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };
  if (isHtml && !opts.download) {
    // Trang HTML người dùng tải lên được xem trong iframe của trình đọc, kể cả khi mở thẳng URL ở tab mới
    headers["Content-Security-Policy"] = HTML_DOCUMENT_CSP;
    headers["Referrer-Policy"] = "no-referrer";
  } else if (contentType.includes("svg") || contentType.includes("html") || contentType.includes("xml")) {
    // SVG/XML (và HTML khi tải xuống) có thể chứa script: chặn hẳn (PDF giữ nguyên để trình xem PDF hoạt động)
    headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox";
  }

  const match = opts.range && !opts.download ? /^bytes=(\d*)-(\d*)$/.exec(opts.range) : null;
  if (match) {
    const size = await fileSize(key);
    let start = match[1] ? Number(match[1]) : size - Number(match[2]);
    let end = match[1] && match[2] ? Number(match[2]) : size - 1;
    if (!match[1]) end = size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end || start >= size) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const { stream } = await openFile(key, { start, end });
    headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
    headers["Content-Length"] = String(end - start + 1);
    return new Response(stream, { status: 206, headers });
  }

  const { stream, size } = await openFile(key);
  headers["Content-Length"] = String(size);
  return new Response(stream, { headers });
}

function guessMime(ext: string): string {
  const map: Record<string, string> = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    svg: "image/svg+xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    mp4: "video/mp4",
    m4v: "video/mp4",
    mov: "video/quicktime",
    webm: "video/webm",
    html: "text/html",
    htm: "text/html",
  };
  return map[ext.toLowerCase()] ?? "application/octet-stream";
}
