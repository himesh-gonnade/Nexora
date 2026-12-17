import React, { useMemo } from 'react';
import DOMPurify from 'dompurify';

interface RichTextContentProps {
  content?: string | null;
  className?: string;
}

export const RichTextContent: React.FC<RichTextContentProps> = ({ content, className = '' }) => {
  const sanitized = useMemo(() => {
    if (!content) return '';
    return DOMPurify.sanitize(content, {
      USE_PROFILES: { html: true },
      ADD_ATTR: ['style', 'target', 'rel'],
    });
  }, [content]);

  if (!content || !content.trim()) {
    return null;
  }

  const looksLikeHtml = /<[a-z][\s\S]*>/i.test(content);
  if (!looksLikeHtml) {
    return <p className={`text-sm text-slate-700 whitespace-pre-line leading-relaxed ${className}`}>{content}</p>;
  }

  return (
    <div
      className={`nexora-richtext text-sm text-slate-700 leading-relaxed ${className}`}
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  );
};
