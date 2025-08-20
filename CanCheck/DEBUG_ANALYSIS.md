# CanCheck Project Analysis

## 1. File Tree under src/react-app

```
src/react-app/
├── App.tsx
├── main.tsx
├── index.css
├── vite-env.d.ts
├── pages/
│   ├── AuthCallback.tsx
│   ├── Dashboard.tsx
│   ├── Login.tsx
│   ├── Scan.tsx
│   ├── TeamDetail.tsx
│   ├── Teams.tsx
│   └── Verify.tsx
├── components/
│   ├── CameraCapture.tsx
│   ├── DateHighlight.tsx
│   └── FormatChangeModal.tsx
└── utils/
    ├── canCode.ts
    └── dateExtraction.ts
```

Note: No dedicated state management directory - using React hooks and component state.

## 2. State Flow Diagram: Camera → OCR → Verify

```
Camera (CameraCapture)
    ↓ User selects image file
[setState: capturedImage]
    ↓ User clicks "Process Image"
[setState: isUploading = true]
    ↓ OCR Processing (Tesseract.js)
[API Call: /api/scans POST]
    ↓ Backend creates scan record
[Response: scan_id]
    ↓ Navigation
[navigate(`/verify/${scanId}`)]
    ↓ Verify page loads
[fetch(`/api/scans/${id}`)]
    ↓ Extract dates from OCR text
[extractDateFromText(scan.extracted_text)]
    ↓ State in Verify component
[setState: scan, extractionResult, selectedCandidate]
    ↓ User selects/verifies date
[API Call: /api/scans/{id}/verify PUT]
    ↓ Navigation back to dashboard
[navigate('/dashboard')]
```

## 3. Key State Variables Tracked

### CameraCapture Component:
- `capturedImage`: string | null (base64 data URL)
- `isUploading`: boolean (OCR processing state)

### Verify Component:
- `scan`: Scan | null (full scan record from API)
- `extractionResult`: { candidates, bestMatch } | null
- `selectedCandidate`: DateCandidate | null
- `manualDate`: string (manual entry)
- `selectedFormat`: string (date format for manual entry)

### API Payload Keys:
- POST /api/scans: `extractedText`, `confidence`, `scanType`, `detectedDate`, `detectedDateFormat`
- PUT /api/scans/{id}/verify: `verified_date`, `verified_format`
