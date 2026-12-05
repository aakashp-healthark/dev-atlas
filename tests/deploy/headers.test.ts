// @vitest-environment node
/**
 * The Content-Security-Policy in vercel.json allows the inline theme script in
 * index.html by its hash. Editing that script without updating the hash would
 * block it in production, so this test keeps the two in step.
 */
import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import vercelJson from '../../vercel.json?raw';

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

const config = JSON.parse(vercelJson) as VercelConfig;
const csp =
  config.headers
    .find((rule) => rule.source === '/(.*)')
    ?.headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

describe('vercel.json', () => {
  it('allows every inline script in index.html by hash', async () => {
    const scripts = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1] ?? '');
    expect(scripts.length).toBeGreaterThan(0);
    for (const script of scripts) {
      expect(csp, 'update the hash in vercel.json after editing the inline script').toContain(
        `'sha256-${await sha256(script)}'`,
      );
    }
  });

  it('does not fall back to unsafe-inline or unsafe-eval', () => {
    expect(csp).toContain("default-src 'self'");
    expect(csp).not.toMatch(/unsafe-(inline|eval)/);
  });
});
