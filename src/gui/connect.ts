import { withoutSecrets } from "../redact.js";
import { t } from "./i18n.js";

type Method = { type: string; id?: string; label?: string; command?: readonly string[]; form?: unknown };
type Service = { id: string; name: string; methods: Method[] };
type Answer = { ok: boolean; status: number; json?: any; text?: string; error?: string };

/** A sign-in that is waiting for the user or for a command. */
export type Attempt = {
  kind: "oauth" | "command";
  id: string;
  service: { id: string; name: string };
  directory: string;
  url: string | null;
  instructions: string;
  /** The user may have to bring a code or an address back from the browser. */
  takesCode: boolean;
  expires: number;
};

export type ConnectorOptions = {
  /** Straight to OpenCode: a key never passes through the server part of this plugin. */
  request(method: "GET" | "POST" | "DELETE", path: string, body: unknown, directory: string): Promise<Answer>;
  openExternal(url: string): void;
  select(spec: { title: string; body?: string; placeholder?: string; options: Array<{ value: string; label: string; description?: string }> }): Promise<string | null | undefined>;
  prompt(spec: { title: string; body?: string; placeholder?: string; confirmLabel?: string; secret?: boolean }): Promise<string | null | undefined>;
  confirm(spec: { title: string; body?: string; confirmLabel?: string; destructive?: boolean }): Promise<boolean>;
  /** In seconds. */
  wait(seconds: number): Promise<unknown>;
  changed(): void;
  /** Something is connected or disconnected now. */
  done(directory: string, title: string, name: string): void;
  failed(message: string): void;
};

const PAUSE = 2;
const path = (id: string, rest = "") => `/api/integration/${encodeURIComponent(id)}${rest}`;

export function createConnector(options: ConnectorOptions) {
  let attempt: Attempt | null = null;

  /** Without `secret`: OpenCode may repeat in an error what it was sent. */
  async function call(method: "GET" | "POST" | "DELETE", target: string, body: unknown, directory: string, secret?: string): Promise<any> {
    const answer = await options.request(method, target, body, directory);
    if (answer.ok) return answer.json?.data ?? answer.json;
    const message = String(answer.json?.message || answer.error || answer.text || t("Request failed ({{status}})", { status: answer.status }));
    throw Object.assign(new Error(withoutSecrets(secret ? message.replaceAll(secret, "…") : message)), { status: answer.status });
  }

  function methodLabel(method: Method): string {
    if (method.type === "key") return method.label || t("API key");
    return method.label || (method.type === "oauth" ? t("Sign in with the browser") : method.type === "command" ? t("Run a command") : t("Use existing credentials"));
  }

  async function cancel(): Promise<void> {
    const current = attempt;
    if (!current) return;
    attempt = null;
    options.changed();
    // It ends by itself as well.
    await call("DELETE", path(current.service.id, `/connect/${current.kind}/${encodeURIComponent(current.id)}`), undefined, current.directory).catch(() => undefined);
  }

  function open(current: Attempt): void {
    if (current.url && /^https?:\/\//i.test(current.url)) options.openExternal(current.url);
  }

  async function follow(current: Attempt): Promise<void> {
    while (attempt === current) {
      await options.wait(PAUSE);
      if (attempt !== current) return;
      let state: any;
      try {
        state = await call("GET", path(current.service.id, `/connect/${current.kind}/${encodeURIComponent(current.id)}`), undefined, current.directory);
      } catch (error) {
        // OpenCode forgets an attempt that is over; anything else may be a short interruption.
        if ((error as { status?: number }).status !== 404 && Date.now() < current.expires) continue;
        state = { status: "expired" };
      }
      if (attempt !== current) return;
      if (state?.status === "pending" && Date.now() < current.expires) {
        if (current.kind === "command" && typeof state.message === "string" && state.message !== current.instructions) {
          current.instructions = state.message;
          options.changed();
        }
        continue;
      }
      attempt = null;
      options.changed();
      if (state?.status === "complete") options.done(current.directory, t("Connected"), current.service.name);
      else options.failed(t("{{name}} was not connected: {{error}}", { name: current.service.name, error: withoutSecrets(String(state?.message ?? "")) || t("The time for signing in is over.") }));
    }
  }

  function begin(next: Attempt): void {
    attempt = next;
    options.changed();
    open(next);
    void follow(next);
  }

  async function connectWith(service: Service, method: Method, directory: string): Promise<void> {
    if (method.type === "key") {
      const key = (
        await options.prompt({
          title: t("API key for {{name}}", { name: service.name }),
          body: t("The key goes straight to OpenCode and is stored there. This plugin does not keep it."),
          confirmLabel: t("Connect"),
          secret: true,
        })
      )?.trim();
      // OpenCode would even store an empty one.
      if (!key) return;
      await call("POST", path(service.id, "/connect/key"), { key }, directory, key);
      return options.done(directory, t("Key saved"), service.name);
    }
    if (method.type === "command") {
      const command = (method.command ?? []).join(" ");
      if (!(await options.confirm({ title: t("Run this command to connect {{name}}?", { name: service.name }), body: command, confirmLabel: t("Run") }))) return;
    }
    await cancel();
    if (method.type === "external") {
      await call("POST", path(service.id, "/connect/external"), { methodID: method.id }, directory);
      return options.done(directory, t("Connected"), service.name);
    }
    const kind = method.type === "command" ? "command" : "oauth";
    const started = await call("POST", path(service.id, `/connect/${kind}`), { methodID: method.id }, directory);
    const expires = Number(started?.time?.expires);
    begin({
      kind,
      id: String(started.attemptID),
      service: { id: service.id, name: service.name },
      directory,
      url: typeof started.url === "string" ? started.url : null,
      instructions: String(started.instructions ?? ""),
      takesCode: started.mode === "code" || started.paste === true,
      expires: Number.isFinite(expires) ? expires : Date.now() + 600_000,
    });
  }

  return {
    attempt: (): Attempt | null => attempt,
    cancel,
    reopen: (): void => void (attempt && open(attempt)),

    /** Lets the user choose what to connect, and connects it. */
    async connectAny(directory: string): Promise<void> {
      const services: Service[] = ((await call("GET", "/api/integration", undefined, directory)) as any[])
        // Servers have their own button, and an environment variable is not set here.
        .filter((item) => item?.metadata?.source !== "mcp" && item?.methods?.some((method: Method) => method.type !== "env"))
        .sort((a, b) => String(a.name).localeCompare(String(b.name)));
      const id = await options.select({ title: t("Connect a service"), placeholder: t("Search services"), options: services.map((item) => ({ value: item.id, label: item.name })) });
      if (id) await this.connect(id, directory);
    },

    async connect(id: string, directory: string): Promise<void> {
      const service = (await call("GET", path(id), undefined, directory)) as Service;
      const all = service.methods.filter((method) => method.type !== "env");
      const methods = all.filter((method) => !method.form);
      if (methods.length === 0) throw new Error(t("{{name}} needs more details to connect. Please do that in the settings of OpenCode.", { name: service.name }));
      let method = methods[0]!;
      if (methods.length > 1) {
        const picked = await options.select({ title: t("How do you want to connect {{name}}?", { name: service.name }), options: methods.map((item, index) => ({ value: String(index), label: methodLabel(item) })) });
        if (picked === null || picked === undefined || !methods[Number(picked)]) return;
        method = methods[Number(picked)]!;
      }
      await connectWith(service, method, directory);
    },

    /** For a sign-in whose browser cannot reach this computer, or that shows a code. */
    async enterCode(): Promise<void> {
      const current = attempt;
      if (!current) return;
      const code = (await options.prompt({ title: t("Code or address from the browser"), body: t("Paste the code that is shown, or the address of the last page."), confirmLabel: t("Connect"), secret: true }))?.trim();
      if (!code || attempt !== current) return;
      await call("POST", path(current.service.id, `/connect/oauth/${encodeURIComponent(current.id)}/complete`), { code }, current.directory, code);
    },

    async disconnect(name: string, account: { id: string; label: string }, directory: string): Promise<void> {
      const confirmed = await options.confirm({
        title: t("Disconnect {{name}}?", { name }),
        body: t("OpenCode deletes the stored credentials “{{label}}”, for all agents and chats. To use them again you have to connect once more.", { label: account.label }),
        confirmLabel: t("Disconnect"),
        destructive: true,
      });
      if (!confirmed) return;
      await call("DELETE", `/api/credential/${encodeURIComponent(account.id)}`, undefined, directory);
      options.done(directory, t("Disconnected"), name);
    },

    /** Until OpenCode is restarted; its configuration stays as it is. */
    async switchServer(name: string, isOn: boolean, directory: string): Promise<void> {
      await call("POST", `/api/experimental/mcp/${encodeURIComponent(name)}/${isOn ? "connect" : "disconnect"}`, {}, directory);
      options.done(directory, isOn ? t("Connecting …") : t("Switched off"), name);
    },
  };
}
