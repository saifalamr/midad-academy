import { test as base } from '@playwright/test';

// Browser and database cleanup must run even when a multi-role journey times out.
// Use Playwright's teardown phase, keeping the normal deadline on the actual journey.
export const test = base.extend<{ cleanup: (task: () => Promise<void>) => void }>({
  cleanup: async ({ browser }, use) => {
    const tasks: (() => Promise<void>)[] = [];
    try {
      await use(task => tasks.push(task));
    } finally {
      for (const task of tasks.reverse()) await task();
      if (!browser.isConnected()) throw new Error('Browser disconnected during cleanup');
    }
  },
});
