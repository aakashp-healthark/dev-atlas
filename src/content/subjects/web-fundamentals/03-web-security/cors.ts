import type { CorsScenarioInput } from '../../../../models/cors/scenario';
import type { LessonInput } from '../../../schema';

/** A figure state for the CORS model. Anything left out takes the model's default. */
const scenario = (s: CorsScenarioInput) => s;

type CorsRequestInput = NonNullable<CorsScenarioInput['request']>;
type CorsServerInput = NonNullable<CorsScenarioInput['server']>;

/** A PUT with a JSON body and an Authorization header: never simple. */
const jsonPut: CorsRequestInput = {
  method: 'PUT',
  contentType: 'application/json',
  headers: ['authorization'],
};

/** A server whose preflight answer approves that PUT from the shop. */
const approvesPut: CorsServerInput = {
  allowOrigin: 'allowlist',
  allowMethods: 'GET, PUT',
  allowHeaders: 'authorization, content-type',
};

/** A server that lets the shop read responses to requests with cookies. */
const allowsShopWithCookies: CorsServerInput = { allowOrigin: 'allowlist', allowCredentials: true };

// Old playground scenarios, reused by the steps they illustrate and by the practice step.
const brokenJsonPut = scenario({
  request: { method: 'PUT', contentType: 'application/json' },
  server: { allowOrigin: 'allowlist', allowMethods: 'GET, POST', allowHeaders: 'content-type' },
});
const cookiesAndWildcard = scenario({
  request: { credentials: 'include' },
  server: { allowOrigin: '*', allowCredentials: true },
});
const reflectedOrigin = scenario({
  request: { pageOrigin: 'https://evil.example', credentials: 'include' },
  server: { allowOrigin: 'reflect', allowCredentials: true },
});
const hiddenServerError = scenario({
  server: { allowOrigin: 'allowlist', status: 500, corsOnErrors: false },
});

/** The setup from "In practice": an exact allowlist, credentials, preflight caching. */
const correctSetup = scenario({
  request: { ...jsonPut, credentials: 'include' },
  server: {
    allowOrigin: 'allowlist',
    allowCredentials: true,
    allowMethods: 'GET, POST, PUT, DELETE',
    allowHeaders: 'authorization, content-type',
    maxAge: '600',
  },
});

// Actors for the one hand-drawn diagram the model cannot produce: a preflight cache hit.
const page = { id: 'page', label: 'Page', sub: 'https://shop.example', kind: 'page' } as const;
const browser = { id: 'browser', label: 'Browser', kind: 'browser' } as const;
const api = { id: 'api', label: 'API', sub: 'https://api.shop.example', kind: 'server' } as const;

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
  figure: { model: 'cors', title: 'A fetch() through the browser' },
  steps: [
    // ── 0 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'setup',
      short: 'Origins',
      title: 'What counts as an origin',
      body: [
        'Choose where the page lives and watch **Cross-origin**: the page fetches `https://api.shop.example/orders`, and only a page on `https://api.shop.example` itself shares the API’s origin.',
        'An **origin** is three things: scheme, host and port. Change any one of the three and you have a different origin.',
      ],
      callout: {
        kind: 'insight',
        text: 'An origin is not the same as a **site**. `shop.example` and `api.shop.example` are different origins but the same site. Cookie `SameSite` rules work on sites; CORS works on origins.',
      },
      figure: {
        state: scenario({}),
        caption:
          'A page on https://shop.example fetches https://api.shop.example/orders: a different host, so the request is cross-origin.',
        controls: ['pageOrigin'],
        presets: [
          {
            label: 'Page on api.shop.example',
            note: 'Scheme, host and port all match the API. The request is not cross-origin, and the page reads the response.',
            state: scenario({ request: { pageOrigin: 'https://api.shop.example' } }),
          },
          {
            label: 'Page on evil.example',
            note: 'A different site altogether. To CORS it is just another origin, like shop.example.',
            state: scenario({ request: { pageOrigin: 'https://evil.example' } }),
          },
        ],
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
      deeper: {
        body: [
          '`https://shop.example` and `https://shop.example/cart?id=7` share an origin, because the path and query do not count.',
          'A different origin can sit on the same company’s domain: `https://api.shop.example` is a different origin from `https://shop.example`.',
          'Browsers keep origins apart. Almost every rule in this lesson is about what one origin may do with another.',
        ],
        visuals: [
          {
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
        ],
      },
      sources: ['mdn-sop'],
    },

    // ── 1 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'problem',
      short: 'Blocked',
      title: 'The page cannot read the API’s answer',
      body: [
        "Watch the shop’s page call `fetch('https://api.shop.example/orders')`: the browser sends the request with an `Origin: https://shop.example` header that says who is asking, and the API answers `200 OK` with the orders.",
        'The browser looks in the response for permission to share it, finds none, and withholds it. The page gets a generic `TypeError`.',
      ],
      callout: {
        kind: 'warn',
        text: 'The request **was sent** and the server **did** process it. The same-origin policy blocks *reading* the response, not sending the request.',
      },
      figure: {
        state: scenario({}),
        caption:
          'The request reaches the API and the API answers, but the browser withholds the response from the page.',
      },
      predict: {
        question:
          'The API logs every request it receives. Does this blocked request appear in its logs?',
        options: ['Yes', 'No, the browser blocked it before it left'],
        answer: 0,
        explain:
          'A simple cross-origin request goes out at once. The browser only decides afterwards whether the page may read the answer.',
      },
      deeper: {
        body: [
          'The real reason appears only in the browser console, never in the error object, so a script cannot probe other origins by reading error messages.',
        ],
      },
      sources: ['mdn-sop', 'mdn-cors'],
    },

    // ── 2 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'insight',
      short: 'Why',
      title: 'Why browsers block it',
      body: [
        'Watch the attacker’s page on `https://evil.example` ask for the user’s orders with cookies: the API answers, but the browser withholds the answer.',
        'The rule is: a page may **send** requests anywhere, as it always could with forms and images, but may **read** only responses from its own origin, unless the other origin explicitly allows it. That opt-in is CORS.',
      ],
      callout: {
        kind: 'insight',
        text: 'CORS protects **users in browsers**, not servers. `curl`, scripts and other servers ignore it completely, so the API must still authenticate and authorise every request.',
      },
      figure: {
        state: scenario({
          request: { pageOrigin: 'https://evil.example', credentials: 'include' },
        }),
        caption:
          'An attacker’s page asks for the user’s orders with cookies; the request carries them, but the response is withheld.',
      },
      deeper: {
        body: [
          "The attacker’s page asks for cookies with `credentials: 'include'`. If the user’s session cookie allows cross-site use, the browser attaches it, and the API answers with the user’s orders.",
          'Browsers attach cookies to requests automatically. Newer defaults such as `SameSite=Lax` and third-party cookie blocking limit this for cross-site requests, but many cookies are still sent, and the same-origin policy is older than all of those defaults.',
          'Without the same-origin policy, a page on `https://evil.example` could fetch your account page from your bank and read your balance, messages and tokens, using your cookies, without you noticing.',
        ],
      },
      sources: ['mdn-sop', 'mdn-cors'],
    },

    // ── 3 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'mechanism',
      short: 'Allow-Origin',
      title: 'The server opts in',
      body: [
        'Watch the API’s answer: to let the shop’s page read its responses, it now sends `Access-Control-Allow-Origin: https://shop.example`.',
        'The **browser** compares that value with the request’s `Origin`: if they match exactly, or the value is `*` on a request without cookies, the page gets the response; otherwise it is withheld. The **server** only chose to send the header; it never blocks anything itself.',
      ],
      callout: {
        kind: 'tip',
        text: 'The header holds **one** origin or `*`. It cannot list several. To allow more than one origin, the server checks the request’s `Origin` against its own list and echoes back the one that matches.',
      },
      figure: {
        state: scenario({ server: { allowOrigin: 'allowlist' } }),
        caption:
          'The API names the shop’s origin in Access-Control-Allow-Origin, so the page can read the response.',
        controls: ['pageOrigin', 'allowOrigin'],
        presets: [
          {
            label: 'Allow any origin: *',
            note: 'Without cookies, `*` lets any page read the response.',
            state: scenario({ server: { allowOrigin: '*' } }),
          },
          {
            label: 'Page on http://shop.example',
            note: 'A different scheme, so a different origin. It is not on the list, so the API sends no Access-Control-Allow-Origin and the response is withheld.',
            state: scenario({
              request: { pageOrigin: 'http://shop.example' },
              server: { allowOrigin: 'allowlist' },
            }),
          },
        ],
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
        'Try the presets: this API sends no CORS headers at all, yet the simple requests reach it, and the others stop at an `OPTIONS` request it never approves.',
        'A request is **simple** when a plain HTML form could have sent it anyway: `GET`, `HEAD` or `POST`, with only safelisted headers and content types. Anything else is **preflighted**: the browser asks the server first.',
      ],
      callout: {
        kind: 'warn',
        text: 'This is why CORS is **not** CSRF protection. A simple `POST` from another site still reaches your server and still runs. Only reading the answer is blocked.',
      },
      figure: {
        state: scenario({ request: { method: 'POST', contentType: 'text/plain' } }),
        caption:
          'A POST with a text/plain body is simple, so it reaches the API even though the API never opted in to CORS.',
        controls: ['method', 'contentType', 'headers'],
        presets: [
          {
            label: 'GET, no extra headers',
            note: 'Simple: sent at once, with no preflight.',
            state: scenario({}),
          },
          {
            label: 'POST, text/plain',
            note: 'Simple too, because a form could send it. It reaches the server, which runs it.',
            state: scenario({ request: { method: 'POST', contentType: 'text/plain' } }),
          },
          {
            label: 'POST, application/json',
            note: 'JSON is not a safelisted content type, so the browser sends a preflight. The API does not approve it, so the POST is never sent.',
            state: scenario({ request: { method: 'POST', contentType: 'application/json' } }),
          },
          {
            label: 'GET with Authorization',
            note: 'Authorization is not a safelisted header. The preflight is not approved, so the GET never leaves the browser.',
            state: scenario({ request: { headers: ['authorization'] } }),
          },
        ],
      },
      predict: {
        question:
          'A `fetch` sends `GET` with a custom header, `X-Requested-With: fetch`. Is it a simple request?',
        options: ['Yes, GET is always simple', 'No, custom headers make it preflighted'],
        answer: 1,
        explain:
          'The method is fine, but `X-Requested-With` is not a safelisted header. Any non-safelisted header triggers a preflight.',
      },
      deeper: {
        body: [
          'The browser sends a simple request at once and applies the CORS check only to the response.',
          'In full, a request is simple when it uses method `GET`, `HEAD` or `POST`; only safelisted headers such as `Accept` and `Content-Language`; and, if there is a body, a `Content-Type` of `application/x-www-form-urlencoded`, `multipart/form-data` or `text/plain`.',
          'Forms could always send these to any server, so letting `fetch` send them gives attackers nothing new.',
          'Anything else, such as `PUT`, `DELETE`, a JSON body or an `Authorization` header, could never be sent cross-origin before CORS existed. A server written back then might assume it never receives one, so the browser asks first.',
        ],
        visuals: [
          {
            widget: 'compare',
            data: {
              source: 'table',
              columns: ['Request', 'Simple?', 'Why'],
              rows: [
                {
                  cells: ['GET /orders', 'Yes', 'Safelisted method, no custom headers'],
                  tone: 'good',
                },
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
        ],
      },
      sources: ['mdn-cors', 'fetch-safelisted'],
    },

    // ── 5 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'mechanism',
      short: 'Preflight',
      title: 'Preflight: asking permission first',
      body: [
        'Watch the browser send a **preflight** first: an `OPTIONS` request with no body and no cookies that describes the real request, a `PUT /orders` with a JSON body and an `Authorization` header.',
        'The API answers with what it allows. Only if that answer covers the origin, the method and every listed header does the real `PUT` go out.',
      ],
      callout: {
        kind: 'insight',
        text: 'A preflight costs a full extra round trip before the real request. On a slow mobile connection that can add hundreds of milliseconds.',
      },
      figure: {
        state: scenario({ request: jsonPut, server: approvesPut }),
        caption:
          'The browser sends OPTIONS first; the API allows PUT, Authorization and Content-Type, so the real PUT follows.',
        controls: ['method', 'contentType', 'headers', 'allowMethods', 'allowHeaders'],
        presets: [
          {
            label: 'PUT, JSON and Authorization',
            note: 'The preflight asks about the method PUT and two headers: authorization and content-type.',
            state: scenario({ request: jsonPut, server: approvesPut }),
          },
          {
            label: 'PUT, no extra headers',
            note: 'Only the method needs approval, so the preflight lists no headers.',
            state: scenario({ request: { method: 'PUT' }, server: approvesPut }),
          },
          {
            label: 'GET with Authorization',
            note: 'GET is safelisted, but the Authorization header still needs a preflight.',
            state: scenario({ request: { headers: ['authorization'] }, server: approvesPut }),
          },
        ],
      },
      deeper: {
        body: [
          '`Access-Control-Request-Method` names the method, and `Access-Control-Request-Headers` lists the non-safelisted headers. The server answers with what it allows: `Access-Control-Allow-Methods`, `Access-Control-Allow-Headers` and `Access-Control-Allow-Origin`.',
          'If the answer has a 2xx status and covers the method, every listed header and the origin, the browser sends the real request. Its response must pass the usual `Access-Control-Allow-Origin` check too.',
        ],
      },
      sources: ['mdn-cors', 'fetch-cors'],
    },

    // ── 6 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'problem',
      short: 'Denied',
      title: 'When the preflight says no',
      body: [
        'Watch the sequence stop after `OPTIONS`: the API’s preflight answer lists `Access-Control-Allow-Headers: content-type` but forgets `authorization`. The real `PUT` is **never sent**, so the server never sees it and nothing changes.',
        'A failed preflight is the one case where CORS stops a request from being sent at all.',
      ],
      callout: {
        kind: 'tip',
        text: 'Preflights carry no cookies and no `Authorization` header. If your authentication middleware rejects the `OPTIONS` request with `401`, every preflight fails. Answer preflights before authentication runs.',
      },
      figure: {
        state: scenario({
          request: jsonPut,
          server: { ...approvesPut, allowHeaders: 'content-type' },
        }),
        caption:
          'The preflight answer leaves out authorization, so the browser never sends the PUT.',
        controls: ['method', 'headers', 'allowMethods', 'allowHeaders', 'optionsStatus'],
        presets: [
          {
            label: 'Authorization not allowed',
            note: 'Add authorization to Access-Control-Allow-Headers and the PUT goes through.',
            state: scenario({
              request: jsonPut,
              server: { ...approvesPut, allowHeaders: 'content-type' },
            }),
          },
          {
            label: 'PUT not allowed',
            note: 'The preflight fails, so the PUT is never sent. Add PUT to Access-Control-Allow-Methods.',
            state: brokenJsonPut,
          },
          {
            label: 'Auth before CORS',
            note: 'Preflights carry no credentials, so authentication rejects them with 401. Set the OPTIONS answer to 204.',
            state: scenario({
              request: { headers: ['authorization'] },
              server: {
                allowOrigin: 'allowlist',
                allowHeaders: 'authorization',
                optionsStatus: 401,
              },
            }),
          },
        ],
      },
      predict: {
        question: 'The preflight was denied. Did the order on the server change?',
        options: ['Yes, the PUT ran but its response was hidden', 'No, the PUT was never sent'],
        answer: 1,
        explain:
          'For preflighted requests the browser waits for permission. Without it, the real request never leaves the browser.',
      },
      deeper: {
        body: [
          'A simple request, by contrast, always reaches the server. Here the page gets the same generic `TypeError` as before.',
        ],
      },
      sources: ['mdn-cors', 'mdn-cors-errors'],
    },

    // ── 7 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'technique',
      short: 'Max-Age',
      title: 'Caching the preflight',
      body: [
        'Watch the preflight answer: the API now adds `Access-Control-Max-Age: 600`, which lets the browser reuse that answer for 600 seconds.',
        'The figure runs a single request and does not model the cache, so it always shows the preflight. **Go deeper** shows a second request skipping it.',
      ],
      callout: {
        kind: 'tip',
        text: 'APIs with IDs in the URL gain less from preflight caching. Avoiding preflights altogether, by serving the API from the same origin, removes the cost completely.',
      },
      figure: {
        state: scenario({ request: jsonPut, server: { ...approvesPut, maxAge: '600' } }),
        caption: 'The preflight answer now carries Access-Control-Max-Age: 600.',
        controls: ['maxAge'],
        presets: [
          {
            label: 'No Max-Age',
            note: 'Without the header, browsers keep the answer for only 5 seconds.',
            state: scenario({ request: jsonPut, server: approvesPut }),
          },
          {
            label: 'Max-Age: 600',
            note: 'The browser may reuse this answer for 10 minutes.',
            state: scenario({ request: jsonPut, server: { ...approvesPut, maxAge: '600' } }),
          },
        ],
      },
      deeper: {
        body: [
          'A preflight before every request doubles the round trips.',
          'While the cached answer is fresh, matching requests go straight out. The cache is keyed by origin and **exact URL**, so `/orders/1042` and `/orders/1043` each need their own preflight. A method or header the cached answer did not cover triggers a new one.',
          'Without the header, browsers keep the answer for only 5 seconds. They also cap the value: Chromium at 2 hours, Firefox at 24 hours.',
        ],
        visuals: [
          {
            widget: 'sequence',
            data: {
              actors: [page, browser, api],
              messages: [
                {
                  from: 'page',
                  to: 'browser',
                  label: 'fetch: PUT /orders (again)',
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
                  label: 'PUT /orders',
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
        ],
      },
      sources: ['mdn-max-age', 'fetch-cors'],
    },

    // ── 8 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'mechanism',
      short: 'Credentials',
      title: 'Sending cookies cross-origin',
      body: [
        "Watch **Cookies sent**: by default, `fetch` sends cookies only to its own origin, so the page has to ask with `credentials: 'include'`.",
        'Credentialed responses need a stronger opt-in: `Access-Control-Allow-Credentials: true`, and an `Access-Control-Allow-Origin` that names the exact origin. The `*` wildcard is **rejected** for credentialed requests.',
      ],
      callout: {
        kind: 'insight',
        text: '`shop.example` and `api.shop.example` are the same **site**, so even `SameSite=Lax` cookies are sent here. For a truly cross-site API the cookie must be `SameSite=None; Secure`, and browsers that block third-party cookies may not send it at all.',
      },
      figure: {
        state: scenario({ request: { credentials: 'include' }, server: allowsShopWithCookies }),
        caption:
          "The page sends cookies with credentials: 'include', and the API names its exact origin and allows credentials.",
        controls: ['credentials', 'allowOrigin', 'allowCredentials'],
        presets: [
          {
            label: 'Exact origin and credentials',
            note: 'The cookies go out, and the page can read the response.',
            state: scenario({ request: { credentials: 'include' }, server: allowsShopWithCookies }),
          },
          {
            label: 'Cookies and *',
            note: 'The wildcard does not work with credentials. Which Allow-Origin setting fixes it without opening the API to every site?',
            state: cookiesAndWildcard,
          },
          {
            label: 'No Allow-Credentials',
            note: 'The cookies were sent and the API ran the request, but without Access-Control-Allow-Credentials: true the page cannot read the answer.',
            state: scenario({
              request: { credentials: 'include' },
              server: { allowOrigin: 'allowlist' },
            }),
          },
          {
            label: 'Default credentials mode',
            note: 'With the default mode, no cookies go to the API, and the page still reads the response.',
            state: scenario({ server: allowsShopWithCookies }),
          },
        ],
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
      deeper: {
        body: [
          "The default mode is `credentials: 'same-origin'`. To send the shop’s session cookie to the API, the page has to ask: `fetch(url, { credentials: 'include' })`.",
          'With credentials, `*` is also rejected in `Access-Control-Allow-Headers`, `Access-Control-Allow-Methods` and `Access-Control-Expose-Headers`.',
          'If a preflight is needed, its answer must also include `Access-Control-Allow-Credentials: true`. The preflight itself still carries no cookies.',
        ],
      },
      sources: ['mdn-cors', 'mdn-acao'],
    },

    // ── 9 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'attack',
      short: 'Reflection',
      title: 'Case: the reflected-origin trap',
      body: [
        'Watch the API **allow the attacker’s origin to read** the user’s orders. A developer’s quick fix for the wildcard error copies the request’s `Origin` header into `Access-Control-Allow-Origin` and sends `Access-Control-Allow-Credentials: true`, so every origin now matches, including `https://evil.example`.',
        'The same-origin policy did its job; the server switched it off.',
      ],
      callout: {
        kind: 'warn',
        text: 'Reflecting `Origin` together with credentials is the most common serious CORS bug. For that API it is the same as having no same-origin policy at all.',
      },
      figure: {
        state: reflectedOrigin,
        caption:
          'The API echoes the attacker’s origin and allows credentials, so the attacker’s page reads the user’s orders.',
        controls: ['pageOrigin', 'allowOrigin'],
        presets: [
          {
            label: 'Shop page, reflected origin',
            note: 'For the shop’s own page, reflection looks like a working fix.',
            state: scenario({
              request: { credentials: 'include' },
              server: { allowOrigin: 'reflect', allowCredentials: true },
            }),
          },
          {
            label: 'Reflected origin',
            note: 'The attacker’s page reads the user’s orders. Switch Access-Control-Allow-Origin to Allowlist.',
            state: reflectedOrigin,
          },
          {
            label: 'Attacker page, allowlist',
            note: 'The attacker’s origin is not on the list, so the response is withheld.',
            state: scenario({
              request: { pageOrigin: 'https://evil.example', credentials: 'include' },
              server: allowsShopWithCookies,
            }),
          },
        ],
      },
      deeper: {
        body: [
          "A user who is logged in to the shop visits the attacker’s page, which calls `fetch('https://api.shop.example/orders', { credentials: 'include' })`. The API returns the user’s orders and allows the attacker’s origin to read them.",
          'The attack needs the session cookie to be sent cross-site, for example because it is `SameSite=None`. The figure assumes it is.',
          'The attacker now has the victim’s data and anything else the API returns, such as tokens or personal details.',
        ],
      },
      sources: ['portswigger-cors', 'owasp-html5'],
    },

    // ── 10 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'defense',
      short: 'Allowlist',
      title: 'Defence: an exact allowlist',
      body: [
        'Watch the attacker’s page: its origin is not on the API’s list, so the response is withheld. Keep a fixed list of origins that may read responses; if the request’s `Origin` is on it, echo it back, and if not, send no CORS headers at all.',
        'Never allow the origin `null`: compare the last two presets.',
      ],
      figure: {
        state: scenario({
          request: { pageOrigin: 'https://evil.example', credentials: 'include' },
          server: allowsShopWithCookies,
        }),
        caption:
          'The attacker’s origin is not on the API’s list, so the response has no Access-Control-Allow-Origin and is withheld.',
        controls: ['pageOrigin'],
        presets: [
          {
            label: 'Shop page',
            note: 'On the list: the API echoes the origin back, with Vary: Origin.',
            state: scenario({ request: { credentials: 'include' }, server: allowsShopWithCookies }),
          },
          {
            label: 'Attacker page',
            note: 'Not on the list: no Access-Control-Allow-Origin, so the response is withheld.',
            state: scenario({
              request: { pageOrigin: 'https://evil.example', credentials: 'include' },
              server: allowsShopWithCookies,
            }),
          },
          {
            label: 'Origin: null',
            note: 'A sandboxed iframe sends Origin: null. The list does not contain it, so the response is withheld.',
            state: scenario({
              request: { pageOrigin: 'null', credentials: 'include' },
              server: allowsShopWithCookies,
            }),
          },
          {
            label: 'Allowlist that includes null',
            note: 'An attacker can produce Origin: null with a sandboxed iframe, so this list lets the attacker read.',
            state: scenario({
              request: { pageOrigin: 'null', credentials: 'include' },
              server: { ...allowsShopWithCookies, allowlist: ['https://shop.example', 'null'] },
            }),
          },
        ],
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
      deeper: {
        body: [
          'On each request, look the `Origin` header up in the list. Compare whole origins with exact string equality.',
          'Browsers send the origin `null` from sandboxed iframes, `file:` pages and some redirects, and an attacker can produce it on purpose with a sandboxed iframe.',
          "Pattern matching is where allowlists break: `origin.endsWith('shop.example')` also accepts `https://evilshop.example`, and an unescaped dot in a regular expression lets `https://shopXexample` through.",
          'Send `Vary: Origin` whenever the CORS headers depend on the origin. Otherwise a shared cache can store the answer meant for one origin and serve it to another.',
        ],
        visuals: [
          {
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
        ],
      },
      sources: ['portswigger-cors', 'owasp-html5', 'mdn-cors'],
    },

    // ── 11 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'mechanism',
      short: 'Expose',
      title: 'Which response headers the page can see',
      body: [
        'Open the HTTP exchange to see both headers: the API lists `X-Request-Id` in `Access-Control-Expose-Headers`, so the page can read it.',
        'Without that, even when a response passes the CORS check, the page sees only a short list of response headers, such as `Content-Type` and `Cache-Control`. Expose only what the page needs.',
      ],
      figure: {
        state: scenario({ server: { allowOrigin: 'allowlist', exposeHeaders: 'X-Request-Id' } }),
        caption:
          'The response exposes X-Request-Id, so the page can read it as well as the safelisted headers.',
        controls: ['exposeHeaders'],
      },
      deeper: {
        body: [
          'The full list the page can always read is `Cache-Control`, `Content-Language`, `Content-Length`, `Content-Type`, `Expires`, `Last-Modified` and `Pragma`.',
          'Every other header reads as `null` from `response.headers.get()`, even though the Network tab shows it. The server lists the extra headers the page may read in `Access-Control-Expose-Headers`.',
          'A front end that needs `X-Request-Id` or a pagination `Link` header gets nothing until the server exposes it.',
        ],
        visuals: [
          {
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
                  { name: 'X-Request-Id', value: '7f3a9c', highlight: true, note: 'Readable' },
                  {
                    name: 'Link',
                    value: '</orders?page=2>; rel="next"',
                    highlight: true,
                    note: 'Readable',
                  },
                  {
                    name: 'X-Internal-Trace',
                    value: 'a71b…',
                    note: 'Still hidden from the page',
                  },
                ],
              },
              verdict: {
                allowed: true,
                text: "response.headers.get('X-Request-Id') now returns '7f3a9c'.",
              },
            },
          },
        ],
      },
      sources: ['mdn-expose', 'fetch-cors'],
    },

    // ── 12 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'problem',
      short: 'False alarm',
      title: 'Errors that only look like CORS errors',
      body: [
        'Watch the API crash with `500 Internal Server Error`: its error handler builds the response separately and skips the CORS headers, so the browser reports a **CORS error**.',
        'The page never learns it was a 500; check the Network tab, which shows the real status code even when JavaScript cannot. Then make sure CORS headers are added to **every** response, errors included.',
      ],
      callout: {
        kind: 'warn',
        text: "`mode: 'no-cors'` is not a fix. It turns the response into an opaque one: status `0`, no headers and an empty body. The request still goes out, but the page can read nothing.",
      },
      figure: {
        state: hiddenServerError,
        caption:
          'The 500 response carries no CORS headers, so the page gets a CORS error instead of the real status.',
        controls: ['status', 'corsOnErrors', 'mode'],
        presets: [
          {
            label: 'Hidden 500',
            note: 'The real problem is a 500, but the page sees a CORS error. Turn on CORS headers for error responses.',
            state: hiddenServerError,
          },
          {
            label: 'CORS headers on errors',
            note: 'Now the page can read the response, and sees the real status: 500.',
            state: scenario({ server: { allowOrigin: 'allowlist', status: 500 } }),
          },
          {
            label: "mode: 'no-cors'",
            note: 'The request goes out, but the response is opaque. no-cors never makes a response readable.',
            state: scenario({ ...hiddenServerError, request: { mode: 'no-cors' } }),
          },
        ],
      },
      predict: {
        question: 'Where can you see the real status code of a response blocked by CORS?',
        options: ['In the error caught by JavaScript', 'In the browser’s Network tab', 'Nowhere'],
        answer: 1,
        explain:
          'DevTools sees the full response. JavaScript only gets a generic error, on purpose, so pages cannot learn about other origins.',
      },
      deeper: {
        body: [
          'The same happens with a `502` from a proxy, a `401` from an authentication layer that runs before the CORS middleware, or a `404` for a path the CORS configuration does not cover.',
        ],
      },
      sources: ['mdn-cors-errors', 'mdn-cors'],
    },

    // ── 13 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'practice',
      short: 'Break and fix',
      title: 'Try it: break and fix CORS',
      body: [
        'Predict the result before you change a setting, then open the HTTP exchanges to see the exact headers that decided it.',
        'Each preset is a broken setup, and every setting is open. Change any field and the simulated browser runs the request again, using the rules from the Fetch standard.',
      ],
      callout: {
        kind: 'tip',
        text: 'The simulator leaves out the preflight cache, redirects and cookie rules such as `SameSite`. It assumes the API’s session cookie is sent whenever the credentials mode allows it.',
      },
      figure: {
        state: brokenJsonPut,
        caption:
          'A JSON PUT whose preflight fails: the server does not list PUT in Access-Control-Allow-Methods.',
        controls: [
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
        ],
        presets: [
          {
            label: 'JSON PUT',
            note: 'The preflight fails, so the PUT is never sent. Add PUT to Access-Control-Allow-Methods.',
            state: brokenJsonPut,
          },
          {
            label: 'Cookies and *',
            note: 'The wildcard does not work with credentials. Which Allow-Origin setting fixes it without opening the API to every site?',
            state: cookiesAndWildcard,
          },
          {
            label: 'Reflected origin',
            note: 'The attacker’s page reads the user’s orders. Switch Access-Control-Allow-Origin to Allowlist.',
            state: reflectedOrigin,
          },
          {
            label: 'Hidden 500',
            note: 'The real problem is a 500, but the page sees a CORS error. Turn on CORS headers for error responses.',
            state: hiddenServerError,
          },
        ],
      },
      sources: ['fetch-cors', 'mdn-cors', 'mdn-cors-errors'],
    },

    // ── 14 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'tradeoff',
      short: 'Alternatives',
      title: 'Do you need CORS at all?',
      body: [
        'Compare the presets: from a page on the API’s own origin, the same `PUT` needs no preflight and no CORS headers, so there is no allowlist to get wrong.',
        'Often the simplest answer is to remove the cross-origin request: serve the API from the **same origin**, for example `https://shop.example/api`, through a reverse proxy or your hosting platform’s rewrites. **Go deeper** compares what each approach costs.',
      ],
      figure: {
        state: scenario({ request: { ...jsonPut, pageOrigin: 'https://api.shop.example' } }),
        caption:
          'Page and API share one origin, so the PUT goes straight out with no preflight and no CORS headers.',
        controls: ['pageOrigin'],
        presets: [
          {
            label: 'Cross-origin page',
            note: 'An extra round trip for the preflight, and CORS headers the server has to get right.',
            state: scenario({ request: jsonPut, server: approvesPut }),
          },
          {
            label: 'Same-origin page',
            note: 'One round trip, and the API sends no CORS headers at all.',
            state: scenario({ request: { ...jsonPut, pageOrigin: 'https://api.shop.example' } }),
          },
        ],
      },
      deeper: {
        body: ['CORS is one way to let a page talk to an API on another origin.'],
        visuals: [{ widget: 'compare', data: { source: 'alternatives' } }],
      },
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
      figure: {
        state: correctSetup,
        caption:
          'A credentialed PUT from the shop passes the preflight, and the page reads the response.',
        controls: ['pageOrigin', 'status'],
        presets: [
          {
            label: 'The shop’s page',
            note: 'The preflight passes, the cookies go with the PUT, and the page reads the answer.',
            state: correctSetup,
          },
          {
            label: 'An attacker’s page',
            note: 'Not on the allowlist: the preflight fails and the PUT is never sent.',
            state: scenario({
              ...correctSetup,
              request: { ...correctSetup.request, pageOrigin: 'https://evil.example' },
            }),
          },
          {
            label: 'A server error',
            note: 'The 500 still carries CORS headers, so the page sees the real status.',
            state: scenario({ ...correctSetup, server: { ...correctSetup.server, status: 500 } }),
          },
        ],
      },
      deeper: {
        visuals: [
          {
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
        ],
      },
      sources: ['owasp-html5', 'mdn-cors'],
    },

    // ── 16 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'recap',
      short: 'Recap',
      title: 'Recap',
      body: [
        '- An origin is scheme, host and port; the same-origin policy lets a page **send** requests anywhere but **read** only its own origin’s responses.\n- CORS is the server’s opt-in: `Access-Control-Allow-Origin` must match the page’s origin exactly, or be `*` for public data without cookies.\n- A failed preflight means the real request is never sent.',
        '- Credentialed requests need `Access-Control-Allow-Credentials: true` and an exact origin.\n- CORS protects users in browsers. It is not authentication, not authorisation and not CSRF protection.',
      ],
      deeper: {
        body: [
          '- Simple requests go straight out. Anything else is preflighted with `OPTIONS`.\n- Reflecting `Origin` with credentials hands your users’ data to any site.\n- Use an exact allowlist, `Vary: Origin` and CORS headers on error responses, and consider serving the API from the same origin instead.',
        ],
        visuals: [
          {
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
                {
                  cells: [
                    'Vary: Origin',
                    'Server',
                    'Keep caches from mixing answers across origins',
                  ],
                },
              ],
            },
          },
        ],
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
