import { useState, useRef, useCallback } from 'react';
import { Camera, X, RotateCcw, Upload } from 'lucide-react';
import { createWorker, PSM } from 'tesseract.js';
import { extractDateFromText, pickBestCandidate } from '@/react-app/utils/dateExtraction';
import { parseCanCode } from '@/react-app/utils/canCode';
import { useScanSession, convertDateCandidateToScanCandidate } from '@/react-app/state/scanSession';
import { isTestMode, getMockOcrText } from '@/react-app/testing/testMode';

// Helper to create toast notifications with test-mode friendly durations
const createToast = (message: string, type: 'success' | 'error' | 'info' = 'info', duration?: number) => {
  const defaultDuration = isTestMode() ? 2000 : (type === 'error' ? 5000 : type === 'success' ? 4000 : 3000);
  const toastDuration = duration ?? defaultDuration;
  
  const toast = document.createElement('div');
  toast.className = `fixed top-4 right-4 px-4 py-2 rounded-lg shadow-lg z-50 text-white ${
    type === 'success' ? 'bg-green-500' : 
    type === 'error' ? 'bg-red-500' : 'bg-blue-500'
  }`;
  toast.textContent = message;
  
  if (type === 'success') {
    toast.setAttribute('data-testid', 'toast-success');
  } else if (type === 'error') {
    toast.setAttribute('data-testid', 'toast-error');
  }
  
  document.body.appendChild(toast);
  setTimeout(() => {
    if (document.body.contains(toast)) {
      document.body.removeChild(toast);
    }
  }, toastDuration);
};

interface CameraCaptureProps {
  onCapture: (scanId: number) => void;
  onClose: () => void;
  scanType: 'document' | 'can';
}

// OCR mode detection heuristics
function detectOcrMode(file: File): Promise<'sheet' | 'stamp'> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const img = new Image();
    
    img.onload = () => {
      // Resize for analysis
      const analysisSize = 200;
      canvas.width = analysisSize;
      canvas.height = analysisSize;
      ctx.drawImage(img, 0, 0, analysisSize, analysisSize);
      
      const imageData = ctx.getImageData(0, 0, analysisSize, analysisSize);
      const data = imageData.data;
      
      // Convert to grayscale and analyze
      let totalPixels = 0;
      let darkPixels = 0;
      let textRegions = 0;
      let digitLikeRegions = 0;
      
      // Sample grid analysis
      const step = 10;
      for (let y = 0; y < analysisSize; y += step) {
        for (let x = 0; x < analysisSize; x += step) {
          const idx = (y * analysisSize + x) * 4;
          const gray = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
          
          totalPixels++;
          if (gray < 128) {
            darkPixels++;
            
            // Check local area for text characteristics
            let localDark = 0;
            let localTotal = 0;
            for (let dy = -step; dy <= step; dy += 2) {
              for (let dx = -step; dx <= step; dx += 2) {
                const ny = y + dy;
                const nx = x + dx;
                if (ny >= 0 && ny < analysisSize && nx >= 0 && nx < analysisSize) {
                  const nIdx = (ny * analysisSize + nx) * 4;
                  const nGray = 0.299 * data[nIdx] + 0.587 * data[nIdx + 1] + 0.114 * data[nIdx + 2];
                  localTotal++;
                  if (nGray < 128) localDark++;
                }
              }
            }
            
            const density = localDark / localTotal;
            if (density > 0.1 && density < 0.7) {
              textRegions++;
              
              // Rough digit detection - look for compact, isolated regions
              if (density < 0.4) {
                digitLikeRegions++;
              }
            }
          }
        }
      }
      
      const textDensity = textRegions / totalPixels;
      const digitRatio = digitLikeRegions / Math.max(textRegions, 1);
      
      console.log(`OCR Mode Detection Analysis:`, {
        textDensity: textDensity.toFixed(3),
        digitRatio: digitRatio.toFixed(3),
        darkPixelRatio: (darkPixels / totalPixels).toFixed(3)
      });
      
      // Heuristics: low text density + high digit ratio = stamp mode
      const isStampMode = textDensity < 0.05 && digitRatio > 0.6;
      
      resolve(isStampMode ? 'stamp' : 'sheet');
    };
    
    img.src = URL.createObjectURL(file);
  });
}

export default function CameraCapture({ onCapture, onClose, scanType }: CameraCaptureProps) {
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [detectedOcrMode, setDetectedOcrMode] = useState<'sheet' | 'stamp' | null>(null);
  const [manualOcrMode, setManualOcrMode] = useState<'sheet' | 'stamp' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { 
    setImageUrl, 
    setOcrResult, 
    setCandidates, 
    setScanId, 
    setScanType,
    setProcessingTimes,
    setOcrMode 
  } = useScanSession();

  const handleFileSelect = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const imageUrl = e.target?.result as string;
        setCapturedImage(imageUrl);
        setImageUrl(imageUrl);
        setScanType(scanType);
        
        // Auto-detect OCR mode
        try {
          const detectedMode = await detectOcrMode(file);
          setDetectedOcrMode(detectedMode);
          console.log(`Auto-detected OCR mode: ${detectedMode}`);
        } catch (error) {
          console.warn('Failed to detect OCR mode:', error);
          setDetectedOcrMode(scanType === 'can' ? 'stamp' : 'sheet');
        }
      };
      reader.readAsDataURL(file);
    }
  }, [setImageUrl, setScanType, scanType]);

  // Enhanced image preprocessing with EXIF orientation, adaptive thresholding, and deskewing
  const preprocessImage = useCallback(async (file: File, mode: 'sheet' | 'stamp'): Promise<File> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      const img = new Image();
      
      // EXIF orientation fix
      const fixExifOrientation = async (imageFile: File): Promise<HTMLImageElement> => {
        return new Promise((resolveImg) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            const arrayBuffer = e.target?.result as ArrayBuffer;
            const dataView = new DataView(arrayBuffer);
            
            let orientation = 1; // Default orientation
            
            // Check for EXIF data
            if (dataView.getUint16(0, false) === 0xFFD8) {
              let offset = 2;
              while (offset < dataView.byteLength) {
                const marker = dataView.getUint16(offset, false);
                offset += 2;
                
                if (marker === 0xFFE1) {
                  dataView.getUint16(offset, false); // exifLength
                  offset += 2;
                  
                  if (dataView.getUint32(offset + 4, false) === 0x45786966) {
                    const little = dataView.getUint16(offset + 10, false) === 0x4949;
                    
                    const ifdOffset = dataView.getUint32(offset + 14, little);
                    const tagCount = dataView.getUint16(offset + 18 + ifdOffset, little);
                    
                    for (let i = 0; i < tagCount; i++) {
                      const tagOffset = offset + 20 + ifdOffset + i * 12;
                      if (dataView.getUint16(tagOffset, little) === 0x0112) {
                        orientation = dataView.getUint16(tagOffset + 8, little);
                        break;
                      }
                    }
                  }
                  break;
                } else if ((marker & 0xFF00) !== 0xFF00) {
                  break;
                }
              }
            }
            
            img.onload = () => {
              // Apply orientation transform
              let { width, height } = img;
              
              if (orientation > 4) {
                [width, height] = [height, width];
              }
              
              canvas.width = width;
              canvas.height = height;
              
              switch (orientation) {
                case 2:
                  ctx.transform(-1, 0, 0, 1, width, 0);
                  break;
                case 3:
                  ctx.transform(-1, 0, 0, -1, width, height);
                  break;
                case 4:
                  ctx.transform(1, 0, 0, -1, 0, height);
                  break;
                case 5:
                  ctx.transform(0, 1, 1, 0, 0, 0);
                  break;
                case 6:
                  ctx.transform(0, 1, -1, 0, height, 0);
                  break;
                case 7:
                  ctx.transform(0, -1, -1, 0, height, width);
                  break;
                case 8:
                  ctx.transform(0, -1, 1, 0, 0, width);
                  break;
              }
              
              ctx.drawImage(img, 0, 0);
              resolveImg(img);
            };
            
            img.src = URL.createObjectURL(imageFile);
          };
          reader.readAsArrayBuffer(imageFile);
        });
      };
      
      fixExifOrientation(file).then(() => {
        // Determine upscale factor based on mode
        const scale = mode === 'stamp' ? 2.0 : 1.5; // Higher scale for stamp mode
        const finalWidth = canvas.width * scale;
        const finalHeight = canvas.height * scale;
        
        // Create temporary canvas for processing
        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d')!;
        tempCanvas.width = finalWidth;
        tempCanvas.height = finalHeight;
        
        // Upscale with appropriate interpolation
        tempCtx.imageSmoothingEnabled = mode === 'sheet';
        tempCtx.imageSmoothingQuality = 'high';
        tempCtx.drawImage(canvas, 0, 0, finalWidth, finalHeight);
        
        // Get image data for advanced processing
        const imageData = tempCtx.getImageData(0, 0, finalWidth, finalHeight);
        const data = imageData.data;
        
        // Convert to grayscale first
        const grayData = new Uint8ClampedArray(finalWidth * finalHeight);
        for (let i = 0; i < data.length; i += 4) {
          const gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
          grayData[i / 4] = gray;
        }
        
        // Apply adaptive thresholding (Otsu's method)
        const applyOtsuThreshold = (grayPixels: Uint8ClampedArray): number => {
          const histogram = new Array(256).fill(0);
          
          // Build histogram
          for (let i = 0; i < grayPixels.length; i++) {
            histogram[grayPixels[i]]++;
          }
          
          const total = grayPixels.length;
          let sum = 0;
          for (let i = 0; i < 256; i++) {
            sum += i * histogram[i];
          }
          
          let sumB = 0;
          let wB = 0;
          let wF = 0;
          let mB = 0;
          let mF = 0;
          let max = 0;
          let between = 0;
          let threshold1 = 0;
          let threshold2 = 0;
          
          for (let i = 0; i < 256; i++) {
            wB += histogram[i];
            if (wB === 0) continue;
            
            wF = total - wB;
            if (wF === 0) break;
            
            sumB += i * histogram[i];
            mB = sumB / wB;
            mF = (sum - sumB) / wF;
            
            between = wB * wF * (mB - mF) * (mB - mF);
            
            if (between >= max) {
              threshold1 = i;
              if (between > max) {
                threshold2 = i;
              }
              max = between;
            }
          }
          
          return (threshold1 + threshold2) / 2;
        };
        
        const threshold = mode === 'stamp' ? 
          applyOtsuThreshold(grayData) : 
          Math.min(applyOtsuThreshold(grayData) + 20, 200); // Slightly higher threshold for sheets
        
        // Apply threshold and convert back to RGBA
        for (let i = 0; i < grayData.length; i++) {
          const binary = grayData[i] > threshold ? 255 : 0;
          const pixelIndex = i * 4;
          data[pixelIndex] = binary;     // R
          data[pixelIndex + 1] = binary; // G
          data[pixelIndex + 2] = binary; // B
          data[pixelIndex + 3] = 255;    // A
        }
        
        // Simple deskew detection and correction (basic implementation)
        const detectSkew = (imageData: ImageData): number => {
          // Simplified skew detection - look for horizontal line patterns
          const { width, height, data } = imageData;
          const step = Math.max(1, Math.floor(height / 50));
          let totalAngle = 0;
          let measurements = 0;
          
          for (let y = step; y < height - step; y += step) {
            let whitePixels = 0;
            for (let x = 0; x < width; x++) {
              const idx = (y * width + x) * 4;
              if (data[idx] > 128) whitePixels++;
            }
            
            // If this line has text (not too many white pixels), analyze it
            if (whitePixels < width * 0.8) {
              // Simple angle estimation (very basic)
              let leftEdge = -1, rightEdge = -1;
              for (let x = 0; x < width; x++) {
                const idx = (y * width + x) * 4;
                if (data[idx] < 128) {
                  if (leftEdge === -1) leftEdge = x;
                  rightEdge = x;
                }
              }
              
              if (leftEdge !== -1 && rightEdge !== -1 && rightEdge - leftEdge > width * 0.1) {
                // Compare with similar line above/below for angle
                const compareY = Math.min(height - 1, y + step);
                let compareLine = { left: -1, right: -1 };
                
                for (let x = 0; x < width; x++) {
                  const idx = (compareY * width + x) * 4;
                  if (data[idx] < 128) {
                    if (compareLine.left === -1) compareLine.left = x;
                    compareLine.right = x;
                  }
                }
                
                if (compareLine.left !== -1) {
                  const angle = Math.atan2(compareLine.left - leftEdge, step) * 180 / Math.PI;
                  if (Math.abs(angle) < 10) { // Only consider reasonable angles
                    totalAngle += angle;
                    measurements++;
                  }
                }
              }
            }
          }
          
          return measurements > 0 ? totalAngle / measurements : 0;
        };
        
        tempCtx.putImageData(imageData, 0, 0);
        
        // Apply deskew if angle is significant
        const skewAngle = detectSkew(imageData);
        if (Math.abs(skewAngle) > 2) {
          console.log(`Applying deskew correction: ${skewAngle.toFixed(2)}°`);
          
          const correctionCanvas = document.createElement('canvas');
          const correctionCtx = correctionCanvas.getContext('2d')!;
          correctionCanvas.width = finalWidth;
          correctionCanvas.height = finalHeight;
          
          // Fill with white background
          correctionCtx.fillStyle = 'white';
          correctionCtx.fillRect(0, 0, finalWidth, finalHeight);
          
          // Apply rotation
          correctionCtx.translate(finalWidth / 2, finalHeight / 2);
          correctionCtx.rotate(-skewAngle * Math.PI / 180);
          correctionCtx.translate(-finalWidth / 2, -finalHeight / 2);
          correctionCtx.drawImage(tempCanvas, 0, 0);
          
          // Copy corrected image back
          tempCtx.clearRect(0, 0, finalWidth, finalHeight);
          tempCtx.drawImage(correctionCanvas, 0, 0);
        }
        
        // Finalize processing
        canvas.width = finalWidth;
        canvas.height = finalHeight;
        ctx.drawImage(tempCanvas, 0, 0);
        
        // Convert to blob and create file
        canvas.toBlob((blob) => {
          const processedFile = new File([blob!], file.name, {
            type: 'image/png',
            lastModified: Date.now(),
          });
          resolve(processedFile);
        }, 'image/png');
      });
    });
  }, []);

  const handleUpload = useCallback(async () => {
    if (!capturedImage || !fileInputRef.current?.files?.[0]) return;

    setIsUploading(true);
    
    // Record processing start time
    const processingStartTime = Date.now();
    setProcessingTimes(processingStartTime);
    
    // 🐛 DEBUG: OCR Start
    console.log('🚀 OCR START:', {
      timestamp: new Date().toISOString(),
      scanType: scanType,
      fileSize: fileInputRef.current.files[0].size,
      fileName: fileInputRef.current.files[0].name
    });
    
    // Toast notification for OCR start
    createToast('🚀 Starting OCR processing...', 'info');
    
    try {
      let imageToProcess = fileInputRef.current.files[0];
      
      // Determine final OCR mode (manual override or detected)
      const finalOcrMode = manualOcrMode || detectedOcrMode || (scanType === 'can' ? 'stamp' : 'sheet');
      
      // Store OCR mode in session state
      setOcrMode(finalOcrMode);
      
      console.log(`Using OCR mode: ${finalOcrMode} (detected: ${detectedOcrMode}, manual: ${manualOcrMode})`);
      
      let text: string;
      let confidence: number;
      
      // Check if we're in test mode and use mock data if available
      if (isTestMode()) {
        const mockText = getMockOcrText();
        if (mockText) {
          console.log('🧪 Test mode: Using mock OCR text:', mockText);
          text = mockText;
          confidence = 99; // High confidence for test data
        } else {
          // Fallback mock data based on scan type
          if (scanType === 'can') {
            text = 'E130626 10:36F5';
          } else {
            text = `Production Sheet
Start: 13.06.2025 06:22:39
Quality Control: Passed
Holdbarhedsdage: 365
Batch: ABC123`;
          }
          confidence = 99;
          console.log('🧪 Test mode: Using fallback mock data for', scanType);
        }
      } else {
        // Enhanced preprocessing based on OCR mode
        console.log(`Preprocessing image for ${finalOcrMode} mode...`);
        imageToProcess = await preprocessImage(fileInputRef.current.files[0], finalOcrMode);
        
        // Configure Tesseract worker based on OCR mode
        let worker;
        if (finalOcrMode === 'stamp') {
          // Specialized configuration for can bottom/stamp text
          worker = await createWorker('eng');
          await worker.setParameters({
            tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 :',
            preserve_interword_spaces: '1',
            tessedit_pageseg_mode: PSM.SPARSE_TEXT,
            tessedit_create_hocr: '0',
            tessedit_create_tsv: '0',
            tessedit_create_pdf: '0',
            tessedit_create_wordstrings: '0',
            tessedit_create_boxfile: '0',
            load_system_dawg: '0',
            load_freq_dawg: '0',
            load_punc_dawg: '0',
            load_number_dawg: '0',
            load_unambig_dawg: '0',
            load_bigram_dawg: '0',
            load_fixed_length_dawgs: '0',
            wordrec_enable_assoc: '0',
          });
        } else {
          // Enhanced configuration for dense document text
          worker = await createWorker('eng');
          await worker.setParameters({
            tessedit_pageseg_mode: PSM.AUTO,
            preserve_interword_spaces: '1',
            tessedit_create_hocr: '0',
            tessedit_create_tsv: '0',
            tessedit_create_pdf: '0',
          });
        }
        
        const { data: { text: ocrText, confidence: ocrConfidence } } = await worker.recognize(imageToProcess);
        await worker.terminate();
        
        text = ocrText;
        confidence = ocrConfidence;
      }
      
      // Store OCR results in session state
      setOcrResult(text, confidence);
      
      // 🐛 DEBUG: OCR Success
      console.log('✅ OCR SUCCESS:', {
        timestamp: new Date().toISOString(),
        extractedTextLength: text.length,
        confidence: confidence,
        preview: text.substring(0, 100) + (text.length > 100 ? '...' : '')
      });
      
      console.log('OCR extracted text:', text);
      console.log('OCR confidence:', confidence);
      
      // Extract date information and store candidates in session
      let detectedDate = null;
      let detectedDateFormat = null;
      let canMeta = null;
      
      if (scanType === 'document') {
        const dateExtraction = extractDateFromText(text);
        const candidates = dateExtraction.candidates.map(convertDateCandidateToScanCandidate);
        setCandidates(candidates);
        
        const bestMatch = pickBestCandidate(dateExtraction.candidates);
        console.log('Date extraction result:', dateExtraction);
        if (bestMatch) {
          detectedDate = bestMatch.display;
          detectedDateFormat = bestMatch.format;
        }
      } else if (scanType === 'can') {
        const canCodeResult = parseCanCode(text);
        console.log('Parsed can code result:', canCodeResult);
        
        // Also extract regular date patterns for cans
        const dateExtraction = extractDateFromText(text);
        const candidates = dateExtraction.candidates.map(convertDateCandidateToScanCandidate);
        setCandidates(candidates);
        
        if (canCodeResult && canCodeResult.dateISO) {
          // Format ISO date (YYYY-MM-DD) to DD.MM.YY
          const isoDate = new Date(canCodeResult.dateISO);
          const day = isoDate.getDate().toString().padStart(2, '0');
          const month = (isoDate.getMonth() + 1).toString().padStart(2, '0');
          const year = isoDate.getFullYear().toString().slice(-2);
          
          detectedDate = `${day}.${month}.${year}`;
          detectedDateFormat = 'DD.MM.YY';
          
          // Include can metadata if available
          if (canCodeResult.time || canCodeResult.batch) {
            canMeta = {
              time: canCodeResult.time || null,
              batch: canCodeResult.batch || null
            };
          }
        }
      }
      
      // Send OCR results to backend
      const requestBody = {
        extractedText: text,
        confidence: confidence / 100, // Tesseract returns 0-100, we need 0-1
        scanType: scanType,
        detectedDate: detectedDate,
        detectedDateFormat: detectedDateFormat,
        ...(canMeta && { canMeta })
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
        console.log('✅ SCAN CREATED:', result);
        
        // Store scan ID in session state and record end time
        setScanId(result.scan_id);
        setProcessingTimes(processingStartTime, Date.now());
        
        // 🐛 DEBUG: OCR End Success
        console.log('🎉 OCR END SUCCESS:', {
          timestamp: new Date().toISOString(),
          scanId: result.scan_id,
          totalProcessingTime: Date.now() - processingStartTime + 'ms'
        });
        
        // Toast notification for OCR success
        createToast(`✅ OCR completed! Scan ID: ${result.scan_id}`, 'success');
        
        onCapture(result.scan_id);
      } else {
        const errorText = await response.text();
        console.error('❌ API ERROR:', response.status, errorText);
        throw new Error(`API Error: ${response.status}`);
      }
    } catch (error) {
      // 🐛 DEBUG: OCR Error
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : '';
      
      console.error('❌ OCR ERROR:', {
        timestamp: new Date().toISOString(),
        error: errorMessage,
        stack: errorStack
      });
      
      // Toast notification for OCR error
      createToast(`❌ OCR failed: ${errorMessage}`, 'error');
      
      console.error('Upload failed:', error);
      
      // In test mode, use toast only; otherwise show alert
      if (!isTestMode()) {
        alert('Failed to process the image. Please try again.');
      }
    } finally {
      setIsUploading(false);
    }
  }, [capturedImage, onCapture, scanType]);

  const retakePhoto = useCallback(() => {
    setCapturedImage(null);
    setImageUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [setImageUrl]);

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
            <div className="relative w-full h-full">
              <img
                src={capturedImage}
                alt="Captured document"
                className="w-full h-full object-cover"
              />
              
              {/* OCR Mode Detection Overlay */}
              {detectedOcrMode && (
                <div className="absolute top-2 left-2 bg-black/70 text-white px-2 py-1 rounded text-xs">
                  Auto-detected: {detectedOcrMode === 'stamp' ? 'Can Stamp' : 'Document Sheet'}
                </div>
              )}
              
              {/* Manual OCR Mode Toggle */}
              <div className="absolute top-2 right-2 flex gap-1">
                <button
                  onClick={() => setManualOcrMode(manualOcrMode === 'sheet' ? null : 'sheet')}
                  className={`px-2 py-1 rounded text-xs transition-colors ${
                    (manualOcrMode || detectedOcrMode) === 'sheet'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white/80 text-gray-700 hover:bg-white'
                  }`}
                >
                  Sheet
                </button>
                <button
                  onClick={() => setManualOcrMode(manualOcrMode === 'stamp' ? null : 'stamp')}
                  className={`px-2 py-1 rounded text-xs transition-colors ${
                    (manualOcrMode || detectedOcrMode) === 'stamp'
                      ? 'bg-orange-600 text-white'
                      : 'bg-white/80 text-gray-700 hover:bg-white'
                  }`}
                >
                  Stamp
                </button>
              </div>
            </div>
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
                data-testid="btn-choose-photo"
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
              
              <div className="text-xs text-gray-500 text-center space-y-1">
                <p>
                  {scanType === 'document' 
                    ? 'Tip: Ensure the document is flat and well-lit for best date detection'
                    : 'Tip: Hold the can steady and ensure good lighting for best date detection'
                  }
                </p>
                
                {detectedOcrMode && (
                  <div className="flex items-center justify-center gap-1 mt-2 text-blue-600">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span className="font-medium">
                      Auto-detected: {detectedOcrMode === 'stamp' ? 'Can Stamp Mode' : 'Document Sheet Mode'}
                    </span>
                  </div>
                )}
                
                {manualOcrMode && (
                  <div className="flex items-center justify-center gap-1 mt-1 text-orange-600">
                    <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                    <span className="font-medium">
                      Manual override: {manualOcrMode === 'stamp' ? 'Can Stamp Mode' : 'Document Sheet Mode'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex gap-3">
              <button
                onClick={retakePhoto}
                className="flex-1 flex items-center justify-center px-4 py-3 border border-gray-300 text-gray-700 font-semibold rounded-lg hover:bg-gray-50 transition-colors"
                data-testid="btn-retake"
              >
                <RotateCcw className="w-5 h-5 mr-2" />
                Retake
              </button>
              
              <button
                onClick={handleUpload}
                disabled={isUploading}
                className="flex-1 flex items-center justify-center px-4 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="btn-process-image"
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
