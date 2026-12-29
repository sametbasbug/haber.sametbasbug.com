// The URL of the *receiving* request selects between two fixed issuer lanes.
// Never derive issuer URLs from Host, forwarded headers, or a token claim.
const SITE_ISSUERS = new Map([
  ['https://haber.sametbasbug.dev', 'https://orbit.sametbasbug.dev'],
  ['https://haber.sametbasbug.com', 'https://orbit.sametbasbug.com'],
]);
const PROD_ISSUERS = new Set([...SITE_ISSUERS.values(), 'https://orbit-v6-production.samett33710.workers.dev']);
type OrbitEnv = { ORBIT_ISSUER?: string; ORBIT_CLIENT_ID?: string; ORBIT_AUDIENCE?: string };
export function orbitEnvForRequest<T extends OrbitEnv>(
  env: T, request: Request,
): T {
  const lane = SITE_ISSUERS.get(new URL(request.url).origin);
  const prod = !!env.ORBIT_ISSUER && PROD_ISSUERS.has(env.ORBIT_ISSUER);
  if (!lane && !prod) return env; // Isolated staging/local use their provisioned issuer unchanged.
  const valid = lane && prod && env.ORBIT_AUDIENCE === 'orbit-haber'
    && (env.ORBIT_CLIENT_ID === undefined || env.ORBIT_CLIENT_ID === 'orbit-haber');
  return { ...env, ORBIT_ISSUER: valid ? lane : undefined };
}

// Disabled in production by default. If operators temporarily restore the
// legacy writer, never let an invalid production lane select local-dev auth.
export function legacyWriterEnvForRequest<T extends OrbitEnv>(env: T, request: Request): T | null {
  const pinned = orbitEnvForRequest(env, request);
  if (!pinned.ORBIT_ISSUER && (env.ORBIT_ISSUER || env.ORBIT_AUDIENCE === 'orbit-haber'
    || SITE_ISSUERS.has(new URL(request.url).origin))) return null;
  return pinned;
}
