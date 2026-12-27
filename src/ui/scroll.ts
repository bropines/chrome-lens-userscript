/**
 * A page can cancel the wheel in capture before it reaches our shadow root.
 * The host stops bubbling, but that cannot restore a cancelled default action.
 * Keep a combobox's search field and options on the same scroll surface.
 */
function scrollTarget(start: HTMLElement, cancelled: boolean): HTMLElement | null {
  const popup = start.closest('.lt-ui-combobox__popover');
  if (popup) {
    const list = popup.querySelector<HTMLElement>('.lt-ui-combobox__list');
    if (list && list.scrollHeight > list.clientHeight) return list;
  }
  if (!cancelled) return null;
  // parentElement stops at the shadow boundary. Never scroll the page here.
  for (let node: HTMLElement | null = start; node; node = node.parentElement) {
    if (node.scrollHeight <= node.clientHeight) continue;
    const overflow = getComputedStyle(node).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') return node;
  }
  return null;
}

export function scrollWheel(event: WheelEvent): void {
  if (event.ctrlKey || event.metaKey || event.shiftKey || !event.deltaY) return;
  if (!event.cancelable && !event.defaultPrevented) return;
  const start = event.target as Element | null;
  if (!start?.closest) return;
  const target = scrollTarget(start as HTMLElement, event.defaultPrevented);
  if (!target) return;

  // Cancel before moving, including at the ends, so we never scroll twice.
  event.preventDefault();
  const unit = event.deltaMode === 2 ? target.clientHeight : event.deltaMode === 1
    ? parseFloat(getComputedStyle(target).lineHeight) || 16
    : 1;
  target.scrollTop += event.deltaY * unit;
}
