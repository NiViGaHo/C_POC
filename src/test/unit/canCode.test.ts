import { describe, it, expect } from 'vitest';
import { parseCanStamp, parseCanCode } from '@/react-app/utils/canCode';

describe('parseCanStamp', () => {
  it('should parse E130626 10:36F5 correctly', () => {
    const result = parseCanStamp('E130626 10:36F5');
    
    expect(result).toEqual({
      dateISO: '2026-06-13',
      time: '10:36',
      batch: 'F5',
      raw: 'E130626 10:36F5'
    });
  });

  it('should parse L241231 correctly', () => {
    const result = parseCanStamp('L241231');
    
    expect(result).toEqual({
      dateISO: '2024-12-31',
      time: null,
      batch: null,
      raw: 'L241231'
    });
  });

  it('should handle invalid dates correctly', () => {
    const result = parseCanStamp('X990231'); // Feb 31 is invalid
    
    expect(result).toEqual({
      dateISO: null,
      time: null,
      batch: null,
      raw: 'X990231'
    });
  });

  it('should parse DDMMYY format correctly', () => {
    const result = parseCanStamp('A010125'); // 01/01/25 -> 2025-01-01
    
    expect(result).toEqual({
      dateISO: '2025-01-01',
      time: null,
      batch: null,
      raw: 'A010125'
    });
  });

  it('should parse with time and batch correctly', () => {
    const result = parseCanStamp('A491231 23:59ABC123');
    
    expect(result).toEqual({
      dateISO: '2049-12-31',
      time: '23:59',
      batch: 'ABC123',
      raw: 'A491231 23:59ABC123'
    });
  });

  it('should handle empty or invalid input', () => {
    expect(parseCanStamp('')).toBe(null);
    expect(parseCanStamp(null as any)).toBe(null);
    expect(parseCanStamp(undefined as any)).toBe(null);
    
    const invalidResult = parseCanStamp('12345'); // Too few digits
    expect(invalidResult?.dateISO).toBe(null);
  });
});

describe('parseCanCode (legacy)', () => {
  it('should maintain backward compatibility', () => {
    const result = parseCanCode('E130626 10:36F5');
    
    expect(result).toEqual({
      dateISO: '2026-06-13',
      time: '10:36',
      batch: 'F5',
      raw: 'E130626 10:36F5'
    });
  });
});
