/** Confirmation mini-modal (#confirmOverlay). One modal reused to discard changes and to delete a product. */

export const confirmOverlay = document.getElementById('confirmOverlay');
export const confirmKeepEditingButton = document.getElementById('confirmKeepEditing');
export const confirmDiscardButton = document.getElementById('confirmDiscard');

let confirmAction = () => {}; // function to call when the user confirms

/** Shows the confirmation with the given texts; `onOk` runs when the user accepts. */
export function openConfirm({ title, text, keepLabel, okLabel, onOk }) {
    confirmOverlay.querySelector('h4').textContent = title;
    confirmOverlay.querySelector('p').textContent = text;
    confirmKeepEditingButton.textContent = keepLabel;
    confirmDiscardButton.textContent = okLabel;
    confirmAction = onOk;
    confirmOverlay.classList.add('active');
    confirmDiscardButton.focus();
}

export function closeConfirm() {
    confirmOverlay.classList.remove('active');
}

export function isConfirmOpen() {
    return confirmOverlay.classList.contains('active');
}

/** Runs the action chosen in openConfirm (wired to the "accept" button in main.js). */
export function runConfirmAction() {
    confirmAction();
}
