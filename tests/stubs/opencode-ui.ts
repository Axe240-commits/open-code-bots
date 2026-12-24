// Minimal stand-in for the host-provided `@opencode/ui` module in Vitest.
export type StubNode = { type: string; args: any[] };

const callable = (type: string) => (...args: any[]): StubNode => ({ type, args });

const ui = new Proxy(
  { hex: (color: string) => color },
  {
    get(target, property) {
      if (property in target) return (target as any)[property];
      if (typeof property !== "string") return undefined;
      return callable(property);
    },
  },
);

export default ui as any;
