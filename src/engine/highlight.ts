/**
 * Syntax highlighting with Shiki, loaded on demand.
 *
 * Shiki, its themes and each grammar are separate chunks, fetched the first time
 * a code block needs them. Highlighting returns tokens, not HTML: the caller renders
 * them as React elements. Each token carries its light and dark colours as the CSS
 * variables --shiki-light and --shiki-dark; the stylesheet picks one per theme.
 */
import type { HighlighterCore } from 'shiki/core';
import type { CodeData } from '../content/schema';

export type CodeLanguage = CodeData['language'];

export interface Token {
  content: string;
  style?: Record<string, string>;
}

const grammars = {
  ts: () => import('shiki/langs/typescript.mjs'),
  js: () => import('shiki/langs/javascript.mjs'),
  http: () => import('shiki/langs/http.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  python: () => import('shiki/langs/python.mjs'),
  shell: () => import('shiki/langs/shellscript.mjs'),
  html: () => import('shiki/langs/html.mjs'),
} satisfies Record<Exclude<CodeLanguage, 'text'>, () => Promise<unknown>>;

const shikiNames: Record<keyof typeof grammars, string> = {
  ts: 'typescript',
  js: 'javascript',
  http: 'http',
  json: 'json',
  python: 'python',
  shell: 'shellscript',
  html: 'html',
};

let highlighter: Promise<HighlighterCore> | undefined;
const loadedGrammars = new Map<CodeLanguage, Promise<void>>();

function getHighlighter(): Promise<HighlighterCore> {
  highlighter ??= (async () => {
    const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
    ]);
    return createHighlighterCore({
      engine: createJavaScriptRegexEngine(),
      themes: [import('shiki/themes/github-light.mjs'), import('shiki/themes/github-dark.mjs')],
      langs: [],
    });
  })();
  return highlighter;
}

/** Tokens per line, or null for plain text. */
export async function highlight(code: string, language: CodeLanguage): Promise<Token[][] | null> {
  if (language === 'text') return null;

  const hl = await getHighlighter();
  let grammar = loadedGrammars.get(language);
  if (!grammar) {
    grammar = hl.loadLanguage(grammars[language]());
    loadedGrammars.set(language, grammar);
  }
  await grammar;

  const { tokens } = hl.codeToTokens(code, {
    lang: shikiNames[language],
    themes: { light: 'github-light', dark: 'github-dark' },
    defaultColor: false,
  });
  return tokens.map((line) =>
    line.map((token) => ({
      content: token.content,
      ...(token.htmlStyle ? { style: token.htmlStyle } : {}),
    })),
  );
}
