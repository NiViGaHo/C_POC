import { dateRules } from '@/react-app/config/dateRules';

export interface CanCodeResult {
  dateISO: string;
  time?: string;
  batch?: string;
  raw: string;
}

function isValidDate(year: number, month: number, day: number): boolean {
  // Validate year range (current year + 1 max)
  const currentYear = new Date().getFullYear();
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

function normalizeToISO(year: number, month: number, day: number): string {
  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
}



// Export the normalizeToISO function as requested
export { normalizeToISO };

// Can stamp decoder with Danish heuristics
export interface CanStampResult {
  dateISO: string | null;
  time: string | null;
  batch: string | null;
  raw: string;
  label?: 'E' | 'P' | null;
  kind: 'expiry' | 'production';
  hadExplicitLetter: boolean;
}

function isValidDateForStamp(year: number, month: number, day: number): boolean {
  // Validate year range
  if (year < 1950 || year > 2049) {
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

function convertYearForStamp(yy: number): number {
  // Year: 00–49 → 2000–2049; 50–99 → 1950–1999
  if (yy >= 0 && yy <= 49) {
    return 2000 + yy;
  } else if (yy >= 50 && yy <= 99) {
    return 1950 + yy;
  }
  return yy; // Invalid range
}

/**
 * Parse can stamp with Danish heuristics
 * Pattern: optional E/P prefix/suffix, then 6 digits, optional whitespace, optional HH:MM, optional whitespace/alnum batch
 * Examples:
 * - "E130626 10:36F5" => { dateISO: "2026-06-13", time: "10:36", batch: "F5", raw: "E130626 10:36F5", label: "E", kind: "expiry", hadExplicitLetter: true }
 * - "P241231" => { dateISO: "2024-12-31", time: null, batch: null, raw: "P241231", label: "P", kind: "production", hadExplicitLetter: true }
 * - "130626" => { dateISO: "2026-06-13", time: null, batch: null, raw: "130626", label: null, kind: "expiry", hadExplicitLetter: false }
 */
export function parseCanStamp(input: string): CanStampResult | null {
  if (!input || typeof input !== 'string') {
    return null;
  }

  // Use dateRules for default kind
  const defaultKind: 'expiry' | 'production' = dateRules.canDefaultKind;

  const trimmedInput = input.trim();
  
  let label: 'E' | 'P' | null = null;
  let kind: 'expiry' | 'production' = defaultKind;
  let hadExplicitLetter = false;
  let dateDigits = '';
  let timeAndBatchPart = '';
  
  // Try patterns for E/P letters
  // Leading letter: ^([EP])(\d{6})(.*)$
  const leadingMatch = trimmedInput.match(/^([EP])(\d{6})(.*)$/);
  if (leadingMatch) {
    label = leadingMatch[1] as 'E' | 'P';
    dateDigits = leadingMatch[2];
    timeAndBatchPart = leadingMatch[3];
    kind = label === 'E' ? 'expiry' : 'production';
    hadExplicitLetter = true;
  } else {
    // Trailing letter: ^(\d{6})([EP])(.*)$
    const trailingMatch = trimmedInput.match(/^(\d{6})([EP])(.*)$/);
    if (trailingMatch) {
      dateDigits = trailingMatch[1];
      label = trailingMatch[2] as 'E' | 'P';
      timeAndBatchPart = trailingMatch[3];
      kind = label === 'E' ? 'expiry' : 'production';
      hadExplicitLetter = true;
    } else {
      // Bare 6 digits: ^(\d{6})(.*)$
      const bareMatch = trimmedInput.match(/^(\d{6})(.*)$/);
      if (bareMatch) {
        dateDigits = bareMatch[1];
        timeAndBatchPart = bareMatch[2];
        label = null;
        kind = defaultKind;
        hadExplicitLetter = false;
      }
    }
  }
  
  // If no pattern matched, try legacy pattern for backward compatibility
  if (!dateDigits) {
    const legacyPattern = /^([A-Z]+)?(\d{6})(.*)$/;
    const legacyMatch = trimmedInput.match(legacyPattern);
    
    if (!legacyMatch) {
      return {
        dateISO: null,
        time: null,
        batch: null,
        raw: trimmedInput,
        label: null,
        kind: defaultKind,
        hadExplicitLetter: false
      };
    }
    
    dateDigits = legacyMatch[2];
    timeAndBatchPart = legacyMatch[3];
    label = null;
    kind = defaultKind;
    hadExplicitLetter = false;
  }
  
  // Parse time and batch from the remaining part
  let hours: string | undefined;
  let minutes: string | undefined;
  let batchCode: string | undefined;
  
  const timeAndBatchPattern = /^\s*(\d{1,2}):(\d{2})(?:\s*([A-Z0-9]+))?/;
  const timeAndBatchMatch = timeAndBatchPart.match(timeAndBatchPattern);
  
  if (timeAndBatchMatch) {
    hours = timeAndBatchMatch[1];
    minutes = timeAndBatchMatch[2];
    batchCode = timeAndBatchMatch[3];
  } else {
    // Try just batch code without time
    const batchOnlyPattern = /^\s*([A-Z0-9]+)$/;
    const batchOnlyMatch = timeAndBatchPart.match(batchOnlyPattern);
    if (batchOnlyMatch) {
      batchCode = batchOnlyMatch[1];
    }
  }
  
  // Extract the 6-digit components
  const first2 = parseInt(dateDigits.slice(0, 2), 10);
  const middle2 = parseInt(dateDigits.slice(2, 4), 10);
  const last2 = parseInt(dateDigits.slice(4, 6), 10);
  
  let finalYear: number | null = null;
  let finalMonth: number | null = null;
  let finalDay: number | null = null;
  
  // Try both interpretations and choose the most reasonable one
  let ddmmyyOption: { day: number; month: number; year: number } | null = null;
  let yymmddOption: { day: number; month: number; year: number } | null = null;
  
  // Check DDMMYY interpretation
  if (first2 >= 1 && first2 <= 31 && middle2 >= 1 && middle2 <= 12) {
    const day = first2;
    const month = middle2;
    const year = convertYearForStamp(last2);
    
    if (isValidDateForStamp(year, month, day)) {
      ddmmyyOption = { day, month, year };
    }
  }
  
  // Check YYMMDD interpretation
  const year = convertYearForStamp(first2);
  const month = middle2;
  const day = last2;
  
  if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && isValidDateForStamp(year, month, day)) {
    yymmddOption = { day, month, year };
  }
  
  // Choose the most reasonable interpretation
  // Prefer DDMMYY if it results in a date closer to current time
  // Otherwise prefer YYMMDD (which is more common in can codes)
  const currentYear = new Date().getFullYear();
  
  if (ddmmyyOption && yymmddOption) {
    const ddmmyyDistance = Math.abs(ddmmyyOption.year - currentYear);
    const yymmddDistance = Math.abs(yymmddOption.year - currentYear);
    
    // Prefer the interpretation that gives a year closer to current year
    if (yymmddDistance < ddmmyyDistance) {
      finalYear = yymmddOption.year;
      finalMonth = yymmddOption.month;
      finalDay = yymmddOption.day;
    } else {
      finalYear = ddmmyyOption.year;
      finalMonth = ddmmyyOption.month;
      finalDay = ddmmyyOption.day;
    }
  } else if (ddmmyyOption) {
    finalYear = ddmmyyOption.year;
    finalMonth = ddmmyyOption.month;
    finalDay = ddmmyyOption.day;
  } else if (yymmddOption) {
    finalYear = yymmddOption.year;
    finalMonth = yymmddOption.month;
    finalDay = yymmddOption.day;
  }
  
  // Format date as ISO if valid
  let dateISO: string | null = null;
  if (finalYear !== null && finalMonth !== null && finalDay !== null) {
    dateISO = `${finalYear.toString().padStart(4, '0')}-${finalMonth.toString().padStart(2, '0')}-${finalDay.toString().padStart(2, '0')}`;
  }
  
  // Parse time if present
  let time: string | null = null;
  if (hours !== undefined && minutes !== undefined) {
    const h = parseInt(hours, 10);
    const m = parseInt(minutes, 10);
    
    // Validate time
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }
  }
  
  // Extract batch code (non-empty alphanumeric after time)
  let batch: string | null = null;
  if (batchCode && batchCode.trim()) {
    batch = batchCode.trim();
  }
  
  return {
    dateISO,
    time,
    batch,
    raw: trimmedInput,
    label,
    kind,
    hadExplicitLetter
  };
}

// Unit tests for parseCanStamp
export function runCanStampTests(): boolean {
  console.log('Running can stamp parser tests...');
  
  const tests = [
    {
      input: 'E130626 10:36F5',
      expected: {
        dateISO: '2026-06-13',
        time: '10:36',
        batch: 'F5',
        raw: 'E130626 10:36F5',
        label: 'E',
        kind: 'expiry',
        hadExplicitLetter: true
      }
    },
    {
      input: 'L241231',
      expected: {
        dateISO: '2024-12-31',
        time: null,
        batch: null,
        raw: 'L241231',
        label: null,
        kind: 'expiry',
        hadExplicitLetter: false
      }
    },
    {
      input: 'X990231', // Invalid Feb 31
      expected: {
        dateISO: null,
        time: null,
        batch: null,
        raw: 'X990231',
        label: null,
        kind: 'expiry',
        hadExplicitLetter: false
      }
    },
    {
      input: '010125', // DDMMYY: 01/01/25 -> 2025-01-01
      expected: {
        dateISO: '2025-01-01',
        time: null,
        batch: null,
        raw: '010125',
        label: null,
        kind: 'expiry',
        hadExplicitLetter: false
      }
    },
    {
      input: '250115', // YYMMDD: 25/01/15 -> 1975-01-15
      expected: {
        dateISO: '1975-01-15',
        time: null,
        batch: null,
        raw: '250115',
        label: null,
        kind: 'expiry',
        hadExplicitLetter: false
      }
    },
    {
      input: 'A491231 23:59ABC123', // DDMMYY: 31/12/49 -> 2049-12-31
      expected: {
        dateISO: '2049-12-31',
        time: '23:59',
        batch: 'ABC123',
        raw: 'A491231 23:59ABC123',
        label: null,
        kind: 'expiry',
        hadExplicitLetter: false
      }
    }
  ];
  
  let allPassed = true;
  
  for (const test of tests) {
    const result = parseCanStamp(test.input);
    
    if (!result) {
      console.error(`Test failed: ${test.input} - returned null`);
      allPassed = false;
      continue;
    }
    
    if (result.dateISO !== test.expected.dateISO ||
        result.time !== test.expected.time ||
        result.batch !== test.expected.batch ||
        result.raw !== test.expected.raw ||
        result.label !== test.expected.label ||
        result.kind !== test.expected.kind ||
        result.hadExplicitLetter !== test.expected.hadExplicitLetter) {
      console.error(`Test failed: ${test.input}`);
      console.error('Expected:', test.expected);
      console.error('Got:', result);
      allPassed = false;
    } else {
      console.log(`✓ Test passed: ${test.input} => ${result.dateISO || 'null'}`);
    }
  }
  
  // Test invalid cases
  const invalidTests = [
    '', // Empty string
    '12345', // Too few digits
    '1234567', // Too many digits
    'A130230', // Invalid date (Feb 30) - should fail
    'A131301', // Invalid month (13) - should fail
    'ABC123456DEF', // Valid pattern but invalid date components
  ];
  
  for (const invalidInput of invalidTests) {
    const result = parseCanStamp(invalidInput);
    if (result && result.dateISO !== null) {
      console.error(`Invalid test failed: ${invalidInput} - should return null dateISO but got:`, result.dateISO);
      allPassed = false;
    } else {
      console.log(`✓ Invalid test passed: ${invalidInput} correctly rejected or returned null dateISO`);
    }
  }
  
  console.log(allPassed ? 'All can stamp tests passed!' : 'Some tests failed');
  return allPassed;
}
