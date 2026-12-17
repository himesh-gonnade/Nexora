package com.enterprise.platform.hiring;

import java.util.regex.Pattern;

/**
 * Lightweight allowlist-oriented HTML sanitizer for rich-text job descriptions,
 * responsibilities, and requirements. Strips active content and unsafe attributes
 * while preserving safe TipTap formatting markup.
 */
public final class HtmlSanitizer {

    private static final Pattern DANGEROUS_BLOCK_TAGS = Pattern.compile(
            "(?is)<\\s*(script|iframe|object|embed|style|form|input|button|textarea|select|meta|link|base)[^>]*>.*?<\\s*/\\s*\\1\\s*>");
    private static final Pattern DANGEROUS_SELF_CLOSING_TAGS = Pattern.compile(
            "(?is)<\\s*/?\\s*(script|iframe|object|embed|style|form|input|button|textarea|select|meta|link|base)[^>]*>");
    private static final Pattern EVENT_HANDLER_ATTRS = Pattern.compile(
            "(?is)\\s+on[a-z]+\\s*=\\s*(?:\"[^\"]*\"|'[^']*'|[^\\s>]+)");
    private static final Pattern JS_DATA_URLS = Pattern.compile(
            "(?is)(href|src)\\s*=\\s*(['\"])\\s*(?:javascript|vbscript|data):[^'\"]*\\2");
    private static final Pattern HTML_TAGS = Pattern.compile("<[^>]+>");

    private HtmlSanitizer() {}

    public static String sanitize(String rawHtml) {
        if (rawHtml == null) {
            return null;
        }
        String trimmed = rawHtml.trim();
        if (trimmed.isEmpty()) {
            return "";
        }
        String clean = DANGEROUS_BLOCK_TAGS.matcher(trimmed).replaceAll("");
        clean = DANGEROUS_SELF_CLOSING_TAGS.matcher(clean).replaceAll("");
        clean = EVENT_HANDLER_ATTRS.matcher(clean).replaceAll("");
        clean = JS_DATA_URLS.matcher(clean).replaceAll("$1=\"#\"");
        return clean.trim();
    }

    public static String toPlainText(String html) {
        if (html == null || html.isBlank()) {
            return "";
        }
        String withNewlines = html
                .replaceAll("(?i)<br\\s*/?>", "\n")
                .replaceAll("(?i)</(p|div|li|h1|h2|h3|blockquote)>", "\n");
        String stripped = HTML_TAGS.matcher(withNewlines).replaceAll("");
        return stripped
                .replace("&nbsp;", " ")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replaceAll("\n{3,}", "\n\n")
                .trim();
    }
}
