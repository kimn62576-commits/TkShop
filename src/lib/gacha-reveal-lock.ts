const LOCK_REGISTRY_KEY = "__tkshopGachaRevealLocks";

function getLockSet(): Set<string> | null {
  if (typeof window === "undefined") return null;
  const win = window as any;
  if (!(win[LOCK_REGISTRY_KEY] instanceof Set)) {
    win[LOCK_REGISTRY_KEY] = new Set<string>();
  }
  return win[LOCK_REGISTRY_KEY] as Set<string>;
}

export function isGachaRevealLocked(): boolean {
  const set = getLockSet();
  return Boolean(set && set.size > 0);
}

export function acquireGachaRevealLock(source: string): void {
  const set = getLockSet();
  if (!set) return;
  const wasEmpty = set.size === 0;
  set.add(source);
  if (wasEmpty) {
    window.dispatchEvent(new Event("gachaRevealLocked"));
  }
}

export function releaseGachaRevealLock(source: string): void {
  const set = getLockSet();
  if (!set || !set.has(source)) return;
  set.delete(source);
  if (set.size === 0) {
    window.dispatchEvent(new Event("gachaRevealUnlocked"));
  }
}
