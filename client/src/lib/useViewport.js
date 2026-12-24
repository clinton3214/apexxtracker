import { useEffect, useState } from 'react';

function isTextInputElement(el) {
  if (!el || !el.tagName) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'textarea') return true;
  if (tag === 'input') {
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    return ['text', 'password', 'search', 'email', 'url', 'tel', 'number'].includes(type);
  }
  return Boolean(el.isContentEditable);
}

/**
 * Tracks mobile virtual keyboard visibility & visual viewport height.
 * Sets CSS custom property --vvh to the visible viewport height (px)
 * so fixed/sticky UI and bottom sheets never hide behind the keyboard.
 */
export function useMobileViewport() {
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    let baselineHeight = window.innerHeight;
    let focusedText = false;

    const update = () => {
      const vv = window.visualViewport;
      const visibleHeight = vv ? vv.height : window.innerHeight;

      // Track baseline height when no text field is focused (handles orientation changes)
      if (!focusedText && visibleHeight > baselineHeight - 40) {
        baselineHeight = Math.max(baselineHeight, window.innerHeight, visibleHeight);
      }

      document.documentElement.style.setProperty('--vvh', `${Math.round(visibleHeight)}px`);

      const shrunkByKeyboard = baselineHeight - visibleHeight > 140;
      const isCompact = window.innerWidth <= 900;
      setKeyboardOpen(shrunkByKeyboard || (isCompact && focusedText));
    };

    const onFocusIn = (e) => {
      if (isTextInputElement(e.target)) {
        focusedText = true;
        // Let the OS keyboard animate in before recalculating
        setTimeout(update, 60);
        setTimeout(update, 260);
        // Ensure focused input scrolls neatly into view above the keyboard
        if (window.innerWidth <= 900 && typeof e.target.scrollIntoView === 'function') {
          setTimeout(() => {
            try {
              e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } catch {
              // ignore
            }
          }, 280);
        }
      }
    };

    const onFocusOut = () => {
      focusedText = false;
      setTimeout(update, 120);
      setTimeout(update, 320);
    };

    const onOrientationChange = () => {
      baselineHeight = window.innerHeight;
      setTimeout(update, 200);
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', onOrientationChange);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    window.visualViewport?.addEventListener('resize', update);
    window.visualViewport?.addEventListener('scroll', update);

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', onOrientationChange);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      window.visualViewport?.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('scroll', update);
    };
  }, []);

  return { keyboardOpen };
}
