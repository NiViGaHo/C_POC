import type { DateExtraction } from '@/shared/types';
import { parseCanCode } from './canCode';

export interface DateCandidate {
  iso: string;           // ISO 8601 format (YYYY-MM-DD)
  display: string;       // Original format as found
  score: number;         // Confidence score 0-1
  snippet: string;       // Text snippet around the match
  format: string;        // Detected format pattern
  source?: string;       // Source type: "production", "expiry(calc)", etc.
}

export interface DateExtractionResult {
  candidates: DateCandidate[];
  bestMatch: DateCandidate | null;
}

// Danish month names for textual parsing
const DANISH_MONTHS: Record<string, number> = {
  // English
  'jan': 1, 'january': 1,
  'feb': 2, 'february': 2,
  'mar': 3, 'march': 3,
  'apr': 4, 'april': 4,
  'may': 5,
  'jun': 6, 'june': 6,
  'jul': 7, 'july': 7,
  'aug': 8, 'august': 8,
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

const DATE_PATTERNS = [
  // Numeric patterns with various separators
  {
    regex: /\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})\b/g,
    format: 'DD/MM/YYYY',
    parser: (match: RegExpMatchArray) => ({
      day: parseInt(match[1], 10),
      month: parseInt(match[2], 10), // Danish locale: DD/MM
      year: parseInt(match[3], 10)
    }),
    baseScore: 0.8
  },
  {
    regex: /\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2})\b/g,
    format: 'DD/MM/YY',
    parser: (match: RegExpMatchArray) => ({
      day: parseInt(match[1], 10),
      month: parseInt(match[2], 10), // Danish locale: DD/MM
      year: parseInt(match[3], 10) + (parseInt(match[3], 10) > 50 ? 1900 : 2000)
    }),
    baseScore: 0.7
  },
  {
    regex: /\b(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})\b/g,
    format: 'YYYY/MM/DD',
    parser: (match: RegExpMatchArray) => ({
      year: parseInt(match[1], 10),
      month: parseInt(match[2], 10),
      day: parseInt(match[3], 10)
    }),
    baseScore: 0.9
  },
  
  // Textual month patterns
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
  
  // Compact formats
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

function isValidDate(day: number, month: number, year: number): boolean {
  const currentYear = new Date().getFullYear();
  
  // Validate year range
  if (year < 2000 || year > currentYear + 1) {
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
  const contextWords = [
    'date', 'exp', 'expiry', 'expiration', 'expires', 'best', 'use', 'by', 'before',
    'dato', 'udløb', 'bedst', 'inden', 'holdbar', 'mindst', // Danish words
  ];
  
  const contextStart = Math.max(0, matchIndex - 30);
  const contextEnd = Math.min(text.length, matchIndex + matchLength + 30);
  const surroundingText = text.slice(contextStart, contextEnd).toLowerCase();
  
  let contextScore = 0;
  for (const word of contextWords) {
    if (surroundingText.includes(word)) {
      contextScore += 0.1;
    }
  }
  
  return Math.min(contextScore, 0.3); // Max 0.3 bonus from context
}

function getSnippet(text: string, matchIndex: number, matchLength: number): string {
  const snippetStart = Math.max(0, matchIndex - 15);
  const snippetEnd = Math.min(text.length, matchIndex + matchLength + 15);
  let snippet = text.slice(snippetStart, snippetEnd);
  
  if (snippetStart > 0) snippet = '...' + snippet;
  if (snippetEnd < text.length) snippet = snippet + '...';
  
  return snippet;
}

function addDaysToDate(dateString: string, days: number): string {
  const date = new Date(dateString);
  date.setDate(date.getDate() + days);
  return date.toISOString().split('T')[0];
}

function extractCanCodes(text: string): DateCandidate[] {
  const candidates: DateCandidate[] = [];
  
  // Split text into lines and look for can code patterns
  const lines = text.split(/[\n\r]+/);
  
  for (const line of lines) {
    // Split line into potential can code segments
    const segments = line.trim().split(/\s+/);
    
    for (const segment of segments) {
      const canCodeResult = parseCanCode(segment);
      
      if (canCodeResult) {
        const candidate: DateCandidate = {
          iso: canCodeResult.dateISO,
          display: canCodeResult.raw,
          score: 0.9, // High confidence for recognized can codes
          snippet: line.trim(),
          format: 'Can Code',
          source: 'can_code'
        };
        
        candidates.push(candidate);
        console.log('Found can code candidate:', candidate);
      }
    }
  }
  
  return candidates;
}

function parseShelfLifeInfo(text: string): { shelfLifeDays: number | null; startDate: DateCandidate | null } {
  // Look for "Holdbarhedsdage: X" pattern
  const shelfLifeMatch = text.match(/Holdbarhedsdage:\s*(\d+)/i);
  const shelfLifeDays = shelfLifeMatch ? parseInt(shelfLifeMatch[1], 10) : null;
  
  if (!shelfLifeDays) {
    return { shelfLifeDays: null, startDate: null };
  }
  
  // Look for "Start:" followed by a date
  const startPattern = /Start:\s*([^\n\r,;]+)/i;
  const startMatch = text.match(startPattern);
  
  if (!startMatch) {
    return { shelfLifeDays, startDate: null };
  }
  
  const startText = startMatch[1].trim();
  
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
        
        const startDate: DateCandidate = {
          iso,
          display: match[0],
          score: finalScore,
          snippet: startMatch[0],
          format: pattern.format,
          source: 'production'
        };
        
        return { shelfLifeDays, startDate };
      } catch {
        continue;
      }
    }
  }
  
  return { shelfLifeDays, startDate: null };
}

export function extractDateFromText(text: string): DateExtractionResult {
  console.log('Extracting dates from text:', text);
  
  const candidates: DateCandidate[] = [];
  
  // Check for can codes first
  const canCodeCandidates = extractCanCodes(text);
  candidates.push(...canCodeCandidates);
  
  // Check for Danish shelf life calculation 
  const { shelfLifeDays, startDate } = parseShelfLifeInfo(text);
  
  if (shelfLifeDays && startDate) {
    console.log(`Found shelf life info: ${shelfLifeDays} days from start date:`, startDate);
    
    // Add the production (start) date
    candidates.push(startDate);
    
    // Calculate and add the expiry date
    const expiryISO = addDaysToDate(startDate.iso, shelfLifeDays);
    const expiryCandidate: DateCandidate = {
      iso: expiryISO,
      display: `${startDate.display} + ${shelfLifeDays} days`,
      score: startDate.score + 0.1, // Slightly higher score for calculated dates
      snippet: `Holdbarhedsdage: ${shelfLifeDays}, Start: ${startDate.display}`,
      format: `${startDate.format} + ${shelfLifeDays}d`,
      source: 'expiry(calc)'
    };
    
    candidates.push(expiryCandidate);
    console.log('Added calculated expiry date:', expiryCandidate);
  }
  
  // Extract regular date patterns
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
        
        // Skip if this date is already included from shelf life calculation
        if (candidates.some(c => c.iso === iso)) {
          console.log('Date already included from shelf life calculation:', iso);
          continue;
        }
        
        const contextScore = calculateContextScore(text, match.index!, match[0].length);
        const finalScore = Math.min(pattern.baseScore + contextScore, 1.0);
        
        const candidate: DateCandidate = {
          iso,
          display: match[0],
          score: finalScore,
          snippet: getSnippet(text, match.index!, match[0].length),
          format: pattern.format
        };
        
        console.log('Valid date candidate found:', candidate);
        candidates.push(candidate);
        
      } catch (error) {
        console.log('Error parsing match:', error, match[0]);
        continue;
      }
    }
  }
  
  // Sort by score (highest first) and remove duplicates
  candidates.sort((a, b) => b.score - a.score);
  
  // Remove duplicate ISO dates, keeping the highest scored one
  const uniqueCandidates = candidates.reduce((acc: DateCandidate[], current) => {
    const existing = acc.find(c => c.iso === current.iso);
    if (!existing) {
      acc.push(current);
    }
    return acc;
  }, []);
  
  const bestMatch = uniqueCandidates.length > 0 ? uniqueCandidates[0] : null;
  
  const result = {
    candidates: uniqueCandidates,
    bestMatch
  };
  
  console.log('Date extraction result:', result);
  return result;
}

// Legacy compatibility function
export function extractDateFromTextLegacy(text: string): DateExtraction | null {
  const result = extractDateFromText(text);
  
  if (!result.bestMatch) {
    return null;
  }
  
  return {
    date: result.bestMatch.display,
    format: result.bestMatch.format,
    confidence: result.bestMatch.score
  };
}

export function formatDateForDisplay(date: string, format: string): string {
  return `${date} (${format})`;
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
      case 'YYYY/MM/DD':
        return /^\d{4}\/\d{2}\/\d{2}$/.test(date);
      case 'DD Mon YYYY':
        return /^\d{2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}$/i.test(date);
      case 'DD. Mon YYYY':
        return /^\d{2}\.\s*[a-zA-Z]+\s+\d{4}$/i.test(date);
      case 'Mon DD, YYYY':
        return /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{2},\s+\d{4}$/i.test(date);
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

export const commonDateFormats = [
  'DD.MM.YY',
  'DD/MM/YYYY',
  'DD/MM/YY', 
  'YYYY/MM/DD',
  'MM/DD/YYYY',
  'MM/DD/YY',
  'DD Mon YYYY',
  'DD. Mon YYYY',
  'Mon DD, YYYY',
  'YYYYMMDD',
  'DDMMYY',
  'MM-DD-YYYY',
  'DD-MM-YYYY',
  'YYYY-MM-DD'
];
