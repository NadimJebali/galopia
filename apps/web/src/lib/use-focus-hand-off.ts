'use client';

import { useEffect, useId, useRef } from 'react';

/**
 * Hands the keyboard focus to an inline panel (a confirmation, an editor) when it opens, and back
 * to the button that opened it when it closes: that button is often hidden while the panel shows,
 * and the focus would otherwise fall back to the top of the page. `opened` says what is open, or
 * null: in a list, which row's button to give the focus back to.
 *
 * Give what should take the focus (a warning, the panel itself) `id={panelId}` and tabIndex -1,
 * and the button that opens the panel for `key` `id={buttonId(key)}`.
 */
export function useFocusHandOff(opened: string | null) {
  const id = useId();
  const previous = useRef(opened);
  const panelId = `${id}panel`;
  const buttonId = (key: string) => `${id}button-${key}`;

  useEffect(() => {
    const was = previous.current;
    previous.current = opened;
    if (opened === was) return;
    // After a confirmed action the button may be gone (a closed ride has no Close): the page's
    // status message says what happened instead.
    const target = opened !== null ? `${id}panel` : was !== null ? `${id}button-${was}` : null;
    if (target) document.getElementById(target)?.focus();
  }, [opened, id]);

  return { panelId, buttonId };
}
