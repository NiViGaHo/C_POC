/**
 * OCR text fixtures for Playwright tests
 */

export const SHEET_TEXT = `Production Sheet
Start: 13.06.2025 06:22:39
Quality Control: Passed
Holdbarhedsdage: 365
Batch: ABC123
Temperature: 4°C
Location: Line 3
Operator: John Doe
(DD.MM.YY)`;

export const CAN_TEXT = 'E130626 10:36F5';

export const EMPTY_TEXT = '';

export const COMPLEX_SHEET_TEXT = `PRODUKTIONSRAPPORT
Linje: 3A
Start: 15.12.2024 08:30:15
Slut: 15.12.2024 16:45:23
Produktkode: ABC-456
Holdbarhedsdage: 180
Batch: X789Y
Kvalitetskontrol: Godkendt
Temperatur: 2-4°C
Operatør: Maria Hansen
Format: (DD.MM.YYYY)`;

export const DANISH_TEXT_MONTHS = `Produktdato: 19. juni 2025
Sidste anvendelsesdato: 19 december 2025
Batch: DK2025`;

export const MULTIPLE_DATES_TEXT = `Fakturadato: 01.01.2025
Leveringsdato: 15.01.2025
Sidste dato: 31.12.2025
Start: 10.01.2025 09:00:00
Holdbarhedsdage: 90`;

// Mock scan data for different scenarios
export const MOCK_SCAN_SHEET = {
  id: 1,
  user_id: 'test-user',
  image_url: 'test-sheet.jpg',
  extracted_text: SHEET_TEXT,
  confidence_score: 0.95,
  document_type: 'document',
  is_processing: false,
  detected_date: '13.06.25',
  detected_date_format: 'DD.MM.YY',
  is_verified: false,
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-01T00:00:00Z'
};

export const MOCK_SCAN_CAN = {
  id: 2,
  user_id: 'test-user',
  image_url: 'test-can.jpg',
  extracted_text: CAN_TEXT,
  confidence_score: 0.85,
  document_type: 'can',
  is_processing: false,
  detected_date: '13.06.26',
  detected_date_format: 'DD.MM.YY',
  is_verified: false,
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-01T00:00:00Z'
};

export const MOCK_SCAN_EMPTY = {
  id: 3,
  user_id: 'test-user',
  image_url: 'test-empty.jpg',
  extracted_text: EMPTY_TEXT,
  confidence_score: 0.0,
  document_type: 'document',
  is_processing: false,
  detected_date: null,
  detected_date_format: null,
  is_verified: false,
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-01T00:00:00Z'
};

export const MOCK_SCAN_COMPLEX = {
  id: 4,
  user_id: 'test-user',
  image_url: 'test-complex.jpg',
  extracted_text: COMPLEX_SHEET_TEXT,
  confidence_score: 0.92,
  document_type: 'document',
  is_processing: false,
  detected_date: '15.12.24',
  detected_date_format: 'DD.MM.YY',
  is_verified: false,
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-01T00:00:00Z'
};
