import type { SimulationParameters, SimulationSnapshot } from "../domain/types";

export function estimateDockToStockHours(
  snapshot: SimulationSnapshot,
  params: SimulationParameters
): number | null {
  const dockRatePerMinute =
    params.unloadMinutesPerUnit > 0
      ? params.dockDoors / params.unloadMinutesPerUnit
      : 0;
  const receiverRatePerMinute =
    params.receiveMinutesPerUnit > 0
      ? (params.receivers * params.receiverEfficiency) / params.receiveMinutesPerUnit
      : 0;
  const putawayRatePerMinute =
    params.putawayMinutesPerUnit > 0
      ? params.forklifts / params.putawayMinutesPerUnit
      : 0;

  if (dockRatePerMinute <= 0 || receiverRatePerMinute <= 0 || putawayRatePerMinute <= 0) {
    return null;
  }

  const activeMinutesNeeded =
    snapshot.nodes.dock.queueUnits / dockRatePerMinute +
    snapshot.nodes.receivingStaging.queueUnits / receiverRatePerMinute +
    snapshot.nodes.receivedStaged.queueUnits / putawayRatePerMinute +
    params.unloadMinutesPerUnit +
    params.receiveMinutesPerUnit +
    params.putawayMinutesPerUnit;

  if (activeMinutesNeeded <= 0) {
    return 0;
  }

  const minuteOfDay = snapshot.simulatedMinutes % (24 * 60);
  const elapsedMinutes = convertActiveToElapsedMinutes(
    activeMinutesNeeded,
    minuteOfDay,
    params.shiftHours,
    params.overtimeEnabled
  );
  return elapsedMinutes / 60;
}

function convertActiveToElapsedMinutes(
  activeMinutesNeeded: number,
  minuteOfDay: number,
  shiftHours: number,
  overtimeEnabled: boolean
): number {
  if (overtimeEnabled) {
    return activeMinutesNeeded;
  }

  const minutesPerDay = 24 * 60;
  const activeWindow = Math.max(
    0,
    Math.min(minutesPerDay, Math.round(shiftHours * 60))
  );
  if (activeWindow <= 0) {
    return Number.POSITIVE_INFINITY;
  }
  if (activeWindow >= minutesPerDay) {
    return activeMinutesNeeded;
  }

  let remainingActive = activeMinutesNeeded;
  let elapsed = 0;
  let cursor = minuteOfDay;

  while (remainingActive > 0) {
    if (cursor >= activeWindow) {
      const toNextDay = minutesPerDay - cursor;
      elapsed += toNextDay;
      cursor = 0;
      continue;
    }

    const activeRemainingToday = activeWindow - cursor;
    const worked = Math.min(activeRemainingToday, remainingActive);
    elapsed += worked;
    remainingActive -= worked;
    cursor += worked;
  }

  return elapsed;
}
