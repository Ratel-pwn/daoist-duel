import React, { useEffect, useRef, useState } from 'react';
import { DrawingUtils, FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { Gesture } from '../types';
import { recognizeGesture } from './recognizeGesture';
import {readHandFrame, type HandFrame} from './handTracking';
import './HandDetector.css';

interface HandDetectorProps {
  hands: React.RefObject<HandFrame|null>;
  onGestureUpdate: (gesture: Gesture, isHandsDetected: boolean) => void;
  isPaused: boolean;
  keyboardFallback?: boolean;
  onStatus?: (message: string) => void;
  onReadyChange?: (ready: boolean) => void;
}

interface CameraStatus {
  state: 'loading' | 'ready' | 'offline';
  message: string;
}

function cameraError(error: unknown): string {
  switch ((error as { name?: string } | null)?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return '请在浏览器和系统设置中允许摄像头';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return '未找到可用摄像头，请连接设备';
    case 'NotReadableError':
    case 'AbortError':
      return '摄像头可能被占用，请关闭其他相机应用后重试';
    default:
      return '摄像头无法启动，请检查设备后重试';
  }
}

const initialStatus: CameraStatus = { state: 'loading', message: '正在连接摄像头' };

export default function HandDetector(props: HandDetectorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const callbacks = useRef(props);
  const [status, setStatus] = useState(initialStatus);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    callbacks.current = props;
  }, [props]);

  useEffect(() => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    let stopped = false;
    let stream: MediaStream | undefined;
    let model: HandLandmarker | undefined;
    let frame = 0;
    let playbackTimer: number | undefined;
    let previousStatus: CameraStatus | undefined;

    function report(state: CameraStatus['state'], message: string) {
      if (previousStatus?.state === state && previousStatus.message === message) return;
      const ready = state === 'ready';
      const wasReady = previousStatus?.state === 'ready';
      if (!previousStatus || ready !== wasReady) callbacks.current.onReadyChange?.(ready);
      previousStatus = { state, message };
      setStatus(previousStatus);
      callbacks.current.onStatus?.(message);
    }

    function stop() {
      if (stopped) return;
      stopped = true;
      callbacks.current.hands.current = null;
      cancelAnimationFrame(frame);
      window.clearTimeout(playbackTimer);
      video.removeEventListener('error', videoFailed);
      stream?.getTracks().forEach(track => {
        track.removeEventListener('ended', disconnected);
        track.stop();
      });
      if (stream && video.srcObject === stream) {
        video.pause();
        video.srcObject = null;
      }
      model?.close();
    }

    function fail(message: string) {
      if (stopped) return;
      stop();
      callbacks.current.onGestureUpdate(Gesture.NONE, false);
      report('offline', message);
    }

    function disconnected() {
      fail('摄像头连接已断开，请重新连接');
    }

    function videoFailed() {
      fail('摄像头画面无法播放，请重试');
    }

    async function start() {
      if (stopped) return;
      report('loading', initialStatus.message);
      if (!window.isSecureContext) {
        fail('请使用 HTTPS 或 localhost 打开游戏以启用摄像头');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        fail('浏览器不支持摄像头，请使用支持的浏览器');
        return;
      }

      report('loading', '请允许使用摄像头');
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { width: 640, height: 480, facingMode: 'user' },
        });
      } catch (error) {
        fail(cameraError(error));
        return;
      }
      if (stopped) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      const tracks = stream.getVideoTracks();
      if (!tracks.length || tracks.every(track => track.readyState === 'ended')) {
        disconnected();
        return;
      }
      tracks.forEach(track => track.addEventListener('ended', disconnected));
      video.addEventListener('error', videoFailed);
      report('loading', '等待摄像头画面');
      try {
        video.srcObject = stream;
        playbackTimer = window.setTimeout(videoFailed, 15000);
        await video.play();
        window.clearTimeout(playbackTimer);
      } catch {
        videoFailed();
        return;
      }
      if (stopped) return;

      report('loading', '正在加载手势模型');
      try {
        const vision = await FilesetResolver.forVisionTasks('/wasm');
        if (stopped) return;
        const loaded = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 2,
        });
        if (stopped) {
          loaded.close();
          return;
        }
        model = loaded;
      } catch {
        fail('手势模型加载失败，请检查网络后重试');
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        fail('无法绘制手势，请更换浏览器后重试');
        return;
      }
      const drawing = new DrawingUtils(ctx);
      const activeModel = model;
      let previousTime = -1;
      let lastInference = -Infinity;
      let inferenceInterval = 33;
      report('ready', '请将手放入画面');

      const predict = (now: number) => {
        if (stopped) return;
        if (callbacks.current.isPaused) {
          callbacks.current.hands.current = null;
          if (previousStatus?.message !== '手势识别已暂停') {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            report('ready', '手势识别已暂停');
          }
        } else if (!tracks.every(track => track.muted) && video.readyState >= 2 && video.videoWidth && video.videoHeight &&
                   previousTime !== video.currentTime && now - lastInference >= inferenceInterval) {
          previousTime = video.currentTime;
          lastInference = now;
          if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
          if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
          try {
            const start = performance.now();
            const result = activeModel.detectForVideo(video, now);
            inferenceInterval = Math.min(80, Math.max(33, (performance.now()-start)*2));
            const {landmarks} = result;
            const {hands} = callbacks.current;
            hands.current = readHandFrame(result, video.videoWidth/video.videoHeight, performance.now(), hands.current);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            for (const hand of landmarks) {
              drawing.drawConnectors(hand, HandLandmarker.HAND_CONNECTIONS, { color: '#f7edd7', lineWidth: 2 });
              drawing.drawLandmarks(hand, { color: '#f8b956', radius: 3, lineWidth: 1 });
            }
            const hasHands = landmarks.length > 0;
            report('ready', hasHands ? '已检测到手' : '请将手放入画面');
            callbacks.current.onGestureUpdate(recognizeGesture(landmarks), hasHands);
          } catch {
            fail('手势识别中断，请重试');
            return;
          }
        } else if (callbacks.current.hands.current && now-callbacks.current.hands.current.time>1500) {
          // Clear a frozen video in the capture loop. A slow render frame by
          // itself says nothing about whether the hand has left the camera.
          callbacks.current.hands.current = null;
          ctx.clearRect(0,0,canvas.width,canvas.height);
          callbacks.current.onGestureUpdate(Gesture.NONE,false);
          report('loading','等待摄像头画面');
        }
        frame = requestAnimationFrame(predict);
      };
      frame = requestAnimationFrame(predict);
    }

    // StrictMode can discard this effect before a device permission request starts.
    void Promise.resolve().then(start);
    return stop;
  }, [attempt]);

  return (
    <div className="hand-detector" data-camera-state={status.state}>
      <video className="hand-detector-preview" ref={videoRef} autoPlay muted playsInline aria-label="摄像头预览" />
      <canvas className="hand-detector-overlay" ref={canvasRef} aria-hidden="true" />
      <div className="hand-detector-info">
        <span role="status">{status.message}</span>
        {status.state === 'offline' && (
          <div className="hand-detector-recovery">
            {props.keyboardFallback !== false && <span>空格键可施法</span>}
            <button type="button" onClick={() => setAttempt(value => value + 1)}>重试摄像头</button>
          </div>
        )}
      </div>
    </div>
  );
}
