
import React, { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker, DrawingUtils } from '@mediapipe/tasks-vision';
import { Gesture } from '../types';

interface HandDetectorProps {
  onGestureUpdate: (gesture: Gesture, isHandsDetected: boolean) => void;
  isPaused: boolean;
  onStatus: (status: string) => void;
}

const HandDetector: React.FC<HandDetectorProps> = ({ onGestureUpdate, isPaused, onStatus }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const requestRef = useRef<number>(0);
  const lastDetectionTimeRef = useRef<number>(0);
  
  const lastInference = useRef(0);
  const callbackRef = useRef(onGestureUpdate);

  useEffect(() => {
    callbackRef.current = onGestureUpdate;
  }, [onGestureUpdate]);

  useEffect(() => {
    let cancelled = false;
    const initMediaPipe = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks('/wasm');
        if (cancelled) return;
        const model = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate: 'CPU' },
          runningMode: "VIDEO",
          numHands: 2 
        });
        if (cancelled) { model.close(); return; }
        handLandmarkerRef.current = model;
        onStatus('请允许摄像头权限');
        setIsLoaded(true);
        await startWebcam(() => cancelled);
      } catch (error) {
        if (cancelled) return;
        onStatus('模型加载失败，请刷新重试');
        console.error('Error loading MediaPipe:', error);
        setHasError(true);
      }
    };

    initMediaPipe();

    return () => {
        cancelled = true;
        handLandmarkerRef.current?.close();
        handLandmarkerRef.current = null;
        if(requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const startWebcam = async (cancelled: () => boolean) => {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: "user" }
        });
        if (cancelled()) { stream.getTracks().forEach(track => track.stop()); return; }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          onStatus('摄像头已连接，等待画面');
          videoRef.current.addEventListener("loadeddata", predictWebcam);
        }
      } catch (err) {
        onStatus(err?.name === 'NotAllowedError' ? '摄像头权限被拒绝，请在浏览器允许后刷新' : '摄像头无法打开，请检查设备后刷新');
        console.error('Webcam error:', err);
        setHasError(true);
      }
    }
  };

  const dist = (p1: any, p2: any) => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
  const isExtended = (l: any[], t: number, p: number) => l[t].y < l[p].y;

  const detectGesture = (results: any): Gesture => {
    if (!results.landmarks || results.landmarks.length === 0) return Gesture.NONE;
    const hands = results.landmarks;
    const numHands = hands.length;

    // Two Hands Logic
    if (numHands === 2) {
      const h1 = hands[0];
      const h2 = hands[1];
      const sizeRef = dist(h1[0], h1[9]);

      // Prayer (Palms Close)
      if (dist(h1[0], h2[0]) < sizeRef * 1.5 && dist(h1[12], h2[12]) < sizeRef * 1.5) {
        return Gesture.HANDS_PRAYER;
      }
      // Triangle (Thumbs & Index touch)
      if (dist(h1[4], h2[4]) < sizeRef * 0.8 && dist(h1[8], h2[8]) < sizeRef * 0.8) {
        return Gesture.TRIANGLE;
      }
      // Fist + Sword
      const isFist = (h: any[]) => !isExtended(h, 8, 6) && !isExtended(h, 12, 10);
      const isSword = (h: any[]) => isExtended(h, 8, 6) && isExtended(h, 12, 10) && !isExtended(h, 16, 14);
      
      const s1 = isFist(h1) ? 'F' : (isSword(h1) ? 'S' : 'O');
      const s2 = isFist(h2) ? 'F' : (isSword(h2) ? 'S' : 'O');
      
      if ((s1 === 'F' && s2 === 'S') || (s1 === 'S' && s2 === 'F')) return Gesture.FIST_SWORD;
    }

    // Single Hand Logic (or Dominant Hand)
    // We prioritize 2-hand gestures, if none, check hand 0
    const h = hands[0];
    const index = isExtended(h, 8, 6);
    const middle = isExtended(h, 12, 10);
    const ring = isExtended(h, 16, 14);
    const pinky = isExtended(h, 20, 18);
    const extCount = [index, middle, ring, pinky].filter(Boolean).length;

    // Sword Finger
    if (index && middle && !ring && !pinky) return Gesture.SWORD;
    
    // Fist
    if (extCount === 0) return Gesture.FIST;

    // Palm (Open Hand)
    // Simple check: All extended.
    if (extCount === 4) return Gesture.PALM;

    return Gesture.NONE;
  };

  const predictWebcam = () => {
    if (!videoRef.current || !canvasRef.current || !handLandmarkerRef.current) return;
    
    if (isPaused) {
       requestRef.current = requestAnimationFrame(predictWebcam);
       return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    
    if (!ctx) return;

    if (video.videoWidth > 0 && video.videoHeight > 0) {
        if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
        if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
        
        let startTimeMs = performance.now();
        if (startTimeMs - lastInference.current >= 80 && lastDetectionTimeRef.current !== video.currentTime) {
            lastInference.current = startTimeMs;
            lastDetectionTimeRef.current = video.currentTime;
            try {
              const results = handLandmarkerRef.current.detectForVideo(video, startTimeMs);

              ctx.clearRect(0, 0, canvas.width, canvas.height);
              
              const hasHands = !!(results.landmarks && results.landmarks.length > 0);
              let currentGesture = Gesture.NONE;

              onStatus(hasHands ? '已检测到手' : '请把手放进摄像头画面');
              if (hasHands) {
                  // Visualize
                  for (const landmarks of results.landmarks) {
                      const drawingUtils = new DrawingUtils(ctx);
                      drawingUtils.drawConnectors(landmarks, HandLandmarker.HAND_CONNECTIONS, {
                          color: "rgba(255, 255, 255, 0.5)", lineWidth: 2
                      });
                      drawingUtils.drawLandmarks(landmarks, {
                          color: "rgba(231, 76, 60, 0.8)", lineWidth: 1, radius: 3
                      });
                  }
                  currentGesture = detectGesture(results);
              }
              
              if (callbackRef.current) {
                  callbackRef.current(currentGesture, hasHands);
              }
            } catch (e) {
              onStatus('手势识别失败，请刷新重试');
              console.warn('Detection error', e);
            }
        }
    }

    requestRef.current = requestAnimationFrame(predictWebcam);
  };

  return (
    <div className="relative w-full h-full bg-black border border-gray-700 flex items-center justify-center">
      {!isLoaded && !hasError && (
         <div className="text-xs text-white animate-pulse">INITIALIZING...</div>
      )}
      {hasError && (
         <div className="text-[10px] text-red-500 text-center px-1">CAMERA/MODEL ERROR</div>
      )}
      
      <video ref={videoRef} autoPlay muted playsInline className={`absolute w-full h-full object-cover transform -scale-x-100 ${!isLoaded ? 'opacity-0' : 'opacity-100'}`} />
      <canvas ref={canvasRef} className="absolute w-full h-full object-cover transform -scale-x-100" />
    </div>
  );
};

export default HandDetector;




