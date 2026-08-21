import { useState, useRef, useCallback, useEffect } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';

interface CameraCaptureDialogProps {
  open: boolean;
  onClose: () => void;
  onCapture: (base64Data: string) => void;
}

export function CameraCaptureDialog({ open, onClose, onCapture }: CameraCaptureDialogProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string>('');
  const [preview, setPreview] = useState<string | null>(null);
  const [captured, setCaptured] = useState<boolean>(false);

  // Start camera when dialog opens
  const startCamera = useCallback(async () => {
    setError('');
    setPreview(null);
    setCaptured(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user', // Front camera for patient photos
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      if (err.name === 'NotAllowedError') {
        setError('Camera permission denied. Please allow camera access and try again.');
      } else if (err.name === 'NotFoundError') {
        setError('No camera found. Please connect a camera and try again.');
      } else {
        setError(`Camera error: ${err.message}`);
      }
    }
  }, []);

  // Stop camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (open) {
      startCamera();
    } else {
      stopCamera();
      setPreview(null);
      setCaptured(false);
      setError('');
    }
    return () => stopCamera();
  }, [open, startCamera, stopCamera]);

  // Capture photo from video stream
  const handleCapture = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Mirror the image if using front camera
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setPreview(dataUrl);
    setCaptured(true);
  }, []);

  // Retake photo
  const handleRetake = useCallback(() => {
    setPreview(null);
    setCaptured(false);
  }, []);

  // Confirm and send captured photo
  const handleConfirm = useCallback(() => {
    if (preview) {
      onCapture(preview);
      onClose();
    }
  }, [preview, onCapture, onClose]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 2,
          overflow: 'hidden',
        },
      }}
    >
      <DialogTitle sx={{ fontSize: '0.875rem', fontWeight: 600, py: 1.5 }}>
        {captured ? 'Preview Photo' : 'Take Photo'}
      </DialogTitle>
      <DialogContent sx={{ p: 0, position: 'relative' }}>
        <Box sx={{ position: 'relative', bgcolor: '#000' }}>
          {error ? (
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: 300,
                gap: 1,
                px: 3,
              }}
            >
              <Typography color="error" variant="body2" textAlign="center">
                {error}
              </Typography>
              <Button size="small" onClick={startCamera}>
                Try Again
              </Button>
            </Box>
          ) : preview ? (
            <Box
              component="img"
              src={preview}
              alt="Captured"
              sx={{ width: '100%', display: 'block' }}
            />
          ) : (
            <>
              <Box
                component="video"
                ref={videoRef}
                autoPlay
                playsInline
                muted
                sx={{
                  width: '100%',
                  display: 'block',
                  transform: 'scaleX(-1)', // Mirror for selfie feel
                }}
              />
              {/* Capture button overlay */}
              <Box
                onClick={handleCapture}
                sx={{
                  position: 'absolute',
                  bottom: 16,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  cursor: 'pointer',
                }}
              >
                <IconButton
                  onClick={handleCapture}
                  sx={{
                    width: 56,
                    height: 56,
                    border: '3px solid white',
                    bgcolor: 'rgba(255,255,255,0.3)',
                    '&:hover': { bgcolor: 'rgba(255,255,255,0.5)' },
                  }}
                >
                  <Box
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: '50%',
                      bgcolor: 'white',
                      transition: 'all 0.15s',
                      '&:active': { transform: 'scale(0.9)' },
                    }}
                  />
                </IconButton>
              </Box>
            </>
          )}
          <canvas ref={canvasRef} style={{ display: 'none' }} />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 2, py: 1.5 }}>
        {captured ? (
          <>
            <Button onClick={handleRetake} sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.8125rem' }}>
              Retake
            </Button>
            <Button
              onClick={handleConfirm}
              variant="contained"
              sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.8125rem', bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' } }}
            >
              Use Photo
            </Button>
          </>
        ) : (
          <Button onClick={onClose} sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.8125rem' }}>
            Cancel
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default CameraCaptureDialog;
