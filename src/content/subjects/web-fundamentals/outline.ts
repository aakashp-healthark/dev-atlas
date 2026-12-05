import type { z } from 'zod';
import type { SubjectSchema } from '../../schema';

/** Study order for Web Dev Fundamentals. Lessons without a loader are shown as planned. */
const outline: z.input<typeof SubjectSchema> = {
  id: 'web-fundamentals',
  title: 'Web Dev Fundamentals',
  summary:
    'How the web really works, from DNS and TLS to the browser, web security, identity, APIs and front-end engineering.',
  parts: [
    {
      id: 'how-the-web-works',
      num: '01',
      title: 'How the web works',
      summary: 'Follow a request from the address bar to the server and back.',
      lessons: [
        { id: 'type-a-url', title: 'What happens when you type a URL' },
        { id: 'dns', title: 'DNS resolution' },
        { id: 'tcp', title: 'TCP connections' },
        { id: 'tls-https', title: 'TLS and HTTPS' },
        { id: 'http-versions', title: 'HTTP/1.1, HTTP/2 and HTTP/3' },
        { id: 'http-semantics', title: 'HTTP semantics' },
        { id: 'http-caching', title: 'HTTP caching' },
        { id: 'cookies', title: 'Cookies' },
      ],
    },
    {
      id: 'the-browser',
      num: '02',
      title: 'The browser',
      summary: 'What the browser does with a page, and the rules it enforces.',
      lessons: [
        { id: 'rendering-pipeline', title: 'Parsing and rendering pipeline' },
        { id: 'event-loop', title: 'The event loop' },
        { id: 'js-runtime', title: 'JavaScript runtime' },
        { id: 'browser-storage', title: 'Browser storage' },
        { id: 'same-origin-policy', title: 'Same-origin policy' },
        { id: 'loading-performance', title: 'Loading performance' },
      ],
    },
    {
      id: 'web-security',
      num: '03',
      title: 'Web security',
      summary: 'How common attacks work, and the defences that stop them.',
      lessons: [
        { id: 'cors', title: 'CORS' },
        { id: 'csrf', title: 'CSRF' },
        { id: 'xss', title: 'XSS' },
        { id: 'csp', title: 'Content Security Policy' },
        { id: 'injection', title: 'SQL and command injection' },
        { id: 'formula-injection', title: 'CSV and Excel formula injection' },
        { id: 'security-headers', title: 'Clickjacking and security headers' },
        { id: 'file-uploads', title: 'File upload risks' },
        { id: 'ssrf', title: 'Server-side request forgery' },
        { id: 'secrets-supply-chain', title: 'Secrets and supply-chain risks' },
      ],
    },
    {
      id: 'identity-access',
      num: '04',
      title: 'Identity and access',
      summary: 'Proving who someone is, and deciding what they may do.',
      lessons: [
        { id: 'passwords', title: 'Storing passwords' },
        { id: 'sessions-tokens', title: 'Sessions vs tokens' },
        { id: 'jwt', title: 'JWT in depth' },
        { id: 'oauth2', title: 'OAuth 2.0' },
        { id: 'oidc-sso', title: 'OpenID Connect and SSO' },
        { id: 'mfa-passkeys', title: 'MFA and passkeys' },
        { id: 'authorization', title: 'Authorization' },
      ],
    },
    {
      id: 'apis-backend',
      num: '05',
      title: 'APIs and backend basics',
      summary: 'Designing APIs that stay fast, fair and correct under load.',
      lessons: [
        { id: 'rest-design', title: 'REST API design' },
        { id: 'rate-limiting', title: 'Rate limiting' },
        { id: 'timeouts-retries', title: 'Timeouts, retries and idempotency' },
        { id: 'real-time', title: 'Real-time updates' },
        { id: 'validation-errors', title: 'Validation and error handling' },
        { id: 'database-basics', title: 'Database basics for web developers' },
      ],
    },
    {
      id: 'frontend-engineering',
      num: '06',
      title: 'Frontend engineering',
      summary: 'Rendering, data, accessibility and the build.',
      lessons: [
        { id: 'rendering-strategies', title: 'Rendering strategies' },
        { id: 'data-fetching', title: 'Data fetching and client state' },
        { id: 'accessibility', title: 'Accessibility fundamentals' },
        { id: 'bundling-modules', title: 'Bundling and modules' },
      ],
    },
  ],
};

export default outline;
