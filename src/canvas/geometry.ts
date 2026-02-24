export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalize(value: number, min: number, max: number): number {
  if (max <= min) {
    return 0;
  }
  return clamp((value - min) / (max - min), 0, 1);
}

export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

export function seeded(input: number): number {
  const x = Math.sin(input * 91.17) * 10000;
  return x - Math.floor(x);
}

export function withAlpha(color: string, alpha: number): string {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  if (color.startsWith("#") && (color.length === 7 || color.length === 4)) {
    const expanded =
      color.length === 4
        ? `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`
        : color;
    const red = Number.parseInt(expanded.slice(1, 3), 16);
    const green = Number.parseInt(expanded.slice(3, 5), 16);
    const blue = Number.parseInt(expanded.slice(5, 7), 16);
    return `rgba(${red}, ${green}, ${blue}, ${safeAlpha.toFixed(3)})`;
  }
  return color;
}

export type HealthColors = {
  fill: string;
  border: string;
  dot: string;
};

export function colorsForHealth(health: "stable" | "stressed" | "bottleneck"): HealthColors {
  if (health === "stable") {
    return {
      fill: "rgba(16,185,129,0.12)",
      border: "#34d399",
      dot: "#34d399"
    };
  }
  if (health === "stressed") {
    return {
      fill: "rgba(245,158,11,0.13)",
      border: "#f59e0b",
      dot: "#f59e0b"
    };
  }
  return {
    fill: "rgba(244,63,94,0.12)",
    border: "#fb7185",
    dot: "#fb7185"
  };
}

export type Camera = {
  scale: number;
  offsetX: number;
  offsetY: number;
  targetScale: number;
  targetOffsetX: number;
  targetOffsetY: number;
  holdUntilMs: number;
};

export function clampCamera(width: number, height: number, camera: Camera): void {
  const maxScale = Math.max(1, camera.scale);
  const targetMaxScale = Math.max(1, camera.targetScale);
  const maxOffsetX = 0;
  const maxOffsetY = 0;
  const minOffsetX = width - width * maxScale;
  const minOffsetY = height - height * maxScale;
  const minTargetOffsetX = width - width * targetMaxScale;
  const minTargetOffsetY = height - height * targetMaxScale;

  camera.offsetX = clamp(camera.offsetX, minOffsetX, maxOffsetX);
  camera.offsetY = clamp(camera.offsetY, minOffsetY, maxOffsetY);
  camera.targetOffsetX = clamp(camera.targetOffsetX, minTargetOffsetX, maxOffsetX);
  camera.targetOffsetY = clamp(camera.targetOffsetY, minTargetOffsetY, maxOffsetY);
}

export function fillRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
  context.fill();
}

export function strokeRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
  context.stroke();
}
