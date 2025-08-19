import { useState, useRef, useCallback } from 'react';
import { Camera, X, RotateCcw, Upload } from 'lucide-react';
import { createWorker } from 'tesseract.js';
import { extractDateFromText } from '@/react-app/utils/dateExtraction';

interface CameraCaptureProps {
  onCapture: (scanId: number) => void;
  onClose: () => void;
  scanType: 'document' | 'can';
}

export default function CameraCapture({ onCapture, onClose, scanType }: CameraCaptureProps) {
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setCapturedImage(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const handleUpload = useCallback(async () => {
    if (!capturedImage || !fileInputRef.current?.files?.[0]) return;

    setIsUploading(true);
    try {
      // Perform OCR using Tesseract.js
      const worker = await createWorker('eng');
      const { data: { text, confidence } } = await worker.recognize(fileInputRef.current.files[0]);
      await worker.terminate();
      
      console.log('OCR extracted text:', text);
      console.log('OCR confidence:', confidence);
      
      // Extract date information for documents
      let detectedDate = null;
      let detectedDateFormat = null;
      
      if (scanType === 'document') {
        const dateExtraction = extractDateFromText(text);
        console.log('Date extraction result:', dateExtraction);
        if (dateExtraction.bestMatch) {
          detectedDate = dateExtraction.bestMatch.display;
          detectedDateFormat = dateExtraction.bestMatch.format;
        }
      }
      
      // Send OCR results to backend
      const requestBody = {
        extractedText: text,
        confidence: confidence / 100, // Tesseract returns 0-100, we need 0-1
        scanType: scanType,
        detectedDate: detectedDate,
        detectedDateFormat: detectedDateFormat,
      };
      
      console.log('Sending request body:', requestBody);
      
      const response = await fetch('/api/scans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (response.ok) {
        const result = await response.json();
        console.log('Scan created successfully:', result);
        onCapture(result.scan_id);
      } else {
        const errorText = await response.text();
        console.error('Failed to process scan:', response.status, errorText);
        throw new Error('Failed to process scan');
      }
    } catch (error) {
      console.error('Upload failed:', error);
      alert('Failed to process the image. Please try again.');
    } finally {
      setIsUploading(false);
    }
  }, [capturedImage, onCapture, scanType]);

  const retakePhoto = useCallback(() => {
    setCapturedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">
            {scanType === 'document' ? 'Scan Document' : 'QA Check - Can Bottom'}
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Camera/Preview Area */}
        <div className="aspect-square bg-gray-100 relative overflow-hidden">
          {capturedImage ? (
            <img
              src={capturedImage}
              alt="Captured document"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <Camera className="w-16 h-16 mb-4 text-gray-400" />
              <p className="text-lg font-medium mb-2">
                {scanType === 'document' ? 'Take a photo of the document' : 'Take a photo of the can bottom'}
              </p>
              <p className="text-sm text-center px-4">
                {scanType === 'document' 
                  ? 'Make sure the date information is well-lit and clearly visible for accurate reading'
                  : 'Make sure the date label is well-lit and clearly visible for accurate reading'
                }
              </p>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="p-4 space-y-4">
          {!capturedImage ? (
            <div className="space-y-3">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center px-4 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors touch-target"
              >
                <Camera className="w-5 h-5 mr-2" />
                Choose Photo
              </button>
              
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileSelect}
                className="hidden"
              />
              
              <p className="text-xs text-gray-500 text-center">
                {scanType === 'document' 
                  ? 'Tip: Ensure the document is flat and well-lit for best date detection'
                  : 'Tip: Hold the can steady and ensure good lighting for best date detection'
                }
              </p>
            </div>
          ) : (
            <div className="flex gap-3">
              <button
                onClick={retakePhoto}
                className="flex-1 flex items-center justify-center px-4 py-3 border border-gray-300 text-gray-700 font-semibold rounded-lg hover:bg-gray-50 transition-colors"
              >
                <RotateCcw className="w-5 h-5 mr-2" />
                Retake
              </button>
              
              <button
                onClick={handleUpload}
                disabled={isUploading}
                className="flex-1 flex items-center justify-center px-4 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isUploading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                ) : (
                  <Upload className="w-5 h-5 mr-2" />
                )}
                {isUploading ? 'Processing...' : 'Process Image'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
