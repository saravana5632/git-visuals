export interface LexResult {
  ok: boolean;
  tokens: string[];
  error?: string;
}

/**
 * Splits a shell command line into tokens while honoring single quotes, double quotes,
 * backslash escapes, and output redirection markers (`>` and `>>`).
 */
export function tokenizeCommand(raw: string): LexResult {
  const input = raw.trim();
  if (!input) {
    return { ok: true, tokens: [] };
  }

  const tokens: string[] = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let hasToken = false;

  const pushCurrent = () => {
    if (hasToken || current.length > 0) {
      tokens.push(current);
      current = '';
      hasToken = false;
    }
  };

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (inSingle) {
      if (ch === "'") {
        inSingle = false;
      } else {
        current += ch;
      }
      continue;
    }

    if (inDouble) {
      if (ch === '\\' && i + 1 < input.length) {
        const next = input[i + 1];
        if (next === '"' || next === '\\' || next === 'n') {
          current += next === 'n' ? '\n' : next;
          i++;
          continue;
        }
      }
      if (ch === '"') {
        inDouble = false;
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === "'") {
      inSingle = true;
      hasToken = true;
      continue;
    }

    if (ch === '"') {
      inDouble = true;
      hasToken = true;
      continue;
    }

    if (ch === '\\' && i + 1 < input.length) {
      current += input[i + 1];
      hasToken = true;
      i++;
      continue;
    }

    if (/\s/.test(ch)) {
      pushCurrent();
      continue;
    }

    if (ch === '>') {
      pushCurrent();
      if (input[i + 1] === '>') {
        tokens.push('>>');
        i++;
      } else {
        tokens.push('>');
      }
      continue;
    }

    current += ch;
    hasToken = true;
  }

  if (inSingle || inDouble) {
    return {
      ok: false,
      tokens: [],
      error: `syntax error: unclosed ${inSingle ? 'single' : 'double'} quote in command`,
    };
  }

  pushCurrent();
  return { ok: true, tokens };
}
