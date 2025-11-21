
import React, { useState, useEffect, useRef } from 'react';
import { JOYSTICK_SIZE } from '../constants';

interface JoystickProps {
  onMove: (x: number, y: number) => void;
  onStop: () => void;
}

export const Joystick: React.FC<JoystickProps> = ({ onMove, onStop }) => {
  const [touching, setTouching] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  const handleStart = (e: React.TouchEvent | React.MouseEvent) => {
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    setOrigin({ x: clientX, y: clientY });
    setPosition({ x: 0, y: 0 });
    setTouching(true);
  };

  const handleMove = (e: TouchEvent | MouseEvent) => {
    if (!touching) return;
    
    const clientX = 'touches' in e ? (e as TouchEvent).touches[0].clientX : (e as MouseEvent).clientX;
    const clientY = 'touches' in e ? (e as TouchEvent).touches[0].clientY : (e as MouseEvent).clientY;

    let deltaX = clientX - origin.x;
    let deltaY = clientY - origin.y;
    
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const maxDist = JOYSTICK_SIZE / 2;
    
    if (distance > maxDist) {
      const angle = Math.atan2(deltaY, deltaX);
      deltaX = Math.cos(angle) * maxDist;
      deltaY = Math.sin(angle) * maxDist;
    }

    setPosition({ x: deltaX, y: deltaY });
    
    // Normalize output -1 to 1
    // IMPORTANT: In 2D Screen, Up is Negative Y.
    // In 3D World, Forward is Negative Z.
    // So we pass Y directly. The engine maps Y to Z.
    // If I push UP on screen -> deltaY is negative. Engine receives negative. Engine adds negative to Z. Player moves -Z (Forward). Correct.
    onMove(deltaX / maxDist, deltaY / maxDist);
  };

  const handleEnd = () => {
    setTouching(false);
    setPosition({ x: 0, y: 0 });
    onStop();
  };

  useEffect(() => {
    if (touching) {
      window.addEventListener('touchmove', handleMove as any);
      window.addEventListener('touchend', handleEnd);
      window.addEventListener('mousemove', handleMove as any);
      window.addEventListener('mouseup', handleEnd);
    }
    return () => {
      window.removeEventListener('touchmove', handleMove as any);
      window.removeEventListener('touchend', handleEnd);
      window.removeEventListener('mousemove', handleMove as any);
      window.removeEventListener('mouseup', handleEnd);
    };
  }, [touching, origin]);

  return (
    <div 
      ref={containerRef}
      className="absolute bottom-8 left-8 w-32 h-32 z-50 touch-none select-none"
      onTouchStart={handleStart}
      onMouseDown={handleStart}
    >
      {/* Background Ring */}
      <div className="w-full h-full rounded-full bg-black/30 backdrop-blur-sm border-2 border-white/20 shadow-lg" />
      
      {/* Thumb Stick */}
      <div 
        className="absolute top-1/2 left-1/2 -ml-7 -mt-7 w-14 h-14 bg-gradient-to-b from-gray-200 to-gray-400 rounded-full shadow-[0_4px_10px_rgba(0,0,0,0.5)] border border-white/50"
        style={{
          transform: `translate(${position.x}px, ${position.y}px)`,
          transition: touching ? 'none' : 'transform 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
        }}
      >
         {/* Inner detail */}
         <div className="w-full h-full rounded-full bg-gradient-to-tr from-transparent to-white/40" />
      </div>
    </div>
  );
};
