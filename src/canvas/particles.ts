import type { SimulationSnapshot } from "../domain/types";
import { seeded } from "./geometry";
import { SEGMENTS } from "./layout";

export type Particle = {
  segmentIndex: number;
  t: number;
  speed: number;
  radius: number;
  alpha: number;
};

export function spawnFlowParticles(
  snapshot: SimulationSnapshot,
  dt: number,
  speedMultiplier: number,
  particles: Particle[],
  spawnAccumulator: number[]
): void {
  const speedFactor = Math.max(0.6, Math.min(4, speedMultiplier));
  const maxParticles = 1000;

  for (let segmentIndex = 0; segmentIndex < SEGMENTS.length; segmentIndex += 1) {
    const segment = SEGMENTS[segmentIndex];
    const utilization = snapshot.nodes[segment.rateDriverNode].utilization;
    const spawnPerSecond = 2 + utilization * 20;
    spawnAccumulator[segmentIndex] += spawnPerSecond * dt * speedFactor;

    while (spawnAccumulator[segmentIndex] >= 1 && particles.length < maxParticles) {
      spawnAccumulator[segmentIndex] -= 1;
      particles.push({
        segmentIndex,
        t: 0,
        speed: 0.2 + seeded(particles.length * 7 + segmentIndex * 11) * 0.33,
        radius: 1.8 + seeded(particles.length * 13 + segmentIndex * 17) * 1.8,
        alpha: 0.55 + seeded(particles.length * 19 + segmentIndex * 29) * 0.45
      });
    }
  }
}

export function updateFlowParticles(
  dt: number,
  speedMultiplier: number,
  particles: Particle[]
): void {
  const speedFactor = Math.max(0.6, Math.min(4, speedMultiplier));
  for (let index = particles.length - 1; index >= 0; index -= 1) {
    const particle = particles[index];
    particle.t += particle.speed * dt * speedFactor;
    if (particle.t >= 1) {
      particles.splice(index, 1);
    }
  }
}
