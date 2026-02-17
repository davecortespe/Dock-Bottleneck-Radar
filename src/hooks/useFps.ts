import { useEffect, useState } from "react";

export function useFps(): number {
  const [fps, setFps] = useState(0);

  useEffect(() => {
    let frameCount = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const loop = (timestamp: number) => {
      frameCount += 1;
      if (timestamp - lastTime >= 1000) {
        setFps(Math.round((frameCount * 1000) / (timestamp - lastTime)));
        frameCount = 0;
        lastTime = timestamp;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return fps;
}

