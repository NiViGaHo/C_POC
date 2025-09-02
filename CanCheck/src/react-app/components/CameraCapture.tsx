import { useState, useRef, useCallback } from 'react';
import { Camera, X, RotateCcw, Upload } from 'lucide-react';
import { Banner } from '@/react-app/components/ui/banner';
import { createWorker, PSM } from 'tesseract.js';
import { extractDateFromText, pickBestCandidate, formatDateForDisplay } from '@/react-app/utils/dateExtraction';
import { parseCanStamp } from '@/react-app/utils/canCode';
import { useScanSession, convertDateCandidateToScanCandidate } from '@/react-app/state/scanSession';
import { isTestMode, getMockOcrText } from '@/react-app/testing/testMode';
import { toast } from '@/hooks/use-toast';
import { api } from '@/react-app/services/api';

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
  const [lowConfidence, setLowConfidence] = useState(false);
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
    toast({ title: '🚀 Starting OCR processing...', duration: isTestMode() ? 1500 : undefined });
    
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
        
        const { data: { text: recognizedText, confidence: recognizedConfidence } } = await worker.recognize(imageToProcess);
        await worker.terminate();
        
        text = recognizedText;
        confidence = recognizedConfidence;
      }
      
      // Store OCR results in session state
      setOcrResult(text, confidence);
      
      // Set low confidence flag
      setLowConfidence(((confidence ?? 0) < 40) || ((text ?? '').trim().length < 4));
      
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
        const canCodeResult = parseCanStamp(text);
        console.log('Parsed can code result:', canCodeResult);
        
        // Also extract regular date patterns for cans
        const dateExtraction = extractDateFromText(text);
        const candidates = dateExtraction.candidates.map(convertDateCandidateToScanCandidate);
        setCandidates(candidates);
        
        if (canCodeResult && canCodeResult.dateISO) {
          // Use detected format from dateRules instead of hardcoded format
          detectedDate = formatDateForDisplay(canCodeResult.dateISO, 'DD.MM.YY');
          detectedDateFormat = 'DD.MM.YY';
          canMeta = {
            time: canCodeResult.time || null,
            batch: canCodeResult.batch || null,
            // Optionally include detected kind for local use
            kind: canCodeResult.kind,
            label: canCodeResult.label,
            hadExplicitLetter: canCodeResult.hadExplicitLetter
          };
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
      
      const result = await api.post<{ scan_id: number }>('/api/scans', requestBody);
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
      toast({ title: `✅ OCR completed! Scan ID: ${result.scan_id}`, duration: isTestMode() ? 1500 : undefined });
      
      onCapture(result.scan_id);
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
      toast({ title: `❌ OCR failed: ${errorMessage}`, variant: 'destructive', duration: isTestMode() ? 1500 : undefined });
      
      console.error('Upload failed:', error);
      
      // Use non-blocking toast
      toast({ title: 'Failed to process the image. Please try again.', variant: 'destructive', duration: isTestMode() ? 1500 : undefined });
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
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm sm:max-w-2xl bg-card rounded-card overflow-hidden shadow-2xl border border-border">
        {/* Header */}
        <div className="flex items-center justify-between p-md border-b border-border">
          <h3 className="text-lg font-semibold text-foreground">
            {scanType === 'document' ? 'Scan dokument' : 'Scan dåse'}
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-control transition-colors"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* Camera/Preview Area */}
        <div className="aspect-[4/3] bg-muted relative overflow-hidden m-md rounded-lg border border-border">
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
                      : 'bg-white/80 text-foreground hover:bg-white'
                  }`}
                >
                  Sheet
                </button>
                <button
                  onClick={() => setManualOcrMode(manualOcrMode === 'stamp' ? null : 'stamp')}
                  className={`px-2 py-1 rounded text-xs transition-colors ${
                    (manualOcrMode || detectedOcrMode) === 'stamp'
                      ? 'bg-orange-600 text-white'
                      : 'bg-white/80 text-foreground hover:bg-white'
                  }`}
                >
                  Stamp
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <Camera className="w-12 h-12 mb-2 opacity-50" />
              <p className="text-sm font-medium mb-1">
                {scanType === 'document' ? 'Placér dokumentet i rammen' : 'Placér dåsen i rammen'}
              </p>
              <p className="text-xs text-center px-4">
                Sørg for god belysning for præcise resultater
              </p>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="p-md space-y-md">
          {!capturedImage ? (
            <div className="space-y-3">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center px-lg py-md bg-primary text-primary-foreground font-semibold rounded-control hover:bg-primary-hover transition-colors touch-target"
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
              
              <div className="text-xs text-muted-foreground text-center space-y-1">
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
            <div className="flex gap-md">
              <button
                onClick={retakePhoto}
                className="flex-1 flex items-center justify-center px-lg py-md border border-border text-foreground font-semibold rounded-control hover:bg-muted transition-colors"
                data-testid="retake-photo-button"
              >
                <RotateCcw className="w-5 h-5 mr-2" />
                Retake
              </button>
              
              <button
                onClick={handleUpload}
                disabled={isUploading}
                className="flex-1 flex items-center justify-center px-lg py-md bg-primary text-primary-foreground font-semibold rounded-control hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="process-image-button"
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

          {/* Low confidence hint */}
          {scanType === 'can' && (
            <div className="pt-md">
              {lowConfidence ? (
                <div className="mt-2 text-xs text-amber-700">
                  Tip: drej dåsen, øg lysstyrke, og prøv igen.
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
