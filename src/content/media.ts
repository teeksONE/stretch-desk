// Exercise demonstration media.
//
// This is the slot the v2.0 video-instruction content drops into. Each movement
// is keyed by its library `name`; the value is a path to a produced image or
// short looping video (served from /public or a bundled asset). Until an entry
// exists, the break overlay shows a designed placeholder frame — so the app is
// fully usable now and gets visibly richer as media is produced, one movement
// at a time.
//
// Example once content exists:
//   "Seated Chin Tuck": "/media/seated-chin-tuck.mp4",
export const EXERCISE_MEDIA: Record<string, string> = {};

export function mediaFor(name: string): string | null {
  return EXERCISE_MEDIA[name] ?? null;
}
