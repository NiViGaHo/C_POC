import React from 'react'
import { Camera } from 'lucide-react'
import { Button } from '@/react-app/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/react-app/components/ui/dialog'
import { Banner } from '@/react-app/components/ui/banner'

interface ScanModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  scanType: 'document' | 'can'
  lowConfidence?: boolean
}

export const ScanModal: React.FC<ScanModalProps> = ({ 
  open, 
  onOpenChange, 
  scanType,
  lowConfidence = false 
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        className="max-w-sm sm:max-w-2xl" 
        role="dialog" 
        aria-modal="true"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5" />
            {scanType === 'document' ? 'Scan dokument' : 'Scan dåse'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-lg">
          <div className="aspect-[4/3] bg-muted rounded-lg flex items-center justify_center border border-border">
            <div className="text-center text-muted-foreground">
              <Camera className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>Kamera preview</p>
              <p className="text-xs">Placér {scanType === 'document' ? 'dokumentet' : 'dåsen'} i rammen</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-md">
            <Button 
              variant="primary"
              size="lg" 
              className="flex-1"
              data-testid="process-image-button"
            >
              Behandl billede
            </Button>
            <Button 
              variant="secondary"
              size="lg"
              className="flex-1 sm:flex-none"
              data-testid="retake-photo-button"
            >
              Tag om
            </Button>
          </div>

          {scanType === 'can' && lowConfidence && (
            <Banner variant="info" className="text-sm">
              <strong>Tip:</strong> Drej dåsen, øg lysstyrke, og prøv igen for mere præcise resultater.
            </Banner>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}



