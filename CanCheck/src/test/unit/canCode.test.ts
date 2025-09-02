import { describe, it, expect } from 'vitest';
import { parseCanStamp } from '@/react-app/utils/canCode';
import { extractDateFromText } from '@/react-app/utils/dateExtraction';

describe('parseCanStamp - Enhanced E/P Support', () => {
  describe('Expiry stamps (E prefix)', () => {
    it('should parse E130626 10:36F5 correctly', () => {
      const result = parseCanStamp('E130626 10:36F5');
      
      expect(result).toEqual({
        dateISO: '2026-06-13',
        time: '10:36',
        batch: 'F5',
        raw: 'E130626 10:36F5',
        label: 'E',
        kind: 'expiry',
        hadExplicitLetter: true
      });
    });

    it('should parse E241231 correctly', () => {
      const result = parseCanStamp('E241231');
      
      expect(result).toEqual({
        dateISO: '2024-12-31',
        time: null,
        batch: null,
        raw: 'E241231',
        label: 'E',
        kind: 'expiry',
        hadExplicitLetter: true
      });
    });

    it('should parse trailing E format correctly', () => {
      const result = parseCanStamp('130626E');
      
      expect(result).toEqual({
        dateISO: '2026-06-13',
        time: null,
        batch: null,
        raw: '130626E',
        label: 'E',
        kind: 'expiry',
        hadExplicitLetter: true
      });
    });
  });

  describe('Production stamps (P prefix)', () => {
    it('should parse P130626 correctly', () => {
      const result = parseCanStamp('P130626');
      
      expect(result).toEqual({
        dateISO: '2026-06-13',
        time: null,
        batch: null,
        raw: 'P130626',
        label: 'P',
        kind: 'production',
        hadExplicitLetter: true
      });
    });

    it('should parse P241231 correctly', () => {
      const result = parseCanStamp('P241231');
      
      expect(result).toEqual({
        dateISO: '2024-12-31',
        time: null,
        batch: null,
        raw: 'P241231',
        label: 'P',
        kind: 'production',
        hadExplicitLetter: true
      });
    });

    it('should parse trailing P format correctly', () => {
      const result = parseCanStamp('130626P 10:30A1');
      
      expect(result).toEqual({
        dateISO: '2026-06-13',
        time: '10:30',
        batch: 'A1',
        raw: '130626P 10:30A1',
        label: 'P',
        kind: 'production',
        hadExplicitLetter: true
      });
    });
  });

  describe('Unlabeled stamps (default to expiry)', () => {
    it('should parse 130626 with default kind', () => {
      const result = parseCanStamp('130626');
      
      expect(result).toEqual({
        dateISO: '2026-06-13',
        time: null,
        batch: null,
        raw: '130626',
        label: null,
        kind: 'expiry', // canDefaultKind from dateRules
        hadExplicitLetter: false
      });
    });

    it('should parse 130626 with time and batch', () => {
      const result = parseCanStamp('130626 10:36F5');
      
      expect(result).toEqual({
        dateISO: '2026-06-13',
        time: '10:36',
        batch: 'F5',
        raw: '130626 10:36F5',
        label: null,
        kind: 'expiry',
        hadExplicitLetter: false
      });
    });
  });

  describe('Legacy compatibility', () => {
    it('should parse L241231 correctly (legacy format)', () => {
      const result = parseCanStamp('L241231');
      
      expect(result).toEqual({
        dateISO: '2024-12-31',
        time: null,
        batch: null,
        raw: 'L241231',
        label: null,
        kind: 'expiry',
        hadExplicitLetter: false
      });
    });

    it('should parse with time and batch correctly (legacy)', () => {
      const result = parseCanStamp('A491231 23:59ABC123');
      
      expect(result).toEqual({
        dateISO: '2049-12-31',
        time: '23:59',
        batch: 'ABC123',
        raw: 'A491231 23:59ABC123',
        label: null,
        kind: 'expiry',
        hadExplicitLetter: false
      });
    });
  });

  describe('Error handling', () => {
    it('should handle invalid dates correctly', () => {
      const result = parseCanStamp('E990231'); // Feb 31 is invalid
      
      expect(result).toEqual({
        dateISO: null,
        time: null,
        batch: null,
        raw: 'E990231',
        label: 'E',
        kind: 'expiry',
        hadExplicitLetter: true
      });
    });

    it('should handle empty or invalid input', () => {
      expect(parseCanStamp('')).toBe(null);
      expect(parseCanStamp(null as any)).toBe(null);
      expect(parseCanStamp(undefined as any)).toBe(null);
    });

    it('should handle invalid patterns', () => {
      const invalidResult = parseCanStamp('12345'); // Too few digits
      expect(invalidResult?.dateISO).toBe(null);
    });
  });
});

describe('extractDateFromText - Can Stamp Integration', () => {
  it('should extract E130626 as expiry(print) candidate', () => {
    const result = extractDateFromText('Found expiry date: E130626 10:36F5');
    
    const expiryCandidates = result.candidates.filter(c => c.source === 'expiry(print)');
    expect(expiryCandidates).toHaveLength(1);
    
    const candidate = expiryCandidates[0];
    expect(candidate.iso).toBe('2026-06-13');
    expect(candidate.score).toBe(0.92); // Higher score for explicit letter
    expect(candidate.time).toBe('10:36');
    expect(candidate.batch).toBe('F5');
  });

  it('should extract P130626 as production candidate', () => {
    const result = extractDateFromText('Production date: P241231');
    
    const productionCandidates = result.candidates.filter(c => c.source === 'production');
    expect(productionCandidates).toHaveLength(1);
    
    const candidate = productionCandidates[0];
    expect(candidate.iso).toBe('2024-12-31');
    expect(candidate.score).toBe(0.92); // Higher score for explicit letter
  });

  it('should extract unlabeled 130626 as expiry(print) candidate with lower score', () => {
    const result = extractDateFromText('Date code: 130626');
    
    const expiryCandidates = result.candidates.filter(c => c.source === 'expiry(print)');
    expect(expiryCandidates).toHaveLength(1);
    
    const candidate = expiryCandidates[0];
    expect(candidate.iso).toBe('2026-06-13');
    expect(candidate.score).toBe(0.86); // Lower score for no explicit letter
  });

  it('should prefer candidates with explicit letters over unlabeled ones', () => {
    const result = extractDateFromText('E130626 and also 130626');
    
    const candidates = result.candidates.filter(c => c.iso === '2026-06-13');
    expect(candidates.length).toBeGreaterThanOrEqual(1);
    
    // Sort by score - explicit letter candidate should come first
    const [top] = candidates.sort((a, b) => b.score - a.score);
    expect(top).toBeTruthy();
    expect(top.score).toBe(0.92); // Should be the explicit E candidate
    expect((top as any).source === 'production' || (top as any).source === 'expiry' || (top as any).source === 'expiry(print)').toBe(true);
  });
});

// Test mixed scenarios
describe('Mixed Can Stamp Scenarios', () => {
  it('should handle multiple different stamps in text', () => {
    const result = extractDateFromText('Expiry: E130626, Production: P241231, Other: 010125');
    
    const expiryCandidates = result.candidates.filter(c => c.source === 'expiry(print)');
    const productionCandidates = result.candidates.filter(c => c.source === 'production');
    
    expect(expiryCandidates).toHaveLength(2); // E130626 and 010125 (default to expiry)
    expect(productionCandidates).toHaveLength(1); // P241231
    
    // Check that explicit letter candidates have higher scores
    const explicitCandidates = result.candidates.filter(c => c.score === 0.92);
    const implicitCandidates = result.candidates.filter(c => c.score === 0.86);
    
    expect(explicitCandidates).toHaveLength(2); // E130626 and P241231
    expect(implicitCandidates).toHaveLength(1); // 010125
  });
});


