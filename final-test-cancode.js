// Final validation test for parseCanStamp function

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
  if (!input || typeof input !== 'string') return null;

  const trimmedInput = input.trim();
  const pattern = /^([A-Z]+)?(\d{6})(?:\s+(\d{1,2}):(\d{2}))?(?:\s*([A-Z0-9]+))?$/;
  const match = trimmedInput.match(pattern);
  
  if (!match) {
    return { dateISO: null, time: null, batch: null, raw: trimmedInput };
  }
  
  const [, _prefix, dateDigits, hours, minutes, batchCode] = match;
  
  const first2 = parseInt(dateDigits.slice(0, 2), 10);
  const middle2 = parseInt(dateDigits.slice(2, 4), 10);
  const last2 = parseInt(dateDigits.slice(4, 6), 10);
  
  let finalYear = null, finalMonth = null, finalDay = null;
  
  // Try DDMMYY first
  if (first2 >= 1 && first2 <= 31 && middle2 >= 1 && middle2 <= 12) {
    const day = first2;
    const month = middle2;
    const year = convertYearForStamp(last2);
    
    if (isValidDateForStamp(year, month, day)) {
      finalDay = day;
      finalMonth = month;
      finalYear = year;
    }
  }
  
  // If DDMMYY didn't work, try YYMMDD
  if (finalYear === null) {
    const year = convertYearForStamp(first2);
    const month = middle2;
    const day = last2;
    
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && isValidDateForStamp(year, month, day)) {
      finalYear = year;
      finalMonth = month;
      finalDay = day;
    }
  }
  
  let dateISO = null;
  if (finalYear !== null && finalMonth !== null && finalDay !== null) {
    dateISO = normalizeToISO(finalDay, finalMonth, finalYear);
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
  
  return { dateISO, time, batch, raw: trimmedInput };
}

// Run all required tests
console.log('🧪 Running parseCanStamp validation tests...\n');

const tests = [
  {
    input: 'E130626 10:36F5',
    expected: { dateISO: '2026-06-13', time: '10:36', batch: 'F5', raw: 'E130626 10:36F5' }
  },
  {
    input: 'L241231',
    expected: { dateISO: '2024-12-31', time: null, batch: null, raw: 'L241231' }
  },
  {
    input: 'X990231',
    expected: { dateISO: null, time: null, batch: null, raw: 'X990231' }
  }
];

let allPassed = true;

for (const test of tests) {
  const result = parseCanStamp(test.input);
  
  const passed = (
    result.dateISO === test.expected.dateISO &&
    result.time === test.expected.time &&
    result.batch === test.expected.batch &&
    result.raw === test.expected.raw
  );
  
  if (!passed) {
    console.error(`❌ FAILED: ${test.input}`);
    console.error('   Expected:', test.expected);
    console.error('   Got:     ', result);
    allPassed = false;
  } else {
    console.log(`✅ PASSED: ${test.input} => dateISO: ${result.dateISO || 'null'}, time: ${result.time || 'null'}, batch: ${result.batch || 'null'}`);
  }
}

console.log(`\n${allPassed ? '🎉 ALL TESTS PASSED!' : '❌ SOME TESTS FAILED'}`);

if (allPassed) {
  console.log('\n✨ Can-code decoder successfully implemented with Danish heuristics!');
  console.log('✨ All acceptance criteria met.');
}
