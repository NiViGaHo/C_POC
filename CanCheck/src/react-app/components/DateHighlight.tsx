import React from 'react';

interface DateHighlightProps {
  text: string;
}

export default function DateHighlight({ text }: DateHighlightProps) {
  const datePatterns = [
    /\b\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}\b/g,
    /\b\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2}\b/g,
    /\b\d{2}[\/\-\.]\d{2}[\/\-\.]\d{2,4}\b/g,
    /\b\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{2,4}\b/gi,
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},?\s+\d{2,4}\b/gi,
    /\b\d{8}\b/g,
    /\b\d{6}\b/g,
  ];

  const combined = new RegExp(datePatterns.map(r => `(${r.source})`).join('|'), 'gi');

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let hasDate = false;
  let match: RegExpExecArray | null;

  while ((match = combined.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;

    if (start > lastIndex) {
      parts.push(
        <span key={`t-${lastIndex}`}>{text.slice(lastIndex, start)}</span>
      );
    }

    hasDate = true;
    parts.push(
      <mark key={`m-${start}`} className="bg-yellow-200 px-1 rounded font-semibold text-yellow-900">
        {text.slice(start, end)}
      </mark>
    );

    lastIndex = end;
  }

  if (lastIndex < text.length) {
    parts.push(<span key={`t-${lastIndex}`}>{text.slice(lastIndex)}</span>);
  }

  return (
    <div className="relative">
      {hasDate && (
        <div className="absolute -top-6 right-0 text-xs text-green-700 font-medium bg-green-100 px-2 py-1 rounded">
          📅 Date detected
        </div>
      )}
      <pre className="whitespace-pre-wrap text-gray-800 font-mono text-sm leading-relaxed">
        {parts}
      </pre>
    </div>
  );
}
