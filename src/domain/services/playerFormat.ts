import { spokenDuration } from './songs';

/** "0:00", "3:25", "1:02:03" (h:mm:ss from one hour, E04-REQ-30). Unlike a song's length, zero is "0:00". */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** Time left with a minus sign; "--:--" while the length is unknown (E04-REQ-29). */
export function formatRemaining(positionMs: number, durationMs: number) {
  if (!durationMs || durationMs <= 0) {
    return '--:--';
  }
  return `-${formatClock(Math.max(0, durationMs - positionMs))}`;
}

/** What VoiceOver reads on the seek bar: "1 minute 12 of 3 minutes 25" (E04-REQ-53). */
export function spokenPosition(positionMs: number, durationMs: number) {
  // The contract reads "1 minute 12 of 3 minutes 25": the unit after a larger one is dropped.
  const short = (s: string) =>
    s.replace(/(minutes?|hours?) (\d+) seconds?$/, '$1 $2');
  const at = short(spokenDuration(positionMs)) || '0 seconds';
  const total = short(spokenDuration(durationMs));
  return total ? `${at} of ${total}` : at;
}

/** "1", "1.25", "0.5": speeds without trailing zeros. */
export const formatSpeed = (rate: number) => String(Number(rate.toFixed(2)));

export const SPEED_CHOICES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
