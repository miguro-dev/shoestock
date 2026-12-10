/** Keyboard accessibility: keeps the focus inside a dialog. */

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

/** Makes Tab / Shift+Tab cycle through the focusable elements of `container`. */
export function trapTab(event, container, selector = FOCUSABLE) {
    if (event.key !== 'Tab') return;

    const focusableElements = [...container.querySelectorAll(selector)];
    if (focusableElements.length === 0) return;
    const first = focusableElements[0];
    const last = focusableElements[focusableElements.length - 1];

    if (event.shiftKey) {
        if (document.activeElement === first) {
            event.preventDefault();
            last.focus();
        }
    } else {
        if (document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }
}
