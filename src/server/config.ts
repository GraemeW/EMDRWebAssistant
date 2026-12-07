export interface ServerConfig {
  port: number;
  host: string;
  directorPassphrase: string;
  maxRooms: number;
  emptyRoomTeardownMs: number;
  minSetDurationMs: number;
}

interface NumberRule {
  min: number;
  integer?: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? '0.0.0.0',
    directorPassphrase: env.DIRECTOR_PASSPHRASE ?? 'director',
    maxRooms: readNumber(env, 'MAX_ROOMS', 100, { min: 1, integer: true }),
    emptyRoomTeardownMs: readNumber(env, 'EMPTY_ROOM_TEARDOWN_MINUTES', 5, { min: 0 }) * 60_000,
    minSetDurationMs: readNumber(env, 'MIN_SET_DURATION_SECONDS', 10, { min: 0 }) * 1000,
  };
}

// Local Functions
function readNumber(env: NodeJS.ProcessEnv, name: string, fallback: number, rule: NumberRule): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') { return fallback; }

  const value = Number(raw);
  const valid = Number.isFinite(value)
    && value >= rule.min
    && (!rule.integer || Number.isInteger(value));
  if (valid) { return value; }

  console.warn(`Config: ${name}="${raw}" is not a valid ${rule.integer ? 'whole ' : ''}number (>= ${rule.min}); using default ${fallback}.`);
  return fallback;
}
