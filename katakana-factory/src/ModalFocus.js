// Existing in-stage overlays own focus; the native sound dialog can cover them.
export class ModalFocus {
  constructor(document, backgrounds, fallback) {
    this.document = document; this.backgrounds = backgrounds; this.fallback = fallback;
    this.current = null; this.blocked = [];
    document.addEventListener('keydown', event => {
      if (!this.current || event.key !== 'Tab' || this.covered()) return;
      const controls = this.controls();
      event.preventDefault();
      if (!controls.length) { this.current.focus(); return; }
      const index = controls.indexOf(document.activeElement);
      const next = index < 0 ? (event.shiftKey ? controls.length - 1 : 0)
        : (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
      controls[next].focus();
    }, true);
    document.addEventListener('focusin', event => {
      if (this.current && !this.covered() && !this.current.contains(event.target)) this.focusFirst();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.current && !this.covered()) this.focusFirst();
    });
  }
  covered() { return Boolean(this.document.querySelector('dialog[open]')); }
  controls() {
    return [...this.current.querySelectorAll('button, [href], input, select, textarea, [tabindex]')]
      .filter(element => !element.disabled && element.tabIndex >= 0 &&
        !element.closest('[hidden], [inert]') && element.getClientRects().length);
  }
  focusFirst() {
    if (this.document.hidden) return;
    const controls = this.controls();
    (controls.includes(this.initial) ? this.initial : controls[0] ?? this.current).focus();
  }
  show(overlay, initial) {
    if (this.current === overlay) return;
    this.reset(); this.opener = this.document.activeElement;
    this.current = overlay; this.initial = initial; overlay.hidden = false;
    overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true'); overlay.tabIndex = -1;
    this.blocked = this.backgrounds().filter(Boolean).map(element => ({ element, inert: element.inert }));
    for (const { element } of this.blocked) element.inert = true;
    this.focusFirst();
  }
  hide(overlay, { restore = true } = {}) {
    if (this.current !== overlay) { overlay.hidden = true; return; }
    const opener = this.opener;
    overlay.hidden = true; overlay.removeAttribute('aria-modal');
    this.current = null; this.initial = null; this.opener = null;
    for (const { element, inert } of this.blocked) element.inert = inert;
    this.blocked = [];
    if (restore) {
      const target = opener?.isConnected && !opener.disabled && opener.tabIndex >= 0 &&
        !opener.closest('[hidden], [inert]') ? opener : this.fallback;
      target?.focus();
    }
  }
  reset() { if (this.current) this.hide(this.current, { restore: false }); }
}
