let sanitizeHtmlLib = null;
try {
  sanitizeHtmlLib = require("sanitize-html");
} catch {
  sanitizeHtmlLib = null;
}

function escapeHtml(text = "") {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fallbackSanitizeHtml(html = "") {
  return String(html)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

function sanitizeRichHtml(html = "") {
  if (!html) return "";
  if (sanitizeHtmlLib) {
    return sanitizeHtmlLib(String(html), {
      allowedTags: [
        "h1", "h2", "h3", "h4", "p", "br", "hr", "strong", "b", "em", "i", "u", "s",
        "del", "blockquote", "pre", "code", "ul", "ol", "li", "a", "table", "thead",
        "tbody", "tr", "th", "td", "span", "div", "mark", "img", "input", "label",
        "sup", "sub",
      ],
      allowedAttributes: {
        a: ["href", "title", "target", "rel"],
        code: ["class", "data-language"],
        pre: ["class"],
        span: ["class", "data-type", "data-latex"],
        div: ["class", "data-callout", "data-type", "data-latex"],
        ul: ["class", "data-type"],
        li: ["class", "data-type", "data-checked"],
        input: ["type", "checked", "disabled"],
        img: ["src", "alt", "title", "width", "height", "class"],
        th: ["colspan", "rowspan"],
        td: ["colspan", "rowspan"],
      },
      allowedSchemes: ["http", "https", "mailto"],
      transformTags: {
        a: (tagName, attribs) => ({
          tagName,
          attribs: {
            ...attribs,
            rel: "noopener noreferrer",
            target: "_blank",
          },
        }),
        input: (tagName, attribs) => {
          if (attribs.type !== "checkbox") return { tagName: "span", attribs: {} };
          return {
            tagName: "input",
            attribs: {
              type: "checkbox",
              ...(attribs.checked !== undefined ? { checked: "checked" } : {}),
            },
          };
        },
      },
    });
  }
  return fallbackSanitizeHtml(html);
}

function stripHtmlToText(html = "") {
  return String(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|pre|blockquote|tr)>/gi, "\n")
    .replace(/<[^>]*>?/gm, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

function sanitizePlainText(text = "", maxLen = 5000) {
  return String(text || "")
    .replace(/\0/g, "")
    .trim()
    .slice(0, maxLen);
}

function sanitizeSlug(raw = "") {
  return String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function isSafeHttpUrl(url = "") {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

module.exports = {
  escapeHtml,
  sanitizeRichHtml,
  stripHtmlToText,
  sanitizePlainText,
  sanitizeSlug,
  isSafeHttpUrl,
};
