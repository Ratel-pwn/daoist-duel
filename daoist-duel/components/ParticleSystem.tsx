import React, { useRef, useEffect, useImperativeHandle, forwardRef } from 'react';
import { ElementType } from '../types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  type: 'BURST' | 'CHARGE' | 'LIGHTNING_NODE';
  elementType?: ElementType;
  rotation?: number;
  rotationSpeed?: number;
}

interface LightningBolt {
  points: {x: number, y: number}[];
  life: number;
  color: string;
}

export interface ParticleSystemHandle {
  emitBurst: (x: number, y: number, type: ElementType) => void;
  startCharging: (type: ElementType) => void;
  stopCharging: () => void;
}

const ParticleSystem = forwardRef<ParticleSystemHandle, {}>((props, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const bolts = useRef<LightningBolt[]>([]);
  const isCharging = useRef<boolean>(false);
  const chargingElement = useRef<ElementType>(ElementType.NONE);
  const animationFrameId = useRef<number>(0);

  const getColor = (type: ElementType) => {
    switch (type) {
        case ElementType.FLAME: return '#e74c3c'; // Red
        case ElementType.THUNDER: return '#f1c40f'; // Yellow
        case ElementType.MOON: return '#d400ff'; // Neon Purple
        case ElementType.WIND: return '#2ecc71'; // Green
        case ElementType.EARTH: return '#8d6e63'; // Brown
        default: return '#ffffff';
    }
  };

  useImperativeHandle(ref, () => ({
    emitBurst: (x, y, type) => {
      // CLEAR existing particles for maximum impact
      particles.current = [];
      bolts.current = [];

      if (type === ElementType.THUNDER) {
        // Spawn Lightning Bolts
        for(let i=0; i<5; i++) {
            const startX = x + (Math.random() - 0.5) * 100;
            const startY = y + (Math.random() - 0.5) * 100;
            const points = [{x: startX, y: startY}];
            let currX = startX;
            let currY = startY;
            // Generate jagged path
            for(let j=0; j<10; j++) {
                currX += (Math.random() - 0.5) * 200;
                currY += (Math.random() - 0.5) * 200;
                points.push({x: currX, y: currY});
            }
            bolts.current.push({
                points,
                life: 1.0,
                color: '#fff700'
            });
        }
        // Spark particles
        for (let i = 0; i < 50; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 30 + 10;
            particles.current.push({
              x, y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              life: 0.5,
              maxLife: 0.5,
              color: '#ffffff',
              size: Math.random() * 3 + 1,
              type: 'BURST',
              elementType: type
            });
        }
      } else {
        // Standard Particles
        const count = type === ElementType.EARTH ? 20 : 150;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = type === ElementType.FLAME ? Math.random() * 10 + 2 : Math.random() * 20 + 5;
            
            // Earth: Falls down
            let vx = Math.cos(angle) * speed;
            let vy = Math.sin(angle) * speed;
            
            if (type === ElementType.EARTH) {
                vx = (Math.random() - 0.5) * 20;
                vy = -Math.random() * 20 - 10; // Launch up then fall
            }

            if (type === ElementType.FLAME) {
                vy = -Math.abs(vy) * 2; // Always go up
                vx = vx * 0.5;
            }

            particles.current.push({
            x: x,
            y: y,
            vx, vy,
            life: 1.0,
            maxLife: 1.0,
            color: getColor(type),
            size: type === ElementType.EARTH ? Math.random() * 30 + 10 : Math.random() * 8 + 2,
            type: 'BURST',
            elementType: type,
            rotation: Math.random() * Math.PI,
            rotationSpeed: (Math.random() - 0.5) * 0.5
            });
        }
      }
    },
    startCharging: (type) => {
      isCharging.current = true;
      chargingElement.current = type;
    },
    stopCharging: () => {
      isCharging.current = false;
    }
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const update = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Draw Lightning Bolts
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = bolts.current.length - 1; i >= 0; i--) {
          const b = bolts.current[i];
          b.life -= 0.1;
          if (b.life <= 0) {
              bolts.current.splice(i, 1);
              continue;
          }
          ctx.beginPath();
          ctx.moveTo(b.points[0].x, b.points[0].y);
          for(let p of b.points) ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.life * 10;
          ctx.shadowBlur = 20;
          ctx.shadowColor = b.color;
          ctx.stroke();
          ctx.shadowBlur = 0;
          
          // White core
          ctx.lineWidth = b.life * 4;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
      }

      // Charging Logic
      if (isCharging.current) {
        // Spawn aura particles
        const type = chargingElement.current;
        for (let i = 0; i < 3; i++) {
          const angle = Math.random() * Math.PI * 2;
          const radius = 200 + Math.random() * 100;
          particles.current.push({
            x: cx + Math.cos(angle) * radius,
            y: cy + Math.sin(angle) * radius,
            vx: -Math.cos(angle) * 8, // Suck in
            vy: -Math.sin(angle) * 8,
            life: 1.0,
            maxLife: 1.0,
            color: getColor(type),
            size: Math.random() * 4 + 2,
            type: 'CHARGE',
            elementType: type
          });
        }
      }

      // Update Particles
      for (let i = particles.current.length - 1; i >= 0; i--) {
        const p = particles.current[i];
        p.life -= 0.02;
        p.x += p.vx;
        p.y += p.vy;
        
        if (p.rotation !== undefined && p.rotationSpeed !== undefined) {
            p.rotation += p.rotationSpeed;
        }

        // Element Physics
        if (p.type === 'BURST') {
            if (p.elementType === ElementType.EARTH) {
                p.vy += 1.5; // Heavy Gravity
            } else if (p.elementType === ElementType.FLAME) {
                p.vy -= 0.2; // Rise
                p.size *= 0.95; // Shrink
                // Color shift to dark
                if (p.life < 0.5) p.color = '#333333';
            } else if (p.elementType === ElementType.WIND) {
                // Spiral
                const speed = Math.sqrt(p.vx*p.vx + p.vy*p.vy);
                const angle = Math.atan2(p.vy, p.vx) + 0.1; // Curve
                p.vx = Math.cos(angle) * speed;
                p.vy = Math.sin(angle) * speed;
            }
        } else if (p.type === 'CHARGE') {
            const dx = cx - p.x;
            const dy = cy - p.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            if (dist < 30) p.life = 0;
        }

        if (p.life <= 0) {
          particles.current.splice(i, 1);
          continue;
        }

        // Draw
        ctx.save();
        ctx.translate(p.x, p.y);
        if (p.rotation) ctx.rotate(p.rotation);
        
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;

        if (p.elementType === ElementType.EARTH && p.type === 'BURST') {
            ctx.fillRect(-p.size, -p.size, p.size*2, p.size*2);
        } else if (p.elementType === ElementType.WIND && p.type === 'BURST') {
            // Draw wind blade
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 4, p.size, 0, 0, Math.PI * 2);
            ctx.fill();
        } else if (p.elementType === ElementType.MOON && p.type === 'BURST') {
             // Crescent
             ctx.beginPath();
             ctx.arc(0, 0, p.size, 0, Math.PI * 2);
             ctx.globalCompositeOperation = 'destination-out';
             ctx.arc(p.size*0.5, 0, p.size*0.8, 0, Math.PI*2);
             ctx.globalCompositeOperation = 'source-over';
             ctx.fill();
        } else {
            ctx.beginPath();
            ctx.arc(0, 0, p.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
      }

      animationFrameId.current = requestAnimationFrame(update);
    };

    update();
    return () => cancelAnimationFrame(animationFrameId.current);
  }, []);

  return <canvas ref={canvasRef} className="fixed top-0 left-0 w-full h-full pointer-events-none z-40" />;
});

export default ParticleSystem;