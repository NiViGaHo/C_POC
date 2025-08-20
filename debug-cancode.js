// Debug test for L241231 case

function isValidDateForStamp(year, month, day) {
  if (year < 1950 || year > 2049) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  
  const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  
  if (month === 2) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
    if (day > (isLeap ? 29 : 28)) return false;
  } else if (day > daysInMonth[month - 1]) {
    return false;
  }
  
  return true;
}

function convertYearForStamp(yy) {
  if (yy >= 0 && yy <= 49) return 2000 + yy;
  if (yy >= 50 && yy <= 99) return 1950 + yy;
  return yy;
}

function normalizeToISO(day, month, year) {
  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
}

function parseCanStamp(input) {
  console.log(`\nDebugging input: "${input}"`);
  
  if (!input || typeof input !== 'string') return null;

  const trimmedInput = input.trim();
  const pattern = /^([A-Z]+)?(\d{6})(?:\s+(\d{1,2}):(\d{2}))?(?:\s*([A-Z0-9]*))?$/;
  const match = trimmedInput.match(pattern);
  
  console.log('Pattern match:', match);
  
  if (!match) {
    return { dateISO: null, time: null, batch: null, raw: trimmedInput };
  }
  
  const [, _prefix, dateDigits, hours, minutes, batchCode] = match;
  console.log('Extracted parts:', { _prefix, dateDigits, hours, minutes, batchCode });
  
  const first2 = parseInt(dateDigits.slice(0, 2), 10);
  const middle2 = parseInt(dateDigits.slice(2, 4), 10);
  const last2 = parseInt(dateDigits.slice(4, 6), 10);
  
  console.log('Date components:', { first2, middle2, last2 });
  
  let finalYear = null, finalMonth = null, finalDay = null;
  
  // Try DDMMYY first
  console.log('Trying DDMMYY...');
  if (first2 >= 1 && first2 <= 31 && middle2 >= 1 && middle2 <= 12) {
    console.log('DDMMYY conditions met');
    const day = first2;
    const month = middle2;
    const year = convertYearForStamp(last2);
    
    console.log('DDMMYY attempt:', { day, month, year });
    
    if (isValidDateForStamp(year, month, day)) {
      console.log('DDMMYY is valid');
      finalDay = day;
      finalMonth = month;
      finalYear = year;
    } else {
      console.log('DDMMYY is invalid');
    }
  } else {
    console.log('DDMMYY conditions not met');
  }
  
  // If DDMMYY didn't work, try YYMMDD
  if (finalYear === null) {
    console.log('Trying YYMMDD...');
    const year = convertYearForStamp(first2);
    const month = middle2;
    const day = last2;
    
    console.log('YYMMDD attempt:', { year, month, day });
    
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && isValidDateForStamp(year, month, day)) {
      console.log('YYMMDD is valid');
      finalYear = year;
      finalMonth = month;
      finalDay = day;
    } else {
      console.log('YYMMDD is invalid');
    }
  }
  
  let dateISO = null;
  if (finalYear !== null && finalMonth !== null && finalDay !== null) {
    dateISO = normalizeToISO(finalDay, finalMonth, finalYear);
    console.log('Final dateISO:', dateISO);
  } else {
    console.log('No valid date found');
  }
  
  let time = null;
  if (hours !== undefined && minutes !== undefined) {
    const h = parseInt(hours, 10);
    const m = parseInt(minutes, 10);
    
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }
  }
  
  let batch = null;
  if (batchCode && batchCode.trim()) {
    batch = batchCode.trim();
  }
  
  const result = { dateISO, time, batch, raw: trimmedInput };
  console.log('Final result:', result);
  return result;
}

// Test L241231 specifically
const result = parseCanStamp('L241231');
console.log('\n=== FINAL TEST RESULT ===');
console.log('Input: L241231');
console.log('Expected: { dateISO: "2024-12-31", time: null, batch: null }');
console.log('Got:', result);
console.log('Match?', result.dateISO === '2024-12-31' && result.time === null && result.batch === null);
