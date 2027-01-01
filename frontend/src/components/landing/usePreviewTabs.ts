import { useId, useState, type KeyboardEvent } from 'react';

export function usePreviewTabs<T extends string>(names: readonly [T, ...T[]]) {
  const prefix = useId();
  const [active, setActive] = useState<T>(names[0]);

  const tabProps = (name: T) => ({
    id: `${prefix}-tab-${name}`,
    role: 'tab',
    'aria-selected': active === name,
    'aria-controls': `${prefix}-panel-${name}`,
    tabIndex: active === name ? 0 : -1,
    onClick: () => setActive(name),
    onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      const index = names.indexOf(name);
      let next: number;
      switch (event.key) {
        case 'ArrowLeft': next = (index + names.length - 1) % names.length; break;
        case 'ArrowRight': next = (index + 1) % names.length; break;
        case 'Home': next = 0; break;
        case 'End': next = names.length - 1; break;
        default: return;
      }
      event.preventDefault();
      setActive(names[next]);
      document.getElementById(`${prefix}-tab-${names[next]}`)?.focus();
    },
  });

  const panelProps = (name: T) => ({
    id: `${prefix}-panel-${name}`,
    role: 'tabpanel',
    'aria-labelledby': `${prefix}-tab-${name}`,
    tabIndex: 0,
    hidden: active !== name,
  });

  return { active, tabProps, panelProps };
}
