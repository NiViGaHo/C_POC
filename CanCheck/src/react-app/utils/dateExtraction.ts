import type { DateExtraction } from '@/shared/types';
import { parseCanStamp } from './canCode';
import { dateRules } from '@/react-app/config/dateRules';
import { formatISOToDisplay } from '@/react-app/services/format';

export interface DateCandidate {
  id: string;            // Unique identifier for this candidate
  iso: string;           // ISO 8601 format (YYYY-MM-DD)
  display: string;       // Original format as found
  score: number;         // Confidence score 0-1
  type: "production" | "expiry(calc)" | "can" | "other"; // Type classification
  snippet: string;       // Text snippet around the match
  format?: string;       // Detected format pattern
  source?: string;       // Source type for compatibility
  time?: string;         // Can timestamp (HH:MM)
  batch?: string;        // Can batch code
}

export interface DateExtractionResult {
  candidates: DateCandidate[];
}

// Enhanced Danish month names for textual parsing (Danish + English)
const DANISH_MONTHS: Record<string, number> = {
  // English
  'jan': 1, 'january': 1,
  'feb': 2, 'february': 2,
  'mar': 3, 'march': 3,
  'apr': 4,
  'may': 5,
  'jun': 6, 'june': 6,
  'jul': 7, 'july': 7,
  'aug': 8,
  'sep': 9, 'september': 9,
  'oct': 10, 'october': 10,
  'nov': 11, 'november': 11,
  'dec': 12, 'december': 12,
  
  // Danish (only different words)
  'januar': 1,
  'februar': 2,
  'marts': 3,
  'maj': 5,
  'juni': 6,
  'juli': 7,
  'oktober': 10
};

// Enhanced date patterns with priority scoring
const DATE_PATTERNS = [
  // A) Numeric patterns as specified
  {
    regex: /\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g,
    format: 'DD.MM.YYYY',
    parser: (match: RegExpMatchArray) => ({
      day: parseInt(match[1], 10),
      month: parseInt(match[2], 10), // Danish locale: DD.MM
      year: parseInt(match[3], 10)
    }),
    baseScore: 0.85
  },
  {
    regex: /\b(\d{1,2})\.(\d{1,2})\.(\d{2})\b/g,
    format: 'DD.MM.YY',
    parser: (match: RegExpMatchArray) => ({
      day: parseInt(match[1], 10),
      month: parseInt(match[2], 10), // Danish locale: DD.MM
      year: parseInt(match[3], 10) + (parseInt(match[3], 10) > 50 ? 1900 : 2000)
    }),
    baseScore: 0.8
  },
  {
    regex: /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g,
    format: 'DD/MM/YYYY',
    parser: (match: RegExpMatchArray) => ({
      day: parseInt(match[1], 10),
      month: parseInt(match[2], 10), // Danish locale: DD/MM
      year: parseInt(match[3], 10)
    }),
    baseScore: 0.8
  },
  {
    regex: /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g,
    format: 'YYYY-MM-DD',
    parser: (match: RegExpMatchArray) => ({
      year: parseInt(match[1], 10),
      month: parseInt(match[2], 10),
      day: parseInt(match[3], 10)
    }),
    baseScore: 0.9
  },
  
  // B) Textual month patterns for Danish and English
  {
    regex: /\b(\d{1,2})\.\s*([a-zA-Z]+)\s+(\d{4})\b/g,
    format: 'DD. Mon YYYY',
    parser: (match: RegExpMatchArray) => {
      const monthName = match[2].toLowerCase();
      const month = DANISH_MONTHS[monthName];
      if (!month) return null;
      
      return {
        day: parseInt(match[1], 10),
        month: month,
        year: parseInt(match[3], 10)
      };
    },
    baseScore: 0.95
  },
  {
    regex: /\b(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})\b/g,
    format: 'DD Mon YYYY',
    parser: (match: RegExpMatchArray) => {
      const monthName = match[2].toLowerCase();
      const month = DANISH_MONTHS[monthName];
      if (!month) return null;
      
      return {
        day: parseInt(match[1], 10),
        month: month,
        year: parseInt(match[3], 10)
      };
    },
    baseScore: 0.95
  },
  {
    regex: /\b([a-zA-Z]+)\s+(\d{1,2}),?\s+(\d{4})\b/g,
    format: 'Mon DD, YYYY',
    parser: (match: RegExpMatchArray) => {
      const monthName = match[1].toLowerCase();
      const month = DANISH_MONTHS[monthName];
      if (!month) return null;
      
      return {
        month: month,
        day: parseInt(match[2], 10),
        year: parseInt(match[3], 10)
      };
    },
    baseScore: 0.9
  },
  
  // Legacy compact formats
  {
    regex: /\b(\d{8})\b/g,
    format: 'YYYYMMDD',
    parser: (match: RegExpMatchArray) => {
      const dateStr = match[1];
      return {
        year: parseInt(dateStr.slice(0, 4), 10),
        month: parseInt(dateStr.slice(4, 6), 10),
        day: parseInt(dateStr.slice(6, 8), 10)
      };
    },
    baseScore: 0.6
  },
  {
    regex: /\b(\d{6})\b/g,
    format: 'DDMMYY',
    parser: (match: RegExpMatchArray) => {
      const dateStr = match[1];
      const year = parseInt(dateStr.slice(4, 6), 10);
      return {
        day: parseInt(dateStr.slice(0, 2), 10),
        month: parseInt(dateStr.slice(2, 4), 10),
        year: year + (year > 50 ? 1900 : 2000)
      };
    },
    baseScore: 0.5
  }
];

// Enhanced context keywords for scoring
const CONTEXT_KEYWORDS = [
  'fakturadato', 'dato', 'udstedt', 'start', 'start:', 'invoice date', 'issued', 'holdbarhedsdage', 'sled',
  'date', 'exp', 'expiry', 'expiration', 'expires', 'best', 'use', 'by', 'before',
  'udløb', 'bedst', 'inden', 'holdbar', 'mindst'
];

function isValidDate(day: number, month: number, year: number): boolean {
  const currentYear = new Date().getFullYear();
  
  // Validate year range (more permissive for business logic)
  if (year < 1950 || year > currentYear + 10) {
    return false;
  }
  
  // Validate month
  if (month < 1 || month > 12) {
    return false;
  }
  
  // Validate day
  if (day < 1 || day > 31) {
    return false;
  }
  
  // Check specific month day limits
  const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  
  // Leap year check for February
  if (month === 2) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
    if (day > (isLeap ? 29 : 28)) {
      return false;
    }
  } else if (day > daysInMonth[month - 1]) {
    return false;
  }
  
  return true;
}

export function normalizeToISO(day: number, month: number, year: number): string {
  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
}

function calculateContextScore(text: string, matchIndex: number, matchLength: number): number {
  const contextStart = Math.max(0, matchIndex - 40);
  const contextEnd = Math.min(text.length, matchIndex + matchLength + 40);
  const surroundingText = text.slice(contextStart, contextEnd).toLowerCase();
  
  let contextScore = 0;
  for (const keyword of CONTEXT_KEYWORDS) {
    if (surroundingText.includes(keyword.toLowerCase())) {
      contextScore += 0.2; // Enhanced keyword bonus as specified
      break; // Don't stack multiple keywords
    }
  }
  
  return Math.min(contextScore, 0.2); // Max 0.2 bonus from context
}

function getSnippet(text: string, matchIndex: number, matchLength: number): string {
  const snippetStart = Math.max(0, matchIndex - 20);
  const snippetEnd = Math.min(text.length, matchIndex + matchLength + 20);
  let snippet = text.slice(snippetStart, snippetEnd);
  
  if (snippetStart > 0) snippet = '...' + snippet;
  if (snippetEnd < text.length) snippet = snippet + '...';
  
  return snippet.trim();
}

function addDaysToDate(dateString: string, days: number): string {
  const date = new Date(dateString + 'T00:00:00.000Z'); // Use UTC to avoid timezone issues
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().split('T')[0];
}

// C) Production-sheet rules implementation
function parseProductionSheetInfo(text: string): { 
  shelfLifeDays: number | null; 
  startDate: DateCandidate | null;
  formatHint: string | null;
} {
  let shelfLifeDays: number | null = null;
  let startDate: DateCandidate | null = null;
  let formatHint: string | null = null;
  
  // Look for shelf life patterns
  const shelfLifePatterns = [
    /Holdbarhedsdage:\s*(\d+)/i,
    /SLED[:\s]*(\d+)d?/i,
    /Shelf\s*life[:\s]*(\d+)\s*days?/i
  ];
  
  for (const pattern of shelfLifePatterns) {
    const match = text.match(pattern);
    if (match) {
      shelfLifeDays = parseInt(match[1], 10);
      console.log(`Found shelf life: ${shelfLifeDays} days`);
      break;
    }
  }
  
  // Look for Start: or Start followed by date+time
  const startPatterns = [
    /Start:\s*([^\n\r,;]+)/i,
    /Start\s+([^\n\r,;]+)/i
  ];
  
  for (const startPattern of startPatterns) {
    const startMatch = text.match(startPattern);
    if (!startMatch) continue;
    
    const startText = startMatch[1].trim();
    console.log(`Found start text: "${startText}"`);
    
    // Try to parse the start date using existing patterns
    for (const pattern of DATE_PATTERNS) {
      const matches = Array.from(startText.matchAll(pattern.regex));
      
      for (const match of matches) {
        try {
          const parsedDate = pattern.parser(match);
          
          if (!parsedDate) continue;
          
          const { day, month, year } = parsedDate;
          
          if (!isValidDate(day, month, year)) continue;
          
          const iso = normalizeToISO(day, month, year);
          const contextScore = 0.2; // Bonus for being in Start: context
          const finalScore = Math.min(pattern.baseScore + contextScore, 1.0);
          
          startDate = {
            id: `production_start_${iso}`,
            iso,
            display: match[0],
            score: finalScore,
            type: 'production',
            snippet: startMatch[0],
            format: pattern.format,
            source: 'production'
          };
          
          console.log(`Parsed production start date:`, startDate);
          break;
        } catch {
          continue;
        }
      }
      
      if (startDate) break;
    }
    
    if (startDate) break;
  }
  
  // Look for format hints like "(DD.MM.YY)" or "(EDD.MM.ÅÅ)"
  formatHint = detectFormatHint(text);
  
  return { shelfLifeDays, startDate, formatHint };
}

// D) Can-stamp rule implementation
function extractCanStampCandidates(text: string): DateCandidate[] {
  const candidates: DateCandidate[] = [];
  
  // Split text into potential segments for can stamp detection
  const words = text.split(/\s+/);
  
  // Also look for patterns that might be split across words (time and batch)
  const fullText = text.replace(/\s+/g, ' ').trim();
  
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    
    // Look for 6-digit blocks possibly with E/P prefix/suffix
    if (/[EP]?\d{6}[EP]?/.test(word) || /\d{6}/.test(word)) {
      // Try parsing just the word first
      let canStampResult = parseCanStamp(word);
      
      // If that doesn't work or doesn't have time/batch, try with next 1-2 words
      if (canStampResult && !canStampResult.time && i + 1 < words.length) {
        const wordWithNext = `${word} ${words[i + 1]}`;
        const resultWithNext = parseCanStamp(wordWithNext);
        if (resultWithNext && resultWithNext.dateISO) {
          canStampResult = resultWithNext;
          
          // Try with one more word if still no batch
          if (!canStampResult.batch && i + 2 < words.length) {
            const wordWithNext2 = `${word} ${words[i + 1]} ${words[i + 2]}`;
            const resultWithNext2 = parseCanStamp(wordWithNext2);
            if (resultWithNext2 && resultWithNext2.dateISO) {
              canStampResult = resultWithNext2;
            }
          }
        }
      }
      
      if (canStampResult && canStampResult.dateISO) {
        // Determine source and score based on kind and explicit letter
        const source = canStampResult.kind === 'production' ? 'production' : 'expiry(print)';
        const score = canStampResult.hadExplicitLetter ? 0.92 : 0.86; // prefer E/P labeled
        
        const candidate: DateCandidate = {
          id: `can:${canStampResult.dateISO}:${canStampResult.kind}:${canStampResult.label ?? 'NA'}`,
          iso: canStampResult.dateISO,
          display: formatISOToDisplay(canStampResult.dateISO, dateRules.defaultPrintFormat),
          score: score,
          type: 'can', // keep if your UI needs the 'can' type tag
          snippet: canStampResult.raw,
          format: dateRules.defaultPrintFormat,
          source: source,
          time: canStampResult.time ?? undefined,
          batch: canStampResult.batch ?? undefined
        };
        
        candidates.push(candidate);
        console.log('Found can stamp candidate:', candidate);
        
        // Log metadata for debugging
        if (canStampResult.time || canStampResult.batch) {
          console.log('Can stamp metadata:', { 
            time: canStampResult.time, 
            batch: canStampResult.batch,
            label: canStampResult.label,
            kind: canStampResult.kind,
            hadExplicitLetter: canStampResult.hadExplicitLetter
          });
        }
      }
    }
  }
  
  return candidates;
}

// Main extraction function with comprehensive business logic
export function extractDateFromText(text: string): DateExtractionResult {
  console.log('🔍 Enhanced date extraction from text:', text);
  
  // Handle empty or invalid input
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    console.log('Empty or invalid input, returning empty candidates');
    return { candidates: [] };
  }
  
  const candidates: DateCandidate[] = [];
  
  try {
    // C) Production-sheet rules
    const { shelfLifeDays, startDate, formatHint } = parseProductionSheetInfo(text);
    
    if (startDate) {
      candidates.push(startDate);
      console.log('Added production start date candidate');
      
      // If both production date and shelf life exist, calculate expiry
      if (shelfLifeDays) {
        const expiryISO = addDaysToDate(startDate.iso, shelfLifeDays);
        const expiryCandidate: DateCandidate = {
          id: `expiry_calc_${expiryISO}_from_${startDate.iso}`,
          iso: expiryISO,
          display: `${startDate.display} + ${shelfLifeDays} days`,
          score: startDate.score + 0.05, // Slightly higher score for calculated dates
          type: 'expiry(calc)',
          snippet: `Holdbarhedsdage: ${shelfLifeDays}, Start: ${startDate.display}`,
          format: `${startDate.format} + ${shelfLifeDays}d`,
          source: 'expiry(calc)'
        };
        
        candidates.push(expiryCandidate);
        console.log('Added calculated expiry date candidate:', expiryCandidate);
      }
    }
    
    // Store format hint for UI (if detected)
    if (formatHint) {
      console.log('Format hint detected:', formatHint);
      // This will be used by the Verify page state
    }
    
    // D) Can-stamp rule
    const canStampCandidates = extractCanStampCandidates(text);
    candidates.push(...canStampCandidates);
    
    // Extract regular date patterns (A & B)
    for (const pattern of DATE_PATTERNS) {
      const matches = Array.from(text.matchAll(pattern.regex));
      console.log(`Pattern ${pattern.format} found ${matches.length} matches:`, matches.map(m => m[0]));
      
      for (const match of matches) {
        try {
          const parsedDate = pattern.parser(match);
          
          if (!parsedDate) {
            console.log('Parser returned null for match:', match[0]);
            continue;
          }
          
          const { day, month, year } = parsedDate;
          
          if (!isValidDate(day, month, year)) {
            console.log(`Invalid date: ${day}/${month}/${year}`);
            continue;
          }
          
          const iso = normalizeToISO(day, month, year);
          
          // Skip if this date is already included from production sheet calculation
          if (candidates.some(c => c.iso === iso)) {
            console.log('Date already included from production sheet calculation:', iso);
            continue;
          }
          
          const contextScore = calculateContextScore(text, match.index!, match[0].length);
          const finalScore = Math.min(pattern.baseScore + contextScore, 1.0);
          
          const candidate: DateCandidate = {
            id: `regular_${pattern.format}_${iso}_${match.index}`,
            iso,
            display: match[0],
            score: finalScore,
            type: 'other',
            snippet: getSnippet(text, match.index!, match[0].length),
            format: pattern.format,
            source: 'other'
          };
          
          console.log('Valid regular date candidate found:', candidate);
          candidates.push(candidate);
          
        } catch (error) {
          console.log('Error parsing match:', error, match[0]);
          continue;
        }
      }
    }
  } catch (error) {
    console.error('Error during date extraction:', error);
    // Continue with whatever candidates we have so far
  }
  
  // De-duplicate by ISO, keep the highest score
  const uniqueCandidates = candidates.reduce((acc: DateCandidate[], current) => {
    const existing = acc.find(c => c.iso === current.iso);
    if (!existing) {
      acc.push(current);
    } else if (current.score > existing.score) {
      // Replace with higher scored candidate
      const index = acc.indexOf(existing);
      acc[index] = current;
    }
    return acc;
  }, []);
  
  // Sort by score (highest first)
  uniqueCandidates.sort((a, b) => b.score - a.score);
  
  const result = {
    candidates: uniqueCandidates
  };
  
  console.log('✅ Enhanced date extraction result:', result);
  return result;
}

/**
 * Pick the best candidate from a list of date candidates
 * @param candidates Array of date candidates
 * @returns The highest scoring candidate or null if empty
 */
export function pickBestCandidate(candidates: DateCandidate[]): DateCandidate | null {
  if (!candidates || candidates.length === 0) {
    return null;
  }
  
  // Find the candidate with the highest score
  return candidates.reduce((best, current) => 
    current.score > best.score ? current : best
  );
}

// Legacy compatibility function
export function extractDateFromTextLegacy(text: string): DateExtraction | null {
  const result = extractDateFromText(text);
  const bestMatch = pickBestCandidate(result.candidates);
  
  if (!bestMatch) {
    return null;
  }
  
  return {
    date: bestMatch.display,
    format: bestMatch.format || 'Unknown',
    confidence: bestMatch.score
  };
}

export function formatDateForDisplay(dateISO: string, format: string): string {
  return formatISOToDisplay(dateISO, format);
}

export function validateDateFormat(date: string, format: string): boolean {
  try {
    // Basic validation - ensure the date string matches the expected format pattern
    switch (format) {
      case 'MM/DD/YYYY':
      case 'DD/MM/YYYY':
        return /^\d{2}\/\d{2}\/\d{4}$/.test(date);
      case 'MM/DD/YY':
      case 'DD/MM/YY':
        return /^\d{2}\/\d{2}\/\d{2}$/.test(date);
      case 'DD.MM.YYYY':
        return /^\d{2}\.\d{2}\.\d{4}$/.test(date);
      case 'DD.MM.YY':
        return /^\d{2}\.\d{2}\.\d{2}$/.test(date);
      case 'YYYY-MM-DD':
        return /^\d{4}-\d{2}-\d{2}$/.test(date);
      case 'YYYY/MM/DD':
        return /^\d{4}\/\d{2}\/\d{2}$/.test(date);
      case 'DD Mon YYYY':
        return /^\d{2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|januar|februar|marts|april|maj|juni|juli|august|september|oktober|november|december)\s+\d{4}$/i.test(date);
      case 'DD. Mon YYYY':
        return /^\d{2}\.\s*[a-zA-Z]+\s+\d{4}$/i.test(date);
      case 'Mon DD, YYYY':
        return /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|januar|februar|marts|april|maj|juni|juli|august|september|oktober|november|december)\s+\d{2},\s+\d{4}$/i.test(date);
      case 'YYYYMMDD':
        return /^\d{8}$/.test(date);
      case 'YYMMDD':
      case 'DDMMYY':
        return /^\d{6}$/.test(date);
      default:
        return false;
    }
  } catch {
    return false;
  }
}

/**
 * Detect format hint from text patterns like "(DD.MM.YY)" or "(EDD.MM.ÅÅ)"
 * Maps Danish ÅÅ to YY for year representation
 */
export function detectFormatHint(text: string): "DD.MM.YY" | "DD.MM.YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD" | null {
  if (!text || typeof text !== 'string') {
    return null;
  }

  // Format hint patterns to look for in parentheses
  const formatPatterns = [
    // DD.MM.YY variants (including Danish ÅÅ mapping)
    {
      regex: /\((?:E?DD?\.MM?\.(?:YY|ÅÅ|åå))\)/i,
      format: 'DD.MM.YY' as const
    },
    // DD.MM.YYYY variants
    {
      regex: /\((?:E?DD?\.MM?\.YYYY)\)/i,
      format: 'DD.MM.YYYY' as const
    },
    // DD/MM/YYYY variants
    {
      regex: /\((?:E?DD?\/MM?\/YYYY)\)/i,
      format: 'DD/MM/YYYY' as const
    },
    // YYYY-MM-DD variants
    {
      regex: /\((?:YYYY-MM?-DD?)\)/i,
      format: 'YYYY-MM-DD' as const
    }
  ];

  // Check each pattern
  for (const pattern of formatPatterns) {
    if (pattern.regex.test(text)) {
      console.log(`Format hint detected: ${pattern.format} from pattern:`, pattern.regex);
      return pattern.format;
    }
  }

  // Also check for unparenthesized format hints in common positions
  const unparenthesizedPatterns = [
    // Look for format indicators at start of lines or after colons
    {
      regex: /(?:^|\n|:\s*)(?:E?DD?\.MM?\.(?:YY|ÅÅ|åå))(?:\s|$)/im,
      format: 'DD.MM.YY' as const
    },
    {
      regex: /(?:^|\n|:\s*)(?:E?DD?\.MM?\.YYYY)(?:\s|$)/im,
      format: 'DD.MM.YYYY' as const
    },
    {
      regex: /(?:^|\n|:\s*)(?:E?DD?\/MM?\/YYYY)(?:\s|$)/im,
      format: 'DD/MM/YYYY' as const
    },
    {
      regex: /(?:^|\n|:\s*)(?:YYYY-MM?-DD?)(?:\s|$)/im,
      format: 'YYYY-MM-DD' as const
    }
  ];

  for (const pattern of unparenthesizedPatterns) {
    if (pattern.regex.test(text)) {
      console.log(`Unparenthesized format hint detected: ${pattern.format}`);
      return pattern.format;
    }
  }

  return null;
}

export const commonDateFormats = [
  'DD.MM.YY',
  'DD.MM.YYYY',
  'DD/MM/YYYY',
  'DD/MM/YY', 
  'YYYY-MM-DD',
  'YYYY/MM/DD',
  'MM/DD/YYYY',
  'MM/DD/YY',
  'DD Mon YYYY',
  'DD. Mon YYYY',
  'Mon DD, YYYY',
  'YYYYMMDD',
  'DDMMYY',
  'MM-DD-YYYY',
  'DD-MM-YYYY'
];
