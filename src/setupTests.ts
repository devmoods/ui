const cssEscape = globalThis.CSS?.escape;

if (cssEscape) {
  globalThis.CSS.escape = cssEscape.bind(globalThis.CSS);
}

await import('@testing-library/jest-dom/vitest');

// Mock the ResizeObserver
class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

// A plain assignment and not `vi.stubGlobal`, so `vi.unstubAllGlobals()` in a
// spec keeps it.
globalThis.ResizeObserver = ResizeObserverMock;

// Tests can run in the node environment, which has no window.
if (typeof window !== 'undefined') {
  const matchMedia = vi.fn((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(), // Deprecated
    removeListener: vi.fn(), // Deprecated
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => true),
  }));

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: matchMedia,
  });

  // `vi.restoreAllMocks()` does not undo a `vi.spyOn(window, 'matchMedia')`,
  // as it is a mock already. Without this, the next test gets the answers of
  // the one before it.
  beforeEach(() => {
    matchMedia.mockReset();
    window.matchMedia = matchMedia;
  });
}

beforeEach(() => {
  globalThis.ResizeObserver = ResizeObserverMock;
});

export {};
