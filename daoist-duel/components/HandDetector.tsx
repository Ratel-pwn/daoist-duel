import React, { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker, DrawingUtils } from '@mediapipe/tasks-vision';

import { Gesture } from '../types';
import {recognizeSeal} from './handSeals';

interface HandDetectorProps {
  onGestureUpdate: (gesture: Gesture, isHandsDetected: boolean) => void;
  isPaused: boolean;
}

const HandDetector: React.FC<HandDetectorProps> = ({ onGestureUpdate, isPaused }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const requestRef = useRef<number>(0);
  const lastDetectionTimeRef = useRef<number>(0);
  

  const callbackRef = useRef(onGestureUpdate);
  const pauseRef = useRef(isPaused);

  useEffect(() => {
    callbackRef.current = onGestureUpdate;
    pauseRef.current = isPaused;
  }, [onGestureUpdate,isPaused]);

  useEffect(() => {
    let disposed=false;
    const video=videoRef.current;
    let stream: MediaStream | undefined;
    const initMediaPipe = async () => {
      try {
        stream=await navigator.mediaDevices.getUserMedia({video:{width:640,height:480},audio:false});
        if(disposed){stream.getTracks().forEach(t=>t.stop());return;}
        const simd=await FilesetResolver.isSimdSupported();
        const vision=simd?{
          wasmLoaderPath:new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js',import.meta.url).href,
          wasmBinaryPath:new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm',import.meta.url).href
        }:{
          wasmLoaderPath:new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js',import.meta.url).href,
          wasmBinaryPath:new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm',import.meta.url).href
        };
        if(disposed)return;
        // MediaPipe Hand Landmarker float16 v1, served alongside the game.
        const modelAssetPath=new URL('models/hand_landmarker.task',document.baseURI).href;
        const load=(delegate:'GPU'|'CPU')=>HandLandmarker.createFromOptions(vision,{
          baseOptions:{modelAssetPath,delegate},runningMode:'VIDEO',numHands:2
        });
        let model:HandLandmarker;
        try{model=await load('GPU');}
        catch{if(disposed)return;model=await load('CPU');}
        if(disposed){model.close();return;}
        handLandmarkerRef.current=model;
        for(const track of stream.getVideoTracks())track.addEventListener("ended",()=>{
          if(!disposed){callbackRef.current(Gesture.NONE,false);setHasError(true);setIsLoaded(false);}
        },{once:true});
        if(video){video.addEventListener("loadeddata",predictWebcam,{once:true});video.srcObject=stream;}
        setIsLoaded(true);
      } catch (error) {
        stream?.getTracks().forEach(t=>t.stop());
        if(disposed)return;
        console.warn("Gesture input unavailable:", error);
        setHasError(true);
      }
    };

    initMediaPipe();

    return () => {
        disposed=true;
        stream?.getTracks().forEach(t=>t.stop());
        video?.removeEventListener("loadeddata",predictWebcam);
        handLandmarkerRef.current?.close();
        handLandmarkerRef.current=null;
        if(requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const predictWebcam = () => {
    if (!videoRef.current || !canvasRef.current || !handLandmarkerRef.current) return;
    
    if (pauseRef.current) {
       requestRef.current = requestAnimationFrame(predictWebcam);
       return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    
    if (!ctx) return;

    if (video.videoWidth > 0 && video.videoHeight > 0) {
        if(canvas.width!==video.videoWidth)canvas.width = video.videoWidth;
        if(canvas.height!==video.videoHeight)canvas.height = video.videoHeight;
        
        let startTimeMs = performance.now();
        if (lastDetectionTimeRef.current !== video.currentTime) {
            lastDetectionTimeRef.current = video.currentTime;
            try {
              const results = handLandmarkerRef.current.detectForVideo(video, startTimeMs);

              ctx.clearRect(0, 0, canvas.width, canvas.height);
              
              const hasHands = !!(results.landmarks && results.landmarks.length > 0);
              let currentGesture = Gesture.NONE;
              if (hasHands) {
                  for (const landmarks of results.landmarks) {
                      const drawingUtils = new DrawingUtils(ctx);
                      drawingUtils.drawConnectors(landmarks, HandLandmarker.HAND_CONNECTIONS, {
                          color: "rgba(255, 255, 255, 0.5)", lineWidth: 2
                      });
                      drawingUtils.drawLandmarks(landmarks, {
                          color: "rgba(231, 76, 60, 0.8)", lineWidth: 1, radius: 3
                      });
                  }
                  currentGesture = recognizeSeal(results.landmarks);
              }
              
              if (callbackRef.current) {
                  callbackRef.current(currentGesture, hasHands);
              }
            } catch (e) {
              console.warn("Detection error", e);
            }
        }
    }

    requestRef.current = requestAnimationFrame(predictWebcam);
  };

  return (
    <div data-camera-state={hasError?'offline':isLoaded?'ready':'loading'} className="relative w-full h-full bg-black border border-gray-700 flex items-center justify-center">
      {!isLoaded && !hasError && (
         <div className="text-xs text-white animate-pulse">连接手势识别…</div>
      )}
      {hasError && (
         <div className="text-[10px] text-red-500 text-center px-1">摄像头离线 · 可按空格施法</div>
      )}
      
      <video ref={videoRef} autoPlay playsInline className={`absolute w-full h-full object-cover transform -scale-x-100 ${!isLoaded ? 'opacity-0' : 'opacity-100'}`} />
      <canvas ref={canvasRef} className="absolute w-full h-full object-cover transform -scale-x-100" />
    </div>
  );
};

export default HandDetector;
