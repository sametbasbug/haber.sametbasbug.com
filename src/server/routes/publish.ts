/* Yayın ucu. Gerekçe ve mantık için bkz. `brief.ts` ve `worker/src/index.ts`. */
import type { APIRoute } from 'astro';
import { legacyWriterEnvForRequest } from '../../../worker/src/orbit-domains';
import { publish } from '../../../worker/src/index';
import { getWorkerEnv } from '#runtime-env';
import { retiredWriterResponse } from './legacy-news-gate';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const configured = getWorkerEnv();
  const retired = retiredWriterResponse(configured);
  if (retired) return retired;
  const env = legacyWriterEnvForRequest(configured, request);
  if (!env) return new Response(null, { status: 503 });
  return publish(request, env);
};
