import { z } from "zod";

function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export const UpdateSchema: any = z.any();
export function extractCommand(...args: any[]): any { return args[0] ?? {}; }
export function isCommand(..._args: any[]): boolean { return false; }
export function validateUpdate(...args: any[]): any { return args[0] ?? {}; }
