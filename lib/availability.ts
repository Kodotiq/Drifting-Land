export function availability(capacity:number,confirmed:number,pending:number) {
  const confirmable=Math.max(0,capacity-confirmed);
  const pendingSpots=Math.min(confirmable,pending);
  return {capacity,confirmed,confirmable,pendingSpots,pendingDrivers:pending,waitingDrivers:Math.max(0,pending-confirmable),available:Math.max(0,confirmable-pendingSpots)};
}
