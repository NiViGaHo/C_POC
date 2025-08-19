interface DateHighlightProps {
  text: string;
}

export default function DateHighlight({ text }: DateHighlightProps) {
  // Common date patterns to highlight
  const datePatterns = [
    /\b\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}\b/g, // MM/DD/YYYY, MM-DD-YY, etc.
    /\b\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2}\b/g, // YYYY/MM/DD, etc.
    /\b\d{2}[\/\-\.]\d{2}[\/\-\.]\d{2,4}\b/g, // DD/MM/YY, etc.
    /\b\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{2,4}\b/gi, // DD Mon YYYY
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},?\s+\d{2,4}\b/gi, // Mon DD, YYYY
    /\b\d{8}\b/g, // YYYYMMDD or DDMMYYYY
    /\b\d{6}\b/g, // YYMMDD or DDMMYY
  ];

  let highlightedText = text;
  let hasDate = false;

  // Apply highlighting for each pattern
  datePatterns.forEach((pattern) => {
    highlightedText = highlightedText.replace(pattern, (match) => {
      hasDate = true;
      return `<mark class="bg-yellow-200 px-1 rounded font-semibold text-yellow-900">${match}</mark>`;
    });
  });

  return (
    <div className="relative">
      {hasDate && (
        <div className="absolute -top-6 right-0 text-xs text-green-700 font-medium bg-green-100 px-2 py-1 rounded">
          📅 Date detected
        </div>
      )}
      <pre 
        className="whitespace-pre-wrap text-gray-800 font-mono text-sm leading-relaxed"
        dangerouslySetInnerHTML={{ __html: highlightedText }}
      />
    </div>
  );
}
