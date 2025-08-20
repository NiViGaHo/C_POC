import { http, HttpResponse } from 'msw';
import { SHEET_TEXT, CAN_TEXT, EMPTY_TEXT } from '@/test/fixtures/ocrText';

// Simple in-memory store for test data
let scanIdCounter = 1;
const mockScans: Record<string, any> = {};

export const handlers = [
  // POST /api/scans - Create new scan
  http.post('/api/scans', async ({ request }) => {
    const body = await request.json() as any;
    const scanId = scanIdCounter++;
    
    // Get mock OCR text from global window variable
    const mockOcrText = (window as any).__MOCK_OCR_TEXT__ || body.extractedText || '';
    
    // Create mock scan record
    const mockScan = {
      id: scanId,
      user_id: 'test-user',
      image_url: 'test://image.jpg',
      extracted_text: mockOcrText,
      confidence_score: body.confidence || 0.99,
      document_type: mockOcrText === CAN_TEXT ? 'can' : 'document',
      is_processing: false,
      detected_date: body.detectedDate || null,
      detected_date_format: body.detectedDateFormat || null,
      is_verified: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    
    // Store in mock database
    mockScans[scanId] = mockScan;
    
    return HttpResponse.json({ 
      scan_id: scanId, 
      id: scanId,
      message: "Scan completed successfully" 
    });
  }),

  // GET /api/scans/:id - Get specific scan
  http.get('/api/scans/:id', ({ params }) => {
    const scanId = params.id as string;
    const scan = mockScans[parseInt(scanId)];
    
    if (!scan) {
      return new HttpResponse(null, { status: 404 });
    }
    
    return HttpResponse.json(scan);
  }),

  // PUT /api/scans/:id/verify - Update scan verification
  http.put('/api/scans/:id/verify', async ({ params, request }) => {
    const scanId = params.id as string;
    const body = await request.json() as any;
    const scan = mockScans[parseInt(scanId)];
    
    if (!scan) {
      return new HttpResponse(null, { status: 404 });
    }
    
    // Update scan with verification data
    scan.detected_date = body.verified_date;
    scan.detected_date_format = body.verified_format;
    scan.is_verified = true;
    scan.updated_at = new Date().toISOString();
    
    return HttpResponse.json({ success: true });
  }),

  // GET /api/scans - Get user's scans
  http.get('/api/scans', () => {
    const scans = Object.values(mockScans);
    return HttpResponse.json(scans);
  }),

  // Catch-all for other API endpoints
  http.get('/api/*', () => {
    return HttpResponse.json({ success: true });
  }),

  http.post('/api/*', () => {
    return HttpResponse.json({ success: true });
  }),

  http.put('/api/*', () => {
    return HttpResponse.json({ success: true });
  }),

  http.delete('/api/*', () => {
    return HttpResponse.json({ success: true });
  }),
];
