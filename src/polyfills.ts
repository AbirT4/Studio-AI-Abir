/* Runtime polyfills for broad compatibility across older mobile browsers, iOS Safari, Android WebViews, and in-app browsers. */

(function applyBrowserPolyfills() {
  const g: any = typeof globalThis !== 'undefined' ? globalThis : window;

  // 1. Promise.withResolvers (ES2024 - required by pdfjs-dist & modern libs; missing in iOS < 17.4 / Chrome < 119)
  if (typeof Promise !== 'undefined' && typeof (Promise as any).withResolvers !== 'function') {
    (Promise as any).withResolvers = function withResolvers<T>() {
      let resolve!: (value: T | PromiseLike<T>) => void;
      let reject!: (reason?: unknown) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };
  }

  // 2. Map.prototype.getOrInsert & getOrInsertComputed (ES2026 - used by pdfjs-dist v6)
  if (typeof Map !== 'undefined') {
    const mp: any = Map.prototype;
    if (typeof mp.getOrInsert !== 'function') {
      mp.getOrInsert = function getOrInsert(key: unknown, defaultValue: unknown) {
        if (this.has(key)) return this.get(key);
        this.set(key, defaultValue);
        return defaultValue;
      };
    }
    if (typeof mp.getOrInsertComputed !== 'function') {
      mp.getOrInsertComputed = function getOrInsertComputed(
        key: unknown,
        callbackfn: (k: unknown) => unknown
      ) {
        if (this.has(key)) return this.get(key);
        const value = callbackfn(key);
        this.set(key, value);
        return value;
      };
    }
  }

  // 3. WeakMap.prototype.getOrInsert & getOrInsertComputed (ES2026 - used by pdfjs-dist v6)
  if (typeof WeakMap !== 'undefined') {
    const wmp: any = WeakMap.prototype;
    if (typeof wmp.getOrInsert !== 'function') {
      wmp.getOrInsert = function getOrInsert(key: object, defaultValue: unknown) {
        if (this.has(key)) return this.get(key);
        this.set(key, defaultValue);
        return defaultValue;
      };
    }
    if (typeof wmp.getOrInsertComputed !== 'function') {
      wmp.getOrInsertComputed = function getOrInsertComputed(
        key: object,
        callbackfn: (k: object) => unknown
      ) {
        if (this.has(key)) return this.get(key);
        const value = callbackfn(key);
        this.set(key, value);
        return value;
      };
    }
  }

  // 4. Array.prototype.at & String.prototype.at (missing on iOS < 15.4 / Chrome < 92)
  if (typeof Array !== 'undefined' && typeof (Array.prototype as any).at !== 'function') {
    (Array.prototype as any).at = function at(n: number) {
      let idx = Math.trunc(n) || 0;
      if (idx < 0) idx += this.length;
      if (idx < 0 || idx >= this.length) return undefined;
      return this[idx];
    };
  }
  if (typeof String !== 'undefined' && typeof (String.prototype as any).at !== 'function') {
    (String.prototype as any).at = function at(n: number) {
      let idx = Math.trunc(n) || 0;
      if (idx < 0) idx += this.length;
      if (idx < 0 || idx >= this.length) return undefined;
      return this.charAt(idx);
    };
  }

  // 5. String.prototype.replaceAll (missing on Chrome < 85 / Safari < 13.1)
  if (typeof String !== 'undefined' && typeof (String.prototype as any).replaceAll !== 'function') {
    (String.prototype as any).replaceAll = function replaceAll(
      search: string | RegExp,
      replacement: any
    ) {
      if (search instanceof RegExp) {
        if (!search.global) {
          throw new TypeError('replaceAll must be called with a global RegExp');
        }
        return this.replace(search, replacement);
      }
      return this.split(String(search)).join(String(replacement));
    };
  }

  // 6. Object.hasOwn (missing on Chrome < 93 / Safari < 15.4)
  if (typeof Object !== 'undefined' && typeof (Object as any).hasOwn !== 'function') {
    (Object as any).hasOwn = function hasOwn(obj: object, prop: PropertyKey) {
      return Object.prototype.hasOwnProperty.call(obj, prop);
    };
  }

  // 7. structuredClone (missing on Safari < 15.4 / Chrome < 98)
  if (typeof g.structuredClone !== 'function') {
    g.structuredClone = function structuredClone(val: unknown) {
      if (val === undefined || val === null || typeof val !== 'object') return val;
      return JSON.parse(JSON.stringify(val));
    };
  }

  // 8. crypto.randomUUID fallback for non-HTTPS LAN access & older browsers
  if (typeof g.crypto !== 'undefined' && typeof g.crypto.randomUUID !== 'function') {
    g.crypto.randomUUID = function randomUUID() {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    };
  }
})();

export {};
