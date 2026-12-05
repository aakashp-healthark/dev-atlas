import type { LessonInput } from '../../../schema';

const page = { id: 'page', label: 'Shop page', sub: 'https://shop.example', kind: 'page' } as const;
const browser = { id: 'browser', label: 'Browser', kind: 'browser' } as const;
const api = { id: 'api', label: 'API', sub: 'https://api.shop.example', kind: 'server' } as const;
const evil = {
  id: 'evil',
  label: 'Attacker page',
  sub: 'https://evil.example',
  kind: 'attacker',
} as const;
const bank = { id: 'bank', label: 'Bank', sub: 'https://bank.example', kind: 'server' } as const;

const cors: LessonInput = {
  id: 'cors',
  title: 'Cross-Origin Resource Sharing (CORS)',
  summary:
    'Why a page cannot read another origin’s responses, how servers opt in, and the misconfigurations that hand user data to any site.',
  level: 'intermediate',
  minutes: 25,
  prerequisites: ['same-origin-policy', 'http-semantics', 'cookies'],
  status: 'draft',
  goals: [
    { text: 'What an origin is, and what the same-origin policy blocks', step: 0 },
    { text: 'How Access-Control-Allow-Origin opts a page in', step: 3 },
    { text: 'Simple requests vs preflighted requests', step: 4 },
    { text: 'Cookies, credentials and the wildcard rule', step: 8 },
    { text: 'The reflected-origin trap, and a safe allowlist', step: 9 },
    { text: 'Debugging errors that only look like CORS errors', step: 12 },
    { text: 'Break and fix CORS in a simulated browser', step: 13 },
    { text: 'When to avoid CORS altogether', step: 14 },
  ],
  metrics: [
    { key: 'sent', label: 'Request reached server' },
    { key: 'preflight', label: 'Preflight' },
    { key: 'cookies', label: 'Cookies' },
    { key: 'read', label: 'Page can read response' },
  ],
  steps: [
    // ── 0 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'setup',
      short: 'Origins',
      title: 'What counts as an origin',
      body: [
        'An **origin** is three things: scheme, host and port. `https://shop.example` and `https://shop.example/cart?id=7` share an origin, because the path and query do not count.',
        'Change any one of the three and you have a different origin, even on the same company’s domain. `https://api.shop.example` is a different origin from `https://shop.example`.',
        'Browsers keep origins apart. Almost every rule in this lesson is about what one origin may do with another.',
      ],
      callout: {
        kind: 'insight',
        text: 'An origin is not the same as a **site**. `shop.example` and `api.shop.example` are different origins but the same site. Cookie `SameSite` rules work on sites; CORS works on origins.',
      },
      visual: {
        widget: 'compare',
        data: {
          source: 'table',
          columns: ['URL', 'Same origin as https://shop.example?', 'Why'],
          rows: [
            {
              cells: ['https://shop.example/cart?id=7', 'Yes', 'Path and query are ignored'],
              tone: 'good',
            },
            {
              cells: ['https://shop.example:443/', 'Yes', '443 is the default port for https'],
              tone: 'good',
            },
            { cells: ['http://shop.example', 'No', 'Different scheme'], tone: 'bad' },
            { cells: ['https://api.shop.example', 'No', 'Different host'], tone: 'bad' },
            { cells: ['https://shop.example:8443', 'No', 'Different port'], tone: 'bad' },
          ],
        },
      },
      predict: {
        question: 'Is `https://www.shop.example` the same origin as `https://shop.example`?',
        options: [
          'Yes, it is the same company domain',
          'No, the host is different',
          'Yes, browsers ignore www',
        ],
        answer: 1,
        explain:
          'Hosts must match exactly. `www.shop.example` is a different host, so it is a different origin, although it is the same site.',
      },
      sources: ['mdn-sop'],
    },

    // ── 1 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'problem',
      short: 'Blocked',
      title: 'The page cannot read the API’s answer',
      body: [
        "The shop’s page at `https://shop.example` calls `fetch('https://api.shop.example/orders')`. The browser sends the request and adds an `Origin: https://shop.example` header that says who is asking.",
        'The API answers `200 OK` with the orders. The browser then looks in the response for permission to share it, finds none, and refuses to hand the response to the page.',
        'The page’s JavaScript gets a generic `TypeError`. The real reason appears only in the browser console, never in the error object, so a script cannot probe other origins by reading error messages.',
      ],
      callout: {
        kind: 'warn',
        text: 'The request **was sent** and the server **did** process it. The same-origin policy blocks *reading* the response, not sending the request.',
      },
      changes: [
        '+ Cross-origin fetch from the page',
        '+ Origin header added by the browser',
        '- Response withheld from the page',
      ],
      metrics: { sent: 'Yes', preflight: 'None', cookies: 'Not sent', read: 'No' },
      visual: {
        widget: 'sequence',
        data: {
          actors: [page, browser, api],
          messages: [
            {
              from: 'page',
              to: 'browser',
              label: "fetch('https://api.shop.example/orders')",
              kind: 'internal',
            },
            {
              from: 'browser',
              to: 'api',
              label: 'GET /orders',
              detail: 'Origin: https://shop.example',
            },
            {
              from: 'api',
              to: 'browser',
              label: '200 OK + orders',
              detail: 'No Access-Control-Allow-Origin header',
              kind: 'response',
            },
            {
              from: 'browser',
              to: 'page',
              label: 'TypeError: Failed to fetch',
              detail: 'Response withheld from the page',
              kind: 'internal',
              status: 'blocked',
              highlight: true,
            },
          ],
        },
      },
      predict: {
        question:
          'The API logs every request it receives. Does this blocked request appear in its logs?',
        options: ['Yes', 'No, the browser blocked it before it left'],
        answer: 0,
        explain:
          'A simple cross-origin request goes out at once. The browser only decides afterwards whether the page may read the answer.',
      },
      sources: ['mdn-sop', 'mdn-cors'],
    },

    // ── 2 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'insight',
      short: 'Why',
      title: 'Why browsers block it',
      body: [
        'Browsers attach cookies to requests automatically. Newer defaults such as `SameSite=Lax` and third-party cookie blocking limit this for cross-site requests, but many cookies are still sent, and the same-origin policy is older than all of those defaults.',
        'Without the same-origin policy, a page on `https://evil.example` could fetch your account page from your bank and read your balance, messages and tokens, using your cookies, without you noticing.',
        'So the rule is: a page may **send** requests anywhere, as it always could with forms and images, but may **read** only responses from its own origin, unless the other origin explicitly allows it. That opt-in is CORS.',
      ],
      callout: {
        kind: 'insight',
        text: 'CORS protects **users in browsers**, not servers. `curl`, scripts and other servers ignore it completely, so the API must still authenticate and authorise every request.',
      },
      changes: [
        '+ Attacker page requests the bank',
        '~ Session cookie attached by the browser',
        '- Response withheld from the attacker',
      ],
      metrics: { sent: 'Yes', preflight: 'None', cookies: 'Sent', read: 'No' },
      visual: {
        widget: 'sequence',
        data: {
          actors: [evil, browser, bank],
          messages: [
            {
              from: 'evil',
              to: 'browser',
              label: "fetch('https://bank.example/account', { credentials: 'include' })",
              kind: 'internal',
            },
            {
              from: 'browser',
              to: 'bank',
              label: 'GET /account',
              detail: 'Cookie: session=… (sent if the cookie allows cross-site use)',
            },
            { from: 'bank', to: 'browser', label: '200 OK + account details', kind: 'response' },
            {
              from: 'browser',
              to: 'evil',
              label: 'Blocked: bank.example gave no permission',
              kind: 'internal',
              status: 'blocked',
              highlight: true,
            },
          ],
        },
      },
      sources: ['mdn-sop', 'mdn-cors'],
    },

    // ── 3 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'mechanism',
      short: 'Allow-Origin',
      title: 'The server opts in',
      body: [
        'To let the shop’s page read its responses, the API adds one header: `Access-Control-Allow-Origin: https://shop.example`.',
        'The browser compares that value with the request’s `Origin`. If they match exactly, or the value is `*`, the page gets the response. Otherwise it is withheld, as before.',
        'The **browser** makes the decision, using a header the **server** chose to send. The server never blocks anything itself.',
      ],
      callout: {
        kind: 'tip',
        text: 'The header holds **one** origin or `*`. It cannot list several. To allow more than one origin, the server checks the request’s `Origin` against its own list and echoes back the one that matches.',
      },
      changes: [
        '+ Access-Control-Allow-Origin: https://shop.example',
        '~ Page can now read the response',
      ],
      metrics: { sent: 'Yes', preflight: 'None', cookies: 'Not sent', read: 'Yes' },
      visual: {
        widget: 'request',
        data: {
          request: {
            line: 'GET /orders HTTP/1.1',
            headers: [
              { name: 'Host', value: 'api.shop.example' },
              {
                name: 'Origin',
                value: 'https://shop.example',
                highlight: true,
                note: 'Added by the browser',
              },
            ],
          },
          response: {
            line: 'HTTP/1.1 200 OK',
            headers: [
              { name: 'Content-Type', value: 'application/json' },
              {
                name: 'Access-Control-Allow-Origin',
                value: 'https://shop.example',
                highlight: true,
                note: 'Must match Origin exactly',
              },
            ],
            body: '[{ "id": 1042, "total": 59.90 }]',
          },
          verdict: {
            allowed: true,
            text: 'Origin matches Access-Control-Allow-Origin, so the page can read the response.',
          },
        },
      },
      predict: {
        question:
          'The API sends `Access-Control-Allow-Origin: https://shop.example/`, with a trailing slash. Can the page read the response?',
        options: ['Yes, it is the same origin', 'No, the value must match exactly'],
        answer: 1,
        explain:
          'An `Origin` header never ends with a slash, and the browser compares the two strings exactly. One extra character and the response is withheld.',
      },
      sources: ['mdn-acao', 'fetch-cors'],
    },

    // ── 4 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'mechanism',
      short: 'Simple',
      title: 'Some requests go straight out',
      body: [
        'A request is **simple** when a plain HTML form could have sent it anyway: method `GET`, `HEAD` or `POST`; only safelisted headers such as `Accept` and `Content-Language`; and, if there is a body, a `Content-Type` of `application/x-www-form-urlencoded`, `multipart/form-data` or `text/plain`.',
        'Forms could always send these to any server, so letting `fetch` send them gives attackers nothing new. The browser sends them at once and applies the CORS check only to the response.',
        'Anything else, such as `PUT`, `DELETE`, a JSON body or an `Authorization` header, could never be sent cross-origin before CORS existed. A server written back then might assume it never receives one, so the browser asks first.',
      ],
      callout: {
        kind: 'warn',
        text: 'This is why CORS is **not** CSRF protection. A simple `POST` from another site still reaches your server and still runs. Only reading the answer is blocked.',
      },
      changes: ['~ Request classified as simple', '+ Sent without asking first'],
      metrics: { sent: 'Yes', preflight: 'None', cookies: 'Not sent', read: 'Depends on response' },
      visual: {
        widget: 'compare',
        data: {
          source: 'table',
          columns: ['Request', 'Simple?', 'Why'],
          rows: [
            { cells: ['GET /orders', 'Yes', 'Safelisted method, no custom headers'], tone: 'good' },
            {
              cells: ['POST with Content-Type: text/plain', 'Yes', 'A form could send this'],
              tone: 'good',
            },
            {
              cells: [
                'POST with Content-Type: application/json',
                'No',
                'JSON is not a safelisted content type',
              ],
              tone: 'bad',
            },
            {
              cells: [
                'GET with Authorization: Bearer …',
                'No',
                'Authorization is not a safelisted header',
              ],
              tone: 'bad',
            },
            {
              cells: ['DELETE /orders/1042', 'No', 'DELETE is not a safelisted method'],
              tone: 'bad',
            },
          ],
        },
      },
      predict: {
        question:
          'A `fetch` sends `GET` with a custom header, `X-Requested-With: fetch`. Is it a simple request?',
        options: ['Yes, GET is always simple', 'No, custom headers make it preflighted'],
        answer: 1,
        explain:
          'The method is fine, but `X-Requested-With` is not a safelisted header. Any non-safelisted header triggers a preflight.',
      },
      sources: ['mdn-cors', 'fetch-safelisted'],
    },

    // ── 5 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'mechanism',
      short: 'Preflight',
      title: 'Preflight: asking permission first',
      body: [
        'The page sends `PUT /orders/1042` with a JSON body and an `Authorization` header. Before sending it, the browser sends a **preflight**: an `OPTIONS` request with no body and no cookies that describes the real request.',
        '`Access-Control-Request-Method` names the method, and `Access-Control-Request-Headers` lists the non-safelisted headers. The server answers with what it allows: `Access-Control-Allow-Methods`, `Access-Control-Allow-Headers` and `Access-Control-Allow-Origin`.',
        'If the answer has a 2xx status and covers the method, every listed header and the origin, the browser sends the real request. Its response must pass the usual `Access-Control-Allow-Origin` check too.',
      ],
      callout: {
        kind: 'insight',
        text: 'A preflight costs a full extra round trip before the real request. On a slow mobile connection that can add hundreds of milliseconds.',
      },
      changes: [
        '+ OPTIONS preflight before the real request',
        '+ Allow-Methods and Allow-Headers in the answer',
        '~ Real PUT sent only after approval',
      ],
      metrics: { sent: 'Yes', preflight: 'Sent, approved', cookies: 'Not sent', read: 'Yes' },
      visual: {
        widget: 'sequence',
        data: {
          actors: [page, browser, api],
          messages: [
            {
              from: 'page',
              to: 'browser',
              label: 'fetch: PUT /orders/1042, JSON + Authorization',
              kind: 'internal',
            },
            {
              from: 'browser',
              to: 'api',
              label: 'OPTIONS /orders/1042',
              detail:
                'Access-Control-Request-Method: PUT · Access-Control-Request-Headers: authorization, content-type',
              kind: 'preflight',
              highlight: true,
            },
            {
              from: 'api',
              to: 'browser',
              label: '204 No Content',
              detail:
                'Allow-Origin: https://shop.example · Allow-Methods: GET, PUT · Allow-Headers: authorization, content-type',
              kind: 'preflight',
              highlight: true,
            },
            {
              from: 'browser',
              to: 'api',
              label: 'PUT /orders/1042',
              detail: 'Origin: https://shop.example · Authorization: Bearer …',
            },
            {
              from: 'api',
              to: 'browser',
              label: '200 OK',
              detail: 'Access-Control-Allow-Origin: https://shop.example',
              kind: 'response',
            },
            { from: 'browser', to: 'page', label: 'Response delivered', kind: 'internal' },
          ],
        },
      },
      sources: ['mdn-cors', 'fetch-cors'],
    },

    // ── 6 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'problem',
      short: 'Denied',
      title: 'When the preflight says no',
      body: [
        'The API’s preflight answer lists `Access-Control-Allow-Headers: content-type` but forgets `authorization`.',
        'The browser stops there. The real `PUT` is **never sent**, so the server never sees it and nothing changes. The page gets the same generic `TypeError` as before.',
        'Compare this with a simple request, which always reaches the server. A failed preflight is the one case where CORS stops a request from being sent at all.',
      ],
      callout: {
        kind: 'tip',
        text: 'Preflights carry no cookies and no `Authorization` header. If your authentication middleware rejects the `OPTIONS` request with `401`, every preflight fails. Answer preflights before authentication runs.',
      },
      changes: ['- authorization missing from Allow-Headers', '- Real PUT never sent'],
      metrics: {
        sent: 'Only the preflight',
        preflight: 'Sent, denied',
        cookies: 'Not sent',
        read: 'No',
      },
      visual: {
        widget: 'sequence',
        data: {
          actors: [page, browser, api],
          messages: [
            {
              from: 'page',
              to: 'browser',
              label: 'fetch: PUT /orders/1042, JSON + Authorization',
              kind: 'internal',
            },
            {
              from: 'browser',
              to: 'api',
              label: 'OPTIONS /orders/1042',
              detail: 'Access-Control-Request-Headers: authorization, content-type',
              kind: 'preflight',
            },
            {
              from: 'api',
              to: 'browser',
              label: '204 No Content',
              detail: 'Access-Control-Allow-Headers: content-type (authorization missing)',
              kind: 'preflight',
              status: 'failed',
              highlight: true,
            },
            {
              from: 'browser',
              to: 'page',
              label: 'TypeError: Failed to fetch',
              detail: 'The PUT is never sent',
              kind: 'internal',
              status: 'blocked',
              highlight: true,
            },
          ],
        },
      },
      predict: {
        question: 'The preflight was denied. Did the order on the server change?',
        options: ['Yes, the PUT ran but its response was hidden', 'No, the PUT was never sent'],
        answer: 1,
        explain:
          'For preflighted requests the browser waits for permission. Without it, the real request never leaves the browser.',
      },
      sources: ['mdn-cors', 'mdn-cors-errors'],
    },

    // ── 7 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'technique',
      short: 'Max-Age',
      title: 'Caching the preflight',
      body: [
        'A preflight before every request doubles the round trips. `Access-Control-Max-Age: 600` lets the browser reuse the server’s answer for 600 seconds.',
        'While the cached answer is fresh, matching requests go straight out. The cache is keyed by origin and **exact URL**, so `/orders/1042` and `/orders/1043` each need their own preflight. A method or header the cached answer did not cover triggers a new one.',
        'Without the header, browsers keep the answer for only 5 seconds. They also cap the value: Chromium at 2 hours, Firefox at 24 hours.',
      ],
      callout: {
        kind: 'tip',
        text: 'APIs with IDs in the URL gain less from preflight caching. Avoiding preflights altogether, by serving the API from the same origin, removes the cost completely.',
      },
      changes: ['+ Access-Control-Max-Age: 600', '- Preflight skipped while cached'],
      metrics: { sent: 'Yes', preflight: 'Cached', cookies: 'Not sent', read: 'Yes' },
      visual: {
        widget: 'sequence',
        data: {
          actors: [page, browser, api],
          messages: [
            {
              from: 'page',
              to: 'browser',
              label: 'fetch: PUT /orders/1042 (again)',
              kind: 'internal',
            },
            {
              from: 'browser',
              to: 'browser',
              label: 'Preflight cache hit',
              detail: 'Cached answer still fresh (540 s left)',
              kind: 'note',
              highlight: true,
            },
            {
              from: 'browser',
              to: 'api',
              label: 'PUT /orders/1042',
              detail: 'No OPTIONS request this time',
            },
            {
              from: 'api',
              to: 'browser',
              label: '200 OK',
              detail: 'Access-Control-Allow-Origin: https://shop.example',
              kind: 'response',
            },
            { from: 'browser', to: 'page', label: 'Response delivered', kind: 'internal' },
          ],
        },
      },
      sources: ['mdn-max-age', 'fetch-cors'],
    },

    // ── 8 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'mechanism',
      short: 'Credentials',
      title: 'Sending cookies cross-origin',
      body: [
        "By default, `fetch` sends cookies only to its own origin (`credentials: 'same-origin'`). To send the shop’s session cookie to the API, the page has to ask: `fetch(url, { credentials: 'include' })`.",
        'Credentialed responses need a stronger opt-in. The response must include `Access-Control-Allow-Credentials: true`, and `Access-Control-Allow-Origin` must name the exact origin. The `*` wildcard is **rejected** for credentialed requests, and so is `*` in `Allow-Headers`, `Allow-Methods` and `Expose-Headers`.',
        'If a preflight is needed, its answer must also include `Access-Control-Allow-Credentials: true`. The preflight itself still carries no cookies.',
      ],
      callout: {
        kind: 'insight',
        text: '`shop.example` and `api.shop.example` are the same **site**, so even `SameSite=Lax` cookies are sent here. For a truly cross-site API the cookie must be `SameSite=None; Secure`, and browsers that block third-party cookies may not send it at all.',
      },
      changes: [
        "+ credentials: 'include' on the fetch",
        '+ Access-Control-Allow-Credentials: true',
        '~ Allow-Origin names the exact origin',
      ],
      metrics: { sent: 'Yes', preflight: 'None', cookies: 'Sent', read: 'Yes' },
      visual: {
        widget: 'request',
        data: {
          request: {
            line: 'GET /orders HTTP/1.1',
            headers: [
              { name: 'Host', value: 'api.shop.example' },
              { name: 'Origin', value: 'https://shop.example' },
              {
                name: 'Cookie',
                value: 'session=7f3a…',
                highlight: true,
                note: "Sent because of credentials: 'include'",
              },
            ],
          },
          response: {
            line: 'HTTP/1.1 200 OK',
            headers: [
              { name: 'Content-Type', value: 'application/json' },
              {
                name: 'Access-Control-Allow-Origin',
                value: 'https://shop.example',
                highlight: true,
                note: 'Exact origin, not *',
              },
              {
                name: 'Access-Control-Allow-Credentials',
                value: 'true',
                highlight: true,
                note: 'Required for credentialed requests',
              },
              { name: 'Vary', value: 'Origin' },
            ],
            body: '[{ "id": 1042, "total": 59.90 }]',
          },
          verdict: {
            allowed: true,
            text: 'Exact origin plus Allow-Credentials: true, so the page can read the response.',
          },
        },
      },
      predict: {
        question:
          'A credentialed request gets `Access-Control-Allow-Origin: *` and `Access-Control-Allow-Credentials: true`. Can the page read the response?',
        options: [
          'Yes, * allows every origin',
          'No, the wildcard is rejected for credentialed requests',
        ],
        answer: 1,
        explain:
          'With credentials, the browser requires an exact origin. This rule stops servers from accidentally sharing logged-in data with every site.',
      },
      sources: ['mdn-cors', 'mdn-acao'],
    },

    // ── 9 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'attack',
      short: 'Reflection',
      title: 'Case: the reflected-origin trap',
      body: [
        'A developer hits the wildcard error and finds a quick fix: copy the request’s `Origin` header into `Access-Control-Allow-Origin`, and send `Access-Control-Allow-Credentials: true`. Every origin now matches.',
        "So does `https://evil.example`. A user who is logged in to the shop visits the attacker’s page, which calls `fetch('https://api.shop.example/orders', { credentials: 'include' })`. If the session cookie is sent cross-site, for example because it is `SameSite=None`, the API returns the user’s orders and **allows the attacker’s origin to read them**.",
        'The same-origin policy did its job; the server switched it off. The attacker now has the victim’s data and anything else the API returns, such as tokens or personal details.',
      ],
      callout: {
        kind: 'warn',
        text: 'Reflecting `Origin` together with credentials is the most common serious CORS bug. For that API it is the same as having no same-origin policy at all.',
      },
      changes: [
        '~ Server echoes back any Origin',
        '+ Attacker’s origin allowed with credentials',
        '- Same-origin protection gone for this API',
      ],
      metrics: { sent: 'Yes', preflight: 'None', cookies: 'Sent', read: 'Yes, by the attacker' },
      visual: {
        widget: 'sequence',
        data: {
          actors: [evil, browser, api],
          messages: [
            {
              from: 'evil',
              to: 'browser',
              label: "fetch('https://api.shop.example/orders', { credentials: 'include' })",
              kind: 'internal',
            },
            {
              from: 'browser',
              to: 'api',
              label: 'GET /orders',
              detail: 'Origin: https://evil.example · Cookie: session=7f3a…',
            },
            {
              from: 'api',
              to: 'browser',
              label: '200 OK + the victim’s orders',
              detail:
                'Access-Control-Allow-Origin: https://evil.example · Access-Control-Allow-Credentials: true',
              kind: 'response',
              status: 'danger',
              highlight: true,
            },
            {
              from: 'browser',
              to: 'evil',
              label: 'Victim’s orders delivered to the attacker',
              kind: 'internal',
              status: 'danger',
              highlight: true,
            },
          ],
        },
      },
      sources: ['portswigger-cors', 'owasp-html5'],
    },

    // ── 10 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'defense',
      short: 'Allowlist',
      title: 'Defence: an exact allowlist',
      body: [
        'Keep a fixed list of origins that may read responses. On each request, look the `Origin` header up in that list. If it is there, echo it back; if not, send no CORS headers at all.',
        "Compare whole origins with exact string equality. Pattern matching is where allowlists break: `origin.endsWith('shop.example')` also accepts `https://evilshop.example`, and an unescaped dot in a regular expression lets `https://shopXexample` through.",
        'Never allow the origin `null`. Browsers send it from sandboxed iframes, `file:` pages and some redirects, and an attacker can produce it on purpose with a sandboxed iframe.',
        'Send `Vary: Origin` whenever the CORS headers depend on the origin. Otherwise a shared cache can store the answer meant for one origin and serve it to another.',
      ],
      changes: [
        '+ Fixed allowlist of origins',
        '+ Vary: Origin',
        '- Reflection of arbitrary origins',
      ],
      metrics: {
        sent: 'Yes',
        preflight: 'None',
        cookies: 'Sent',
        read: 'Only allowlisted origins',
      },
      visual: {
        widget: 'code',
        data: {
          language: 'ts',
          code: `const ALLOWED_ORIGINS = new Set([
  'https://shop.example',
  'https://admin.shop.example',
]);

function corsHeaders(origin: string | null): Record<string, string> {
  // Vary on Origin even when the answer is "no",
  // so caches never mix answers for different origins.
  const headers: Record<string, string> = { Vary: 'Origin' };

  if (origin === null || !ALLOWED_ORIGINS.has(origin)) {
    return headers; // no CORS headers: the browser withholds the response
  }

  headers['Access-Control-Allow-Origin'] = origin;
  headers['Access-Control-Allow-Credentials'] = 'true';
  return headers;
}`,
          highlight: [11, 15],
          caption:
            'An exact lookup in a fixed set. The string "null" is not in the set, so it is rejected too.',
        },
      },
      predict: {
        question:
          "An allowlist check uses `origin.endsWith('shop.example')`. Which origin wrongly passes?",
        options: [
          'https://evil.example',
          'https://evilshop.example',
          'https://shop.example.evil.com',
        ],
        answer: 1,
        explain:
          '`https://evilshop.example` ends with `shop.example`. The attacker only has to register that domain.',
      },
      sources: ['portswigger-cors', 'owasp-html5', 'mdn-cors'],
    },

    // ── 11 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'mechanism',
      short: 'Expose',
      title: 'Which response headers the page can see',
      body: [
        'Even when a response passes the CORS check, the page sees only a short list of response headers: `Cache-Control`, `Content-Language`, `Content-Length`, `Content-Type`, `Expires`, `Last-Modified` and `Pragma`.',
        'Every other header reads as `null` from `response.headers.get()`, even though the Network tab shows it. A front end that needs `X-Request-Id` or a pagination `Link` header gets nothing.',
        'The server lists the extra headers in `Access-Control-Expose-Headers`. Expose only what the page needs.',
      ],
      changes: ['+ Access-Control-Expose-Headers: X-Request-Id, Link'],
      metrics: {
        sent: 'Yes',
        preflight: 'None',
        cookies: 'Not sent',
        read: 'Yes, plus exposed headers',
      },
      visual: {
        widget: 'request',
        data: {
          response: {
            line: 'HTTP/1.1 200 OK',
            headers: [
              { name: 'Content-Type', value: 'application/json', note: 'Always readable' },
              { name: 'Access-Control-Allow-Origin', value: 'https://shop.example' },
              {
                name: 'Access-Control-Expose-Headers',
                value: 'X-Request-Id, Link',
                highlight: true,
                note: 'Makes these two readable',
              },
              { name: 'X-Request-Id', value: '9c1e…', highlight: true, note: 'Readable' },
              {
                name: 'Link',
                value: '</orders?page=2>; rel="next"',
                highlight: true,
                note: 'Readable',
              },
              { name: 'X-Internal-Trace', value: 'a71b…', note: 'Still hidden from the page' },
            ],
          },
          verdict: {
            allowed: true,
            text: "response.headers.get('X-Request-Id') now returns '9c1e…'.",
          },
        },
      },
      sources: ['mdn-expose', 'fetch-cors'],
    },

    // ── 12 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'problem',
      short: 'False alarm',
      title: 'Errors that only look like CORS errors',
      body: [
        'The API crashes and returns `500 Internal Server Error`. Its error handler builds the response separately and skips the CORS headers. The browser sees a response without `Access-Control-Allow-Origin` and reports a **CORS error**. The page never learns it was a 500.',
        'The same happens with a `502` from a proxy, a `401` from an authentication layer that runs before the CORS middleware, or a `404` for a path the CORS configuration does not cover.',
        'Check the Network tab: it shows the real status code even when JavaScript cannot. Then make sure CORS headers are added to **every** response, errors included.',
      ],
      callout: {
        kind: 'warn',
        text: "`mode: 'no-cors'` is not a fix. It turns the response into an opaque one: status `0`, no headers and an empty body. The request still goes out, but the page can read nothing.",
      },
      changes: ['- Error response without CORS headers', '~ Real 500 reported as a CORS error'],
      metrics: { sent: 'Yes', preflight: 'None', cookies: 'Not sent', read: 'No' },
      visual: {
        widget: 'sequence',
        data: {
          actors: [page, browser, api],
          messages: [
            {
              from: 'page',
              to: 'browser',
              label: "fetch('https://api.shop.example/orders')",
              kind: 'internal',
            },
            {
              from: 'browser',
              to: 'api',
              label: 'GET /orders',
              detail: 'Origin: https://shop.example',
            },
            {
              from: 'api',
              to: 'browser',
              label: '500 Internal Server Error',
              detail: 'Error handler skipped the CORS headers',
              kind: 'response',
              status: 'failed',
              highlight: true,
            },
            {
              from: 'browser',
              to: 'page',
              label: 'CORS error (the real status is hidden)',
              kind: 'internal',
              status: 'blocked',
              highlight: true,
            },
          ],
        },
      },
      predict: {
        question: 'Where can you see the real status code of a response blocked by CORS?',
        options: ['In the error caught by JavaScript', 'In the browser’s Network tab', 'Nowhere'],
        answer: 1,
        explain:
          'DevTools sees the full response. JavaScript only gets a generic error, on purpose, so pages cannot learn about other origins.',
      },
      sources: ['mdn-cors-errors', 'mdn-cors'],
    },

    // ── 13 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'practice',
      short: 'Playground',
      title: 'Try it: break and fix CORS',
      body: [
        'Each scenario sets up a `fetch()` call and a server configuration. Change any field and the simulated browser runs the request again, using the rules from the Fetch standard.',
        'Predict the result before you change a setting. Then open the HTTP exchanges under the diagram to see the exact headers that decided it.',
      ],
      callout: {
        kind: 'tip',
        text: 'The simulator leaves out the preflight cache, redirects and cookie rules such as `SameSite`. It assumes the API’s session cookie is sent whenever the credentials mode allows it.',
      },
      visual: {
        widget: 'playground',
        data: {
          model: 'cors',
          presets: [
            {
              label: 'No CORS headers',
              note: 'A simple GET from the shop, and a server that sends no CORS headers. Did the request reach the server?',
              scenario: {},
            },
            {
              label: 'Allow the shop',
              note: 'The allowlist matches the page origin exactly. Now switch the page origin to http://shop.example.',
              scenario: { server: { allowOrigin: 'allowlist' } },
            },
            {
              label: 'JSON PUT',
              note: 'The preflight fails, so the PUT is never sent. Add PUT to Access-Control-Allow-Methods.',
              scenario: {
                request: { method: 'PUT', contentType: 'application/json' },
                server: {
                  allowOrigin: 'allowlist',
                  allowMethods: 'GET, POST',
                  allowHeaders: 'content-type',
                },
              },
            },
            {
              label: 'Cookies and *',
              note: 'The wildcard does not work with credentials. Which Allow-Origin setting fixes it without opening the API to every site?',
              scenario: {
                request: { credentials: 'include' },
                server: { allowOrigin: '*', allowCredentials: true },
              },
            },
            {
              label: 'Reflected origin',
              note: 'The attacker’s page reads the user’s orders. Switch Access-Control-Allow-Origin to Allowlist.',
              scenario: {
                request: { pageOrigin: 'https://evil.example', credentials: 'include' },
                server: { allowOrigin: 'reflect', allowCredentials: true },
              },
            },
            {
              label: 'Auth before CORS',
              note: 'Preflights carry no credentials, so authentication rejects them with 401. Set the OPTIONS answer to 204.',
              scenario: {
                request: { headers: ['authorization'] },
                server: {
                  allowOrigin: 'allowlist',
                  allowHeaders: 'authorization',
                  optionsStatus: 401,
                },
              },
            },
            {
              label: 'Hidden 500',
              note: 'The real problem is a 500, but the page sees a CORS error. Turn on CORS headers for error responses.',
              scenario: { server: { allowOrigin: 'allowlist', status: 500, corsOnErrors: false } },
            },
            {
              label: "mode: 'no-cors'",
              note: 'The request goes out, but the response is opaque. no-cors never makes a response readable.',
              scenario: { request: { mode: 'no-cors' } },
            },
          ],
        },
      },
      sources: ['fetch-cors', 'mdn-cors', 'mdn-cors-errors'],
    },

    // ── 14 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'tradeoff',
      short: 'Alternatives',
      title: 'Do you need CORS at all?',
      body: [
        'CORS is one way to let a page talk to an API on another origin. Often the simplest answer is to remove the cross-origin request.',
        'Serve the API from the **same origin**, for example `https://shop.example/api`, through a reverse proxy or your hosting platform’s rewrites. No preflights, no CORS headers and no allowlist mistakes.',
        'When the API has to live elsewhere, the table compares what each approach costs.',
      ],
      visual: { widget: 'compare', data: { source: 'alternatives' } },
      sources: ['mdn-cors'],
    },

    // ── 15 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'practice',
      short: 'In practice',
      title: 'In practice: a correct setup',
      body: [
        'Answer preflights before authentication runs, with `204` and the allowed methods and headers. Add CORS headers in one place that covers every response, including errors.',
        '- An exact allowlist: no reflection, no suffix matching, no `null`\n- `Vary: Origin` on every response whose CORS headers vary\n- `Access-Control-Allow-Credentials: true` only if the page really sends cookies\n- `Access-Control-Max-Age` to cut repeated preflights\n- Expose only the response headers the page reads',
      ],
      callout: {
        kind: 'tip',
        text: 'Most frameworks ship CORS middleware, such as `cors` for Express or `CORSMiddleware` for FastAPI. Configure it with an explicit list of origins instead of writing your own, and check where it runs relative to authentication and error handling.',
      },
      visual: {
        widget: 'code',
        data: {
          language: 'ts',
          code: `const ALLOWED_ORIGINS = new Set(['https://shop.example']);
const ALLOWED_METHODS = 'GET, POST, PUT, DELETE';
const ALLOWED_HEADERS = 'authorization, content-type';

export async function handle(req: Request): Promise<Response> {
  const origin = req.headers.get('Origin');
  const allowed = origin !== null && ALLOWED_ORIGINS.has(origin);

  const cors: Record<string, string> = { Vary: 'Origin' };
  if (allowed) {
    cors['Access-Control-Allow-Origin'] = origin;
    cors['Access-Control-Allow-Credentials'] = 'true';
  }

  // 1. Preflight: answer it before authentication runs.
  if (req.method === 'OPTIONS' && req.headers.has('Access-Control-Request-Method')) {
    if (!allowed) return new Response(null, { status: 403, headers: cors });
    return new Response(null, {
      status: 204,
      headers: {
        ...cors,
        'Access-Control-Allow-Methods': ALLOWED_METHODS,
        'Access-Control-Allow-Headers': ALLOWED_HEADERS,
        'Access-Control-Max-Age': '600',
      },
    });
  }

  // 2. Real request: CORS headers on every response, errors included.
  let response: Response;
  try {
    response = await route(req); // authentication happens in here
  } catch {
    response = new Response('Internal Server Error', { status: 500 });
  }
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(cors)) headers.set(name, value);
  return new Response(response.body, { status: response.status, headers });
}`,
          highlight: [7, 16, 37],
          caption:
            'A framework-agnostic handler using the standard Fetch API Request and Response, as in Deno, Bun or Cloudflare Workers.',
        },
      },
      sources: ['owasp-html5', 'mdn-cors'],
    },

    // ── 16 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'recap',
      short: 'Recap',
      title: 'Recap',
      body: [
        '- An origin is scheme, host and port. The same-origin policy lets a page **send** requests anywhere but **read** only its own origin’s responses.\n- CORS is the server’s opt-in: `Access-Control-Allow-Origin` must match the page’s origin exactly, or be `*` for public data without cookies.\n- Simple requests go straight out. Anything else is preflighted with `OPTIONS`, and a failed preflight means the real request is never sent.\n- Credentialed requests need `Access-Control-Allow-Credentials: true` and an exact origin. Reflecting `Origin` with credentials hands your users’ data to any site.\n- Use an exact allowlist, `Vary: Origin` and CORS headers on error responses, and consider serving the API from the same origin instead.\n- CORS protects users in browsers. It is not authentication, not authorisation and not CSRF protection.',
      ],
      visual: {
        widget: 'compare',
        data: {
          source: 'table',
          columns: ['Header', 'Sent by', 'Purpose'],
          rows: [
            { cells: ['Origin', 'Browser', 'Says which origin is asking'] },
            {
              cells: [
                'Access-Control-Request-Method / -Headers',
                'Browser (preflight)',
                'Describe the real request',
              ],
            },
            {
              cells: [
                'Access-Control-Allow-Origin',
                'Server',
                'Which origin may read the response',
              ],
            },
            {
              cells: [
                'Access-Control-Allow-Credentials',
                'Server',
                'Allow reading responses to credentialed requests',
              ],
            },
            {
              cells: [
                'Access-Control-Allow-Methods / -Headers',
                'Server (preflight)',
                'What the real request may use',
              ],
            },
            {
              cells: [
                'Access-Control-Max-Age',
                'Server (preflight)',
                'How long to cache the preflight answer',
              ],
            },
            {
              cells: [
                'Access-Control-Expose-Headers',
                'Server',
                'Extra response headers the page may read',
              ],
            },
            { cells: ['Vary: Origin', 'Server', 'Keep caches from mixing answers across origins'] },
          ],
        },
      },
      sources: ['mdn-cors', 'fetch-cors'],
    },
  ],

  alternatives: [
    {
      name: 'Same origin through a reverse proxy',
      howItWorks:
        'Serve the API under the page’s own origin, such as `/api`, using a reverse proxy, CDN rule or hosting rewrite.',
      pros: [
        'No CORS headers and no preflights at all',
        'Cookies are first-party, so no `SameSite=None` is needed',
        'Nothing to misconfigure',
      ],
      cons: [
        'Needs control over routing on the page’s domain',
        'The proxy is an extra hop and must forward headers correctly',
      ],
      useWhen: 'You own both the front end and the API. Usually the best default.',
    },
    {
      name: 'CORS with an exact allowlist',
      howItWorks:
        'The API stays on its own origin and echoes back origins that appear in a fixed list.',
      pros: [
        'One API can serve several front ends',
        'Fine-grained control per origin, method and header',
      ],
      cons: [
        'Preflights add latency to non-simple requests',
        'Easy to get wrong: reflection, suffix matching, `null`',
        'Cross-site cookies depend on browser third-party cookie rules',
      ],
      useWhen: 'Several known front ends on different origins call the same API.',
    },
    {
      name: 'Wildcard `*` without credentials',
      howItWorks:
        '`Access-Control-Allow-Origin: *` on responses that contain no user-specific data.',
      pros: ['The simplest possible configuration', 'Any site can use the API from the browser'],
      cons: [
        'Cannot be combined with cookies or other credentials',
        'Only safe for genuinely public data',
      ],
      useWhen:
        'Public, read-only data with no cookies involved, such as open datasets or public content.',
    },
    {
      name: 'Backend-for-frontend or server-side proxy',
      howItWorks:
        'The browser talks only to its own server, which calls the other API server to server.',
      pros: [
        'No CORS in the browser at all',
        'API keys and tokens stay on the server',
        'Can reshape and cache third-party responses',
      ],
      cons: ['Another service to run and scale', 'Extra latency on every proxied call'],
      useWhen:
        'Calling third-party APIs that do not support CORS, or keeping API keys out of the browser.',
    },
    {
      name: 'JSONP (legacy)',
      howItWorks:
        'Load data as a `<script>` that calls a global function. Script tags were never subject to the same-origin policy.',
      pros: ['Worked in very old browsers, before CORS existed'],
      cons: [
        'Runs the other origin’s code with full access to your page',
        'GET only, with no proper error handling',
        'Any site can include the script and read the data',
      ],
      useWhen: 'Never in new code. Recognise it in legacy systems and replace it.',
    },
  ],

  reviewCards: [
    {
      q: 'Which three parts make up an origin?',
      a: 'Scheme, host and port. The path and query do not count.',
    },
    {
      q: 'Does the same-origin policy stop a simple cross-origin POST from reaching the server?',
      a: 'No. The request is sent and processed; only reading the response is blocked. That is why CORS is not CSRF protection.',
    },
    {
      q: 'What makes a request need a preflight?',
      a: 'Anything a plain form could not send: a method other than GET, HEAD or POST; a non-safelisted header such as Authorization; or a Content-Type other than form-urlencoded, multipart/form-data or text/plain.',
    },
    {
      q: 'Why can you not use `Access-Control-Allow-Origin: *` with cookies?',
      a: 'Browsers reject the wildcard for credentialed requests. The server must name the exact origin and send `Access-Control-Allow-Credentials: true`.',
    },
    {
      q: 'What is wrong with copying the `Origin` header into `Access-Control-Allow-Origin`?',
      a: 'Every origin, including an attacker’s, is then allowed. With credentials, any site can read your users’ data from the API.',
    },
    {
      q: 'Why send `Vary: Origin`?',
      a: 'When the CORS answer depends on the origin, caches must keep a separate copy per origin. Otherwise one origin’s answer is served to another.',
    },
  ],

  sources: [
    {
      id: 'mdn-cors',
      title: 'MDN: Cross-Origin Resource Sharing (CORS)',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS',
    },
    {
      id: 'mdn-sop',
      title: 'MDN: Same-origin policy',
      url: 'https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy',
    },
    {
      id: 'mdn-acao',
      title: 'MDN: Access-Control-Allow-Origin',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Access-Control-Allow-Origin',
    },
    {
      id: 'mdn-max-age',
      title: 'MDN: Access-Control-Max-Age',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Access-Control-Max-Age',
    },
    {
      id: 'mdn-expose',
      title: 'MDN: Access-Control-Expose-Headers',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Access-Control-Expose-Headers',
    },
    {
      id: 'mdn-cors-errors',
      title: 'MDN: CORS errors',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS/Errors',
    },
    {
      id: 'fetch-cors',
      title: 'WHATWG Fetch Standard: the CORS protocol',
      url: 'https://fetch.spec.whatwg.org/#http-cors-protocol',
    },
    {
      id: 'fetch-safelisted',
      title: 'WHATWG Fetch Standard: CORS-safelisted request headers',
      url: 'https://fetch.spec.whatwg.org/#cors-safelisted-request-header',
    },
    {
      id: 'portswigger-cors',
      title: 'PortSwigger Web Security Academy: CORS',
      url: 'https://portswigger.net/web-security/cors',
    },
    {
      id: 'owasp-html5',
      title: 'OWASP HTML5 Security Cheat Sheet: Cross-Origin Resource Sharing',
      url: 'https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html#cross-origin-resource-sharing',
    },
  ],
};

export default cors;
