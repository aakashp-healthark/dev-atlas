/**
 * A CORS scenario: what the page asks for, and how the server is configured.
 *
 * The playground edits a scenario; lessons provide presets as partial scenarios,
 * validated here. Every field has a default, so `{}` is a complete scenario.
 */
import { z } from 'zod';
import type { CredentialsMode, Header, RequestMode } from './fetch';

export const API_URL = 'https://api.shop.example/orders';

export const pageOrigins = [
  'https://shop.example',
  'https://evil.example',
  'https://api.shop.example',
  'http://shop.example',
  'null',
] as const;

export const pageOriginNotes: Record<(typeof pageOrigins)[number], string> = {
  'https://shop.example': 'The shop’s own front end',
  'https://evil.example': 'An attacker’s page',
  'https://api.shop.example': 'Same origin as the API',
  'http://shop.example': 'The shop over plain HTTP',
  null: 'A sandboxed iframe or a file:// page',
};

export const methods = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

export const contentTypes = [
  'none',
  'text/plain',
  'application/x-www-form-urlencoded',
  'application/json',
] as const;

/** Extra headers the page script can try to set. */
export const extraHeaders = {
  authorization: { name: 'Authorization', value: 'Bearer eyJhbGciOiJIUzI1NiJ9' },
  'x-requested-with': { name: 'X-Requested-With', value: 'XMLHttpRequest' },
  'accept-language': { name: 'Accept-Language', value: 'en-GB,en;q=0.9' },
  cookie: { name: 'Cookie', value: 'session=forged' },
} as const satisfies Record<string, Header>;

export type ExtraHeaderId = keyof typeof extraHeaders;
const extraHeaderIds = Object.keys(extraHeaders) as [ExtraHeaderId, ...ExtraHeaderId[]];

export const allowOriginModes = ['none', '*', 'reflect', 'allowlist'] as const;

export const allowOriginNotes: Record<(typeof allowOriginModes)[number], string> = {
  none: 'No Access-Control-Allow-Origin header',
  '*': 'Any origin, without credentials',
  reflect: 'Echo back whatever Origin was sent',
  allowlist: 'Only origins on the allowlist',
};

export const optionsStatuses = [204, 200, 401, 404, 405] as const;
export const responseStatuses = [200, 500] as const;

const credentialsModes = ['omit', 'same-origin', 'include'] as const satisfies CredentialsMode[];
const requestModes = ['cors', 'no-cors'] as const satisfies RequestMode[];

export const CorsRequestSchema = z.object({
  pageOrigin: z.enum(pageOrigins).default('https://shop.example'),
  method: z.enum(methods).default('GET'),
  contentType: z.enum(contentTypes).default('none'),
  headers: z.array(z.enum(extraHeaderIds)).default([]),
  credentials: z.enum(credentialsModes).default('same-origin'),
  mode: z.enum(requestModes).default('cors'),
});

export const CorsServerSchema = z.object({
  allowOrigin: z.enum(allowOriginModes).default('none'),
  allowlist: z.array(z.string()).default(['https://shop.example']),
  allowCredentials: z.boolean().default(false),
  /** Raw header values; an empty string leaves the header out. */
  allowMethods: z.string().default(''),
  allowHeaders: z.string().default(''),
  exposeHeaders: z.string().default(''),
  maxAge: z.string().default(''),
  /** How the server answers OPTIONS: 204 from CORS middleware, or an error from something in front of it. */
  optionsStatus: z.literal(optionsStatuses).default(204),
  /** Status of the real response. */
  status: z.literal(responseStatuses).default(200),
  /** Whether error responses get CORS headers too. */
  corsOnErrors: z.boolean().default(true),
});

export const CorsScenarioSchema = z.object({
  request: CorsRequestSchema.prefault({}),
  server: CorsServerSchema.prefault({}),
});

export type CorsRequest = z.output<typeof CorsRequestSchema>;
export type CorsServer = z.output<typeof CorsServerSchema>;
export type CorsScenario = z.output<typeof CorsScenarioSchema>;
export type CorsScenarioInput = z.input<typeof CorsScenarioSchema>;

/** The headers the script asks for, in the order it sets them. */
export function scriptHeaders(request: CorsRequest): Header[] {
  const headers: Header[] = [];
  if (request.contentType !== 'none') {
    headers.push({ name: 'Content-Type', value: request.contentType });
  }
  for (const id of request.headers) headers.push({ ...extraHeaders[id] });
  return headers;
}

export const defaultScenario: CorsScenario = CorsScenarioSchema.parse({});

/** Settings a lesson step may let the reader change: request fields, then server fields. */
export const corsControls = [
  'pageOrigin',
  'method',
  'contentType',
  'headers',
  'credentials',
  'mode',
  'allowOrigin',
  'allowCredentials',
  'allowMethods',
  'allowHeaders',
  'exposeHeaders',
  'maxAge',
  'optionsStatus',
  'status',
  'corsOnErrors',
] as const;

export type CorsControl = (typeof corsControls)[number];
