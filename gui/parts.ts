import ui from "@opencode/ui";

// The building blocks of every view. Sizes, colors and spacing are only decided here (docs/DESIGN.md).

type Extra = Record<string, unknown>;
type Child = ReturnType<typeof ui.text> | null | undefined | false;
type Children = Child[];

/** `extra` replaces the line breaks, for example with `truncate` or `maxLines`. */
const text = (style: Extra) => (value: string, extra: Extra = { wrap: true }) => ui.text(value, { ...style, ...extra });

/** Title of a part of a view. */
export const heading = (value: string) => ui.text(value, { role: "heading", weight: "semibold", size: 13 });
/** Name of the thing a card shows. */
export const cardTitle = text({ weight: "semibold", size: 13 });
/** Text that is meant to be read. */
export const para = text({ size: 12, color: "text-base" });
/** Name of a field or a group of fields. */
export const label = text({ size: 12, weight: "medium", color: "text-base" });
/** Explanations and details. `text-weak` and `text-weaker` are too pale to read. */
export const hint = text({ size: 11, color: "text-base" });
/** A detail that must not be overlooked. */
export const strongHint = text({ size: 11, color: "text-strong" });
/** What is wrong with the thing a card shows. */
export const problem = text({ size: 11, color: "status-danger-strong" });

const FRAME = { w: "full", borderWidth: 1, radius: 10 } as const;

/** One thing in a list. With its name, screen readers can tell apart buttons that are called the same in every card. */
export function card({ name, urgent, ...rest }: Extra & { name?: string; urgent?: boolean }, children: Children) {
  return ui.frame({ ...FRAME, fill: "surface-1", border: urgent ? "status-warning" : "border-weak", pad: 10, gap: 8, ...(name ? { role: "group", label: name } : {}), ...rest }, children);
}

/** A part of an editor. */
export function section(title: string, children: Children, explanation?: string) {
  return ui.frame({ ...FRAME, fill: "surface-1", border: "border-weak", pad: 12, gap: 8 }, [heading(title), explanation ? hint(explanation) : null, ...children]);
}

const TONES = {
  info: { fill: "surface-1", border: "border-weak" },
  next: { fill: "surface-1", border: "accent" },
  warning: { fill: "status-warning-bg", border: "status-warning" },
  danger: { fill: "status-danger-bg", border: "status-danger" },
} as const;

/** Something to know about the view, not a thing of its own. */
export function notice(tone: keyof typeof TONES, children: Children, role?: "alert" | "status") {
  return ui.frame({ ...FRAME, ...TONES[tone], ...(role ? { role } : {}), px: 10, py: 8, gap: 6 }, children);
}

/** Text of others, such as a command: exactly as it is, to be selected, and scrolling when it is long. */
export function quote(value: string) {
  return ui.box({ ...FRAME, maxH: 220, scrollY: true, fill: "surface-1", border: "border-weak", pad: 8 }, [ui.text(value, { size: 11, mono: true, selectable: true, wrap: true })]);
}

/** OpenCode 2.6.7 names a text field after its placeholder; the group gives it its real name. */
export function labeled(name: string, control: Child, explanation?: string, extra: Extra = { w: "full" }) {
  return ui.col({ role: "group", label: name, gap: 4, ...extra }, [label(name), control, explanation ? hint(explanation) : null]);
}

export function loading(value: string) {
  return ui.col({ w: "full", grow: 1, center: true, gap: 8 }, [ui.loader({ size: 20 }), para(value)]);
}

/** Instead of a list that has nothing in it yet. */
export function emptyState(emoji: string, title: string, children: Children) {
  return ui.col({ w: "full", grow: 1, center: true, gap: 10, pad: 24 }, [ui.text(emoji, { size: 32 }), heading(title), ...children]);
}

/** The entries of a tab. */
export const list = (children: Children, extra: Extra = {}) => ui.col({ w: "full", gap: 8, px: 12, py: 10, ...extra }, children);

/** Buttons that belong together. */
export const buttons = (children: Children, extra: Extra = {}) => ui.row({ w: "full", gap: 6, align: "center", wrap: true, ...extra }, children);

/** A view of its own: only the middle scrolls, and `actions` stay in sight. */
export function page(head: Child, children: Children, actions?: Children) {
  return ui.col({ w: "full", h: "full", grow: 1, minH: 0 }, [
    head,
    ui.col({ w: "full", grow: 1, minH: 0, scrollY: true, px: 12, py: 10, gap: 10 }, children),
    ...(actions ? [ui.divider(), ui.row({ w: "full", px: 12, py: 10, gap: 8, align: "center" }, actions)] : []),
  ]);
}
