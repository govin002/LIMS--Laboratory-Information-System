/* ═══════════════════════════════════════════════════════════════
   Number-input behavior guards — installed once at app startup.

   Every numeric field in the app (age, price, discount, counters,
   result values, settings numbers…) must behave like a plain
   numeric text box:
     • ↑/↓ arrow keys never increment/decrement the value
     • mouse wheel over the field never changes the value
     • the native spinner arrows are hidden (CSS in index.css)

   The guards run on document capture phase, so they apply to every
   current and future <input type="number"> without per-field wiring.
   ═══════════════════════════════════════════════════════════════ */

let installed = false;

function isNumberInput(target: EventTarget | null): target is HTMLInputElement {
  return target instanceof HTMLInputElement && target.type === 'number';
}

export function installNumberInputGuards(): void {
  if (installed) return;
  installed = true;

  // Block ArrowUp / ArrowDown — the browser's default action on a focused
  // number input is to step the value up/down, which silently corrupts
  // typed data (e.g. age 41 → 42 while navigating with the keyboard).
  document.addEventListener(
    'keydown',
    (e) => {
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && isNumberInput(e.target)) {
        e.preventDefault();
      }
    },
    { capture: true },
  );

  // Block mouse-wheel stepping (Chrome/Firefox change a focused number
  // input's value on scroll). passive:false is required — preventDefault()
  // is ignored on passive listeners.
  document.addEventListener(
    'wheel',
    (e) => {
      if (isNumberInput(e.target)) {
        e.preventDefault();
      }
    },
    { capture: true, passive: false },
  );
}
