# Sufus — mobile responsiveness plan

Written 2026-08-19. Scope: make `apps/web` work on phones, and leave the shell
reusable as a template for other projects.

Current state: exactly one responsive class exists in the whole app
(`sm:grid-cols-2` on the suggestion grid, `App.tsx:314`). Everything else is
desktop-fixed. This is a build, not a polish pass.

Estimated: 4–5 hours with shadcn adoption, 3–4 without. Phases 1 and 4 are the
ones that actually block usage; 5 is what makes it reusable.

---

## Phase 0 — foundation (30 min)

**Viewport height.** `index.css` sets `html, body, #root { height: 100% }` and
`App.tsx:168` is `flex h-full`. On mobile Safari and Chrome, `100%` resolves
against a viewport that changes as the URL bar hides/shows, so the composer
gets pushed under browser chrome. Switch to dynamic viewport units:

```css
html, body, #root { height: 100dvh; }
```

Keep a `height: 100vh` line directly above it as the fallback for older
browsers — `dvh` is well supported now, but the fallback costs one line.

**Safe areas.** Notched iPhones need the composer lifted above the home
indicator. Add to `index.html`:

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
```

then pad the composer with `padding-bottom: max(1.25rem, env(safe-area-inset-bottom))`.

**Breakpoint strategy.** Tailwind's `md` (768px) is the right split point here:
below it, one column and a drawer; at and above it, the current two-pane
layout. Use `md:` consistently — do not mix `sm:` and `md:` for the same
decision. The existing `sm:grid-cols-2` on suggestions is fine as-is and
should stay `sm:`, because two short cards do fit at 640px.

**Input zoom.** iOS Safari zooms the page when focusing an input whose font
size is under 16px. The composer input is `text-[15px]` (`App.tsx:~239`).
Bump to `text-base` (16px) — this is the single most common mobile chat bug.

---

## Phase 0.5 — adopt shadcn/ui (45–60 min)

Optional for the assessment, **strongly recommended for the template**. This is
what stops you hand-writing a focus trap, an Escape handler, a scroll lock and
the `aria-*` wiring — all of which Phase 1 would otherwise need.

### Decide where this lands first

Adding shadcn touches `index.css`, `tsconfig.json`, `vite.config.ts` and adds
dependencies. If the assessment repo is still under review, do this on a
`template` branch or a fork, not on `main`. The mobile work itself (Phases 1–4)
does not require shadcn — it just gets easier.

### Prerequisites this project does not have yet

`components.json` does not exist, and there is **no `@/` path alias** — shadcn
assumes one. Add it in two places:

```jsonc
// apps/web/tsconfig.json
"compilerOptions": {
  "baseUrl": ".",
  "paths": { "@/*": ["./src/*"] }
}
```

```ts
// apps/web/vite.config.ts
import path from "node:path";
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  // …existing plugins
});
```

Both are required. tsconfig satisfies the typechecker, Vite satisfies the
bundler; neither covers the other.

### Init

Run from `apps/web`, not the repo root.

```bash
npx shadcn@latest init -d
```

`-d` is mandatory for a non-interactive run. `-y` alone is **not** enough — it
still prompts for the primitive library. Note that `--style`, `--base-color`
and `--css-variables` were removed in CLI v4 and now error if passed.

Tailwind v4 and Vite are both fully supported, so no config gymnastics needed.

### Back up index.css before you run it

`init` rewrites the CSS file and will introduce its own `@theme inline` block.
Your brand tokens (`--color-brand`, `--color-canvas`, `--color-surface`, …) and
the custom utilities (`.ambient`, `.grid-fade`, `.glow-brand`, `.lift`,
`.dot`, `.fade-up`, `.scroll-thin`) live there. Copy the file first, then
reconcile by hand.

### Theming: map, do not replace

shadcn components reference `--color-background`, `--color-foreground`,
`--color-border`, `--color-primary`, `--color-muted-foreground`. Do not adopt
its zinc palette — point its names at the tokens you already have, so every
shadcn component inherits the Sufus look with zero per-component overrides:

```css
@theme inline {
  --color-background: var(--color-canvas);
  --color-foreground: var(--color-ink);
  --color-card: var(--color-surface);
  --color-border: var(--color-line);
  --color-input: var(--color-line);
  --color-muted-foreground: var(--color-muted);
  --color-primary: var(--color-brand);
  --color-ring: var(--color-brand);
}
```

That mapping *is* the theming seam mentioned in Phase 5. Get it right once and
a future project re-skins by editing six variables.

### Useful while working

```bash
npx shadcn@latest info          # diagnostics: config, installed components, deps
npx shadcn@latest docs sheet    # API reference and examples, inline
npx shadcn@latest view sheet    # source before installing
```

---

## Phase 1 — the shell: sidebar becomes a drawer (30 min with shadcn, 60–75 without)

This is the blocking problem. `Sidebar.tsx:34` is `w-72 shrink-0`, so on a
375px phone the sidebar consumes 288px and leaves 87px for the conversation.

### With shadcn (preferred)

```bash
npx shadcn@latest add sheet
```

`Sheet` is a Radix Dialog underneath, so focus trap, Escape, scroll lock,
`aria-modal` and the backdrop all come with it. Render the **existing**
`<Sidebar>` as the sheet's content — the component itself does not change:

```tsx
{/* mobile */}
<Sheet open={navOpen} onOpenChange={setNavOpen}>
  <SheetContent side="left" className="w-[85vw] max-w-xs p-0 md:hidden">
    <Sidebar … />
  </SheetContent>
</Sheet>

{/* desktop */}
<div className="hidden md:flex">
  <Sidebar … />
</div>
```

Note the import style — the unified package, not the old per-primitive ones:

```tsx
import { Dialog as DialogPrimitive } from "radix-ui"   // current
```

Still yours to wire: `setNavOpen(false)` inside `openConversation` and
`startNew`, so picking a thread reveals it instead of leaving the drawer over
it. Everything below this line is only needed if you skip shadcn.

### By hand (fallback)

Keep the identical markup, change only how it is positioned.

- Default (mobile): `fixed inset-y-0 left-0 z-40 w-[min(20rem,85vw)]` plus
  `-translate-x-full` when closed, `translate-x-0` when open, with
  `transition-transform duration-200`.
- `md:` and up: `md:static md:translate-x-0 md:w-72` — back to today's layout.

**Supporting pieces:**
- `const [navOpen, setNavOpen] = useState(false)` in `App.tsx`.
- A backdrop: `fixed inset-0 z-30 bg-black/50 md:hidden`, rendered only when
  open, click closes.
- A hamburger button in the header, `md:hidden`, minimum 44×44 tap target.
- Close the drawer inside `openConversation` — picking a thread should reveal
  it, not leave the drawer covering it. One line: `setNavOpen(false)`.
- Also close on `startNew`.
- Escape key closes it. `useEffect` with a `keydown` listener.
- Lock body scroll while open (`overflow: hidden` on `document.body`),
  otherwise the page behind scrolls under the drawer on iOS.

**Accessibility:** the toggle needs `aria-expanded` and `aria-controls`, and
the `<aside>` needs an `id`. Cheap to add now, annoying to retrofit.

---

## Phase 2 — header (20 min)

`App.tsx:179` is `h-14 ... px-6` holding: logo, "Sufus", separator, conversation
title, and three agent legend chips. That will not fit at 375px.

- Hamburger first, `md:hidden`.
- Agent legend: `hidden md:flex`. It is decoration, not function — the per
  message badges already carry the same information.
- Conversation title: needs `truncate` and a `min-w-0` parent, or flexbox will
  refuse to shrink it. This is the classic flex truncation trap — `min-w-0` on
  the flex child is what actually makes `truncate` work.
- Reduce padding to `px-4 md:px-6`.
- Consider dropping `backdrop-blur-sm` below `md` — it is a real per-frame cost
  on mid-range Android during scroll.

---

## Phase 3 — content density (45 min)

**Hero (`EmptyState`).** Currently `h-20 w-20` badge, `text-5xl` wordmark,
`mt-6`/`mt-8` rhythm. On a 667px-tall phone, minus header and composer, there
is roughly 480px of room. Scale it down:

- badge `h-14 w-14 md:h-20 md:w-20`
- wordmark `text-3xl md:text-5xl`
- tagline `tracking-[0.2em] md:tracking-[0.3em]` — wide tracking overflows narrow screens
- vertical rhythm `mt-4 md:mt-6`, `mt-6 md:mt-8`
- the agent chip row: allow `flex-wrap` and `gap-1.5`

**Messages (`Message.tsx`).** `max-w-[75%]` on the user bubble (line 97) wastes
horizontal space on a phone. Use `max-w-[85%] md:max-w-[75%]`. The assistant
`max-w-[75ch]` (line 141) is fine — `ch` already degrades gracefully.

The avatar column is `h-7 w-7` plus gap; consider hiding avatars below `md`
and relying on the agent badge, which recovers ~40px of width per row.

**Activity (`Activity.tsx`).** Line 75 is `w-20 shrink-0` for the label column
inside the routing card — a fixed 80px gutter that squeezes the value on
narrow screens. Make it `w-16 md:w-20`, or stack label-over-value below `md`.

**Composer.** Already `flex` with `min-w-0 flex-1` on the input, which is
correct. Just shrink the Send button padding: `px-4 md:px-5`.

**Horizontal overflow.** After each phase, confirm nothing scrolls sideways.
Fast check in DevTools console:

```js
[...document.querySelectorAll('*')].filter(el => el.scrollWidth > document.documentElement.clientWidth)
```

---

## Phase 4 — touch affordances (30 min)

**This one is an actual bug, not a layout nicety.** `Sidebar.tsx:95`, the
delete button, is `opacity-0 ... group-hover:opacity-100`. There is no hover on
touch, so **conversations cannot be deleted on a phone at all.**

Fix: `opacity-100 md:opacity-0 md:group-hover:opacity-100`. Always visible on
touch, hover-revealed on desktop.

While there:
- Delete is currently `px-1.5 py-0.5` — far below the 44×44 minimum. Give it
  explicit `h-9 w-9 md:h-auto md:w-auto` on mobile.
- Conversation rows should have `py-2.5 md:py-2` for a comfortable target.
- Add `-webkit-tap-highlight-color: transparent` in `index.css` and pair it
  with a visible `active:` state, otherwise taps feel dead.
- Audit any other `group-hover:` — same class of bug wherever it appears.

---

## Phase 5 — make it reusable (45 min, optional)

The point of this phase is that the next project should get the shell for free.

Extract from `App.tsx` into `components/AppShell.tsx`:

```tsx
<AppShell sidebar={<Sidebar … />} header={<Header … />}>
  {children}
</AppShell>
```

`AppShell` owns: the drawer state, `100dvh`, and the safe-area padding — and if
Phase 0.5 was done, `Sheet` owns the backdrop, Escape handler, focus trap and
scroll lock, so `AppShell` stays about forty lines. It knows nothing about
conversations or agents. That is the whole reusable asset — every chat-shaped
or dashboard-shaped app needs exactly this and nothing more.

With shadcn in place the template becomes genuinely portable: `AppShell` +
`components.json` + the token mapping. A new project runs `init -d`, pastes the
mapping, and has the shell and the theme on day one.

Keep the brand tokens in `index.css` as the theming seam: a new project swaps
`--color-brand`, `--color-brand-hi`, `--color-brand-soft` and the shell
re-skins itself. Do not hardcode `orange-500` anywhere; it is already tokenised
today, so the discipline is just to keep it that way.

`Logo.tsx` and `Pitch.tsx` stay project-specific — do not generalise them.

---

## Test checklist

Chrome DevTools device toolbar covers most of it, but check a real phone for
the URL-bar behaviour — that is the one thing the emulator gets wrong.

- [ ] 375×667 (iPhone SE) — the tightest realistic case
- [ ] 390×844 (iPhone 15) — check the home-indicator gap
- [ ] 768×1024 (iPad portrait) — verify the `md` boundary looks deliberate
- [ ] Landscape phone (667×375) — hero must not overflow; may need `max-h` on the badge
- [ ] Drawer: open, pick a conversation, confirm it closes and the thread shows
- [ ] Delete a conversation with touch only
- [ ] Focus the composer on real iOS — confirm no zoom, confirm it stays above the keyboard
- [ ] Send a message and watch a stream arrive with the drawer closed
- [ ] No horizontal scroll at any width (use the snippet above)
- [ ] `turbo run typecheck` clean

---

## Order of work

1. Phase 0 — nothing else works properly without `dvh` and the 16px input
2. Phase 4 — smallest diff, fixes a genuine bug
3. Phase 0.5 — only if this is the template branch; skip on the assessment repo
4. Phase 1 — the big one, and much smaller if 0.5 was done
5. Phase 2, then 3
6. Phase 5 only once the rest is verified on a device

Phases 0 and 4 alone are about 45 minutes and take the app from unusable to
usable on a phone. Everything after that is refinement.
