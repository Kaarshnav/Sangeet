/** Product thresholds live in one module (architecture conventions). */
export const RECENT_MIN_PLAY_SECONDS = 5;
export const RECENTS_CAP = 100;
export const SPEED_MIN = 0.5;
export const SPEED_MAX = 2.0;
export const CONSECUTIVE_FAILURE_SKIP_LIMIT = 5;
export const SESSION_SAVE_INTERVAL_SECONDS = 30;
export const SCAN_MAX_DEPTH = 20;
export const SUPPORTED_AUDIO_EXTENSIONS = ['mp3', 'm4a', 'flac'] as const;
/** Scan tuning (REQ-07, REQ-10). */
export const SCAN_PROGRESS_AFTER_MS = 1000;
export const SCAN_READ_CONCURRENCY = 4;
/** Audio formats Sangeet does not play; found alone they get the "No supported music" copy (REQ-22). */
export const UNSUPPORTED_AUDIO_EXTENSIONS = [
  'ogg',
  'oga',
  'opus',
  'wma',
  'wav',
  'aif',
  'aiff',
  'aac',
  'ape',
  'wv',
  'mka',
  'amr',
  'mp2',
  'ac3',
  'dsf',
] as const;
/** Previous restarts the song after this many ms, else goes back (E04-REQ-11, 12). */
export const PREVIOUS_RESTART_MS = 3000;
/** Long press on Next or Previous jumps this much song time (E04-REQ-31, 32, 36). */
export const JUMP_MS = 30000;
/** Playlist names are at most this many characters (E05-REQ-04). */
export const PLAYLIST_NAME_MAX = 60;
