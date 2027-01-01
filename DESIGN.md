# Design guide

Tools with a UI should look and behave like a stock iOS app: Calendar and Reminders are the reference. This guide covers `html/` pages and pages served from `cloudflare/`.

Tools stay independent, so there is no shared stylesheet. Copy what you need from here. [`html/chat-to-calendar.html`](html/chat-to-calendar.html) uses all of it and is the working example.

Most sizes and colours were measured on an iPhone 17 simulator with iOS 27.0, to about 1px. Accent colours are Apple's published values. `--label2`, `--label3` and `--orange` are darker than Apple's in light mode, so small text stays readable.

## Principles

1. **Content first.** Show the thing being edited, not a description of the tool.
2. **No explanations on screen.** If a control needs a sentence, change the control. Setup and background go in the README.
3. **One prominent action per screen**, on the trailing side or as a full-width button.
4. **Lists lead to sheets.** Show items as short rows. Tap one to edit it in a sheet.
5. **Show the real value.** Fill in defaults where the person can see and change them.
6. **Use system behaviour.** Native date pickers, the system font, light and dark, reduced motion.

## Words

- Labels are one to three words, in title case for buttons: `New Draft`, `Delete`, `Set Up Shortcut`.
- Let the placeholder name the field: `Title`, `Notes`, `Location`. Do not add a heading that repeats it.
- Name the action, never `OK` or `Submit`. Destructive buttons say what happens: `Discard Changes`.
- Errors are a few words, without a full stop: `Can't connect`, `Wrong key`.
- Show state with colour, an icon or a disabled button before using text.
- Never show how the tool works inside: no model names, prompts, rules or defaults explained in prose.
- Exception: say so when an action sends data off the device, in the button itself, as in `Read with AI`.
- Every icon-only button needs an `aria-label`.

## Foundations

```css
:root {
  color-scheme: light dark;
  --bg: light-dark(#f2f2f7, #000);            /* page */
  --card: light-dark(#fff, #1c1c1e);
  --label: light-dark(#000, #fff);
  --label2: light-dark(#6c6c70, #98989f);     /* secondary text */
  --label3: light-dark(#8a8a8e, #8d8d93);     /* placeholders, chevrons */
  --separator: light-dark(#e6e6e7, #3d3d40);
  --fill: light-dark(#e9e9eb, #444448);       /* pills, pressed rows, disabled */
  --blue: light-dark(#0088ff, #0091ff);
  --red: light-dark(#ff383c, #ff4245);
  --green: light-dark(#34c759, #30d158);
  --orange: light-dark(#b25000, #ff9230);     /* warnings */
  --off: light-dark(#c5c5c7, #39393d);        /* switch, off */
  --tint: var(--blue);
}
* { box-sizing: border-box; margin: 0; }
[hidden] { display: none !important; }
html, body { background: var(--bg); }
body, input, textarea, button { font: 17px/22px -apple-system, system-ui, sans-serif; color: var(--label); }
body { -webkit-text-size-adjust: 100%; -webkit-tap-highlight-color: transparent; }
input, textarea, button { border: 0; padding: 0; background: none; border-radius: 0; outline: none; }
input, textarea { width: 100%; min-width: 0; }
::placeholder { color: var(--label3); opacity: 1; }
:is(button, a, .switch, .pill, .segments label):is(:focus-visible, :has(:focus-visible)) { outline: 3px solid var(--blue); outline-offset: 2px; }
main { max-width: 480px; margin: 0 auto; padding: max(12px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(32px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); }
```

**Colour.** Use one tint per screen, blue by default. In Calendar and Reminders, red marks events and blue marks reminders. Green is for switches and success, red for destructive actions, orange for warnings. In dark mode a sheet is raised, so its background and cards are one step lighter than the page.

**Type.** Nothing else is needed:

| Use | Size/line | Weight |
| --- | --- | --- |
| Page title | 34/41 | 700 |
| Main field in a sheet | 22/28 | 600 |
| Rows, buttons, inputs | 17/22 | 400, or 600 for the main button and sheet title |
| Second line of a row, segments | 15/20 | 400, or 500 for segments |
| Note under a card | 13/18 | 400 |

**Space.**

| What | Size |
| --- | --- |
| Side margin | 16px |
| Row | 52px high, 16px side padding; 64px with two lines |
| Between related cards | 12px |
| Between groups | 28px |
| Card radius | 26px, so a single row is a capsule |
| Sheet radius | 38px |
| Tap target | at least 44 × 44px, even if it looks smaller |
| Content width | up to 480px |

## Components

### Card and rows

A card groups rows. Separators are inset on both sides, and never above the first row.

```html
<div class="card">
  <div class="row"><span>All-day</span> <!-- control --></div>
  <button class="row action"><span>New Draft</span></button>
</div>
```

```css
.card { background: var(--card); border-radius: 26px; overflow: hidden; }
.card ~ .card { margin-top: 12px; }
.row { position: relative; display: flex; align-items: center; gap: 8px; width: 100%; min-height: 52px; padding: 9px 16px; text-align: left; color: var(--label); }
.card > * + .row { background: linear-gradient(var(--separator) 0 0) 16px 0 / calc(100% - 32px) .5px no-repeat; }
.row > :first-child { flex: 1; min-width: 0; }
button.row:active, a.row:active { background-color: var(--fill); }
.action { color: var(--tint); }
```

The separator is a background, not `::before`, because inputs and textareas have no pseudo-elements. A row that opens something ends in a chevron. A delete row is red, centred, and in its own card at the bottom.

### Buttons

| Kind | Look |
| --- | --- |
| Main action on a page | Full width, 52px high, 26px radius, blue, white 600 text |
| Toolbar | 44px circle with an icon. Cancel is ✕ on the left, confirm is ✓ on the right, filled with the tint |
| Secondary | A row with tinted text |

```css
.circle { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: light-dark(#fffc, #2c2c2ecc); color: var(--label); box-shadow: 0 0 0 .5px light-dark(#0002, #fff3), 0 2px 10px #0000000d; }
.confirm { background: var(--tint); color: white; box-shadow: none; }
```

Confirm is grey (`--fill` with `--label3`) until the required fields are valid. Do not add a message saying why.

Icons are inline SVG strokes on a 24-unit grid, 2 wide with round ends.

### Sheet

Use `<dialog>` with `showModal()`. ✕ closes it and drops the edits; if there are any, it first shows a red `Discard Changes` capsule under the ✕, which a tap elsewhere dismisses. In dark mode a floating capsule needs a lighter background (`#48484a`) than the cards under it. Escape does the same as ✕.

```css
dialog {
  --bg: light-dark(#f2f2f7, #1c1c1e); --card: light-dark(#fff, #2c2c2e); --off: light-dark(#c5c5c7, #48484a);
  position: fixed; inset: auto 0 0; width: 100%; max-width: 480px; height: calc(100dvh - max(12px, env(safe-area-inset-top))); max-height: none;
  margin: 0 auto; border: 0; border-radius: 38px 38px 0 0; outline: none;
  padding: 0 max(16px, env(safe-area-inset-right)) max(32px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
  background: var(--bg); color: var(--label); overscroll-behavior: contain; scroll-padding: 84px 0 16px;
  transition: translate .35s cubic-bezier(.2, .8, .2, 1);
}
dialog::backdrop { background: #0003; }
dialog header { position: sticky; top: 0; z-index: 2; margin: 0 -16px; padding: 16px; background: linear-gradient(var(--bg) 75%, transparent); }
html:has(dialog[open]) { overflow: hidden; }
@starting-style { dialog[open] { translate: 0 100%; } }
@media (prefers-reduced-motion: reduce) { dialog { transition: none; } }
@media (min-width: 600px) { dialog { inset: 0; height: min(760px, 100dvh - 48px); margin: auto; border-radius: 38px; } }
```

### Segmented control

Radio buttons in a 48px capsule. Use it for two or three choices that change the form.

```css
.segments { flex: 1; max-width: 258px; display: flex; height: 48px; padding: 4px; border-radius: 24px; background: light-dark(#f9f9fd, #2c2c2e); box-shadow: 0 0 0 .5px light-dark(#0002, #fff3); }
.segments label { flex: 1; display: grid; place-items: center; border-radius: 20px; font-size: 15px; font-weight: 500; }
.segments label:has(:checked) { background: light-dark(#e4e4ea, #48484a); }
.segments input { position: absolute; width: 1px; height: 1px; opacity: 0; }
```

### Switch

```html
<label class="switch"><input type="checkbox" role="switch" aria-label="All-day"></label>
```

```css
.switch { position: relative; flex: none; width: 63px; height: 28px; border-radius: 14px; background: var(--off); transition: background .2s; }
.switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 38px; height: 24px; border-radius: 12px; background: white; transition: translate .2s; }
.switch:has(:checked) { background: var(--green); }
.switch:has(:checked)::after { translate: 21px; }
.switch input { position: absolute; inset: -8px 0; width: 100%; height: 44px; opacity: 0; }
```

### Date and time pill

A visible label with a transparent native input on top. This keeps the system picker, shows an empty value properly, and lets you format the text. Update the `<span>` on `input`.

```html
<label class="pill"><span>Mon, Jan 4</span><input type="date" aria-label="Start date"></label>
```

```css
.pill { position: relative; flex: none; display: grid; place-items: center; height: 34px; min-width: 60px; padding: 0 12px; border-radius: 17px; background: var(--fill); }
.pill input { position: absolute; inset: -5px 0; width: 100%; height: 44px; opacity: 0; cursor: pointer; }
.pill.empty { color: var(--tint); }
.pill.wrong { color: var(--red); text-decoration: line-through; }
```

Always include the weekday. Format with `toLocaleDateString(undefined, …)` so it follows the person's language. Moving a start moves its end too.

### Picture thumbnails

Pictures waiting to be used sit in the card they belong to, 64 × 84px with a 12px radius, in a row that scrolls sideways. The whole thumbnail is the remove button, marked with a small ✕. Add pictures from a tinted row: a `<label class="row action">` around a visually hidden `<input type="file" accept="image/*">`.

## iPhone Safari

- Add `viewport-fit=cover` to the viewport and pad with `env(safe-area-inset-*)`.
- Keep inputs at 16px or more, or focusing one zooms the page.
- The keyboard covers the page instead of resizing it, which pushes a sheet's header off the top. Resize the open sheet from `visualViewport`; see `fitSheet` in the example. Detect the keyboard with `document.documentElement.clientHeight`, because `innerHeight` shrinks too as the page slides.
- Do not focus a field while a sheet slides in: Safari scrolls to the wrong place. Focus the dialog itself, with `tabindex="-1"`, which also keeps a focus ring off the ✕.
- The date picker's Reset goes back to the input's `defaultValue`, so set it when the sheet opens.
- Desktop browsers open a picker only from its small icon. Call `showPicker()` on click.
- Keep blur and glass out of content. Use them for toolbars only, if at all.

## Before shipping

- [ ] Every visible word is needed.
- [ ] Works in light and dark, at 375px wide and on a desktop.
- [ ] Checked in Safari on an iPhone or the simulator, with the keyboard open.
- [ ] Works with the keyboard only, and every control has a name.
- [ ] Long, empty and wrong values look right.
