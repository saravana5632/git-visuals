/**
 * Generates deterministic 7-character hex identifiers for simulated Git blobs and commits.
 * Keeps test output and DAG coordinates 100% reproducible without WebCrypto async calls.
 */
export function shortHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;

  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }

  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  const combined = (h2 >>> 0).toString(16).padStart(4, '0') + (h1 >>> 0).toString(16).padStart(4, '0');
  return combined.slice(0, 7);
}

export function hashBlob(path: string, content: string): string {
  return shortHash(`blob:${path}:${content}`);
}

export function hashCommit(
  message: string,
  parentIds: string[],
  counter: number,
  treeKeys: string[],
): string {
  return shortHash(`commit:${counter}:${parentIds.join(',')}:${message}:${treeKeys.join('|')}`);
}
