import { getToastRegions, showOnTop, topModalDialog } from './toastRegion';

// jsdom knows no :modal and no popovers. A <dialog> with data-modal is
// modal here.
function mockModal() {
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
    this: Element,
    selector: string,
  ) {
    if (selector === 'dialog:modal') {
      return (
        this instanceof HTMLDialogElement &&
        this.open &&
        this.hasAttribute('data-modal')
      );
    }
    return matches.call(this, selector);
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

test('getToastRegions finds the regions in the page', () => {
  document.body.innerHTML = '<div data-dmk-toasts></div><div></div>';

  expect(getToastRegions(null)).toEqual([]);
  expect(getToastRegions(document.body)).toHaveLength(1);
});

test('topModalDialog is the modal dialog with focus, or the last one', () => {
  mockModal();
  document.body.innerHTML = `
    <dialog open data-modal id="first"><button>In first</button></dialog>
    <dialog open data-modal id="second"></dialog>
    <dialog open id="plain"></dialog>
  `;

  expect(topModalDialog(document)?.id).toBe('second');

  document.querySelector('button')!.focus();

  expect(topModalDialog(document)?.id).toBe('first');
});

test('topModalDialog finds a modal dialog in a shadow root from focus', () => {
  mockModal();
  const host = document.createElement('div');
  document.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<dialog open data-modal><button>In</button></dialog>';
  shadow.querySelector('button')!.focus();

  expect(topModalDialog(document)).toBe(shadow.querySelector('dialog'));
});

test('topModalDialog is null in a browser that does not know :modal', () => {
  vi.spyOn(Element.prototype, 'matches').mockImplementation(() => {
    throw new SyntaxError('Unknown pseudo-class');
  });
  document.body.innerHTML = '<dialog open></dialog>';

  expect(topModalDialog(document)).toBeNull();
});

describe('showOnTop', () => {
  afterEach(() => {
    delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
    delete (HTMLElement.prototype as Partial<HTMLElement>).hidePopover;
  });

  test('does nothing without popovers', () => {
    const element = document.createElement('div');

    expect(() => showOnTop(element)).not.toThrow();
  });

  test('shows an open popover again', () => {
    const element = document.createElement('div');
    document.body.append(element);
    const calls: string[] = [];
    HTMLElement.prototype.showPopover = () => calls.push('show');
    HTMLElement.prototype.hidePopover = () => calls.push('hide');
    showOnTop(element);

    expect(calls).toEqual(['show']);

    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      return selector === ':popover-open' || matches.call(this, selector);
    });
    showOnTop(element);

    expect(calls).toEqual(['show', 'hide', 'show']);
  });

  test('leaves it alone while focus is in it', () => {
    const element = document.createElement('div');
    element.innerHTML = '<button>Undo</button>';
    document.body.append(element);
    const button = element.querySelector('button')!;
    button.focus();
    const calls: string[] = [];
    HTMLElement.prototype.showPopover = () => calls.push('show');
    HTMLElement.prototype.hidePopover = () => calls.push('hide');
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      return selector === ':popover-open' || matches.call(this, selector);
    });

    showOnTop(element);

    // Not hidden, so focus does not move away and back.
    expect(calls).toEqual([]);
    expect(button).toHaveFocus();
  });

  test('leaves it alone while focus is in a web component in it', () => {
    const element = document.createElement('div');
    const host = document.createElement('div');
    element.append(host);
    document.body.append(element);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<button>Undo</button>';
    shadow.querySelector('button')!.focus();
    const showPopover = vi.fn();
    HTMLElement.prototype.showPopover = showPopover;

    showOnTop(element);

    expect(showPopover).not.toHaveBeenCalled();
  });

  test('shows it again while focus is outside it, and leaves focus there', () => {
    const element = document.createElement('div');
    element.innerHTML = '<button>Undo</button>';
    const outside = document.createElement('input');
    document.body.append(element, outside);
    outside.focus();
    const showPopover = vi.fn();
    HTMLElement.prototype.showPopover = showPopover;
    showOnTop(element);

    expect(showPopover).toHaveBeenCalledTimes(1);
    expect(outside).toHaveFocus();
  });

  test('ignores an element that is not in the page', () => {
    HTMLElement.prototype.showPopover = () => {
      throw new DOMException('Not in the page', 'InvalidStateError');
    };

    expect(() => showOnTop(document.createElement('div'))).not.toThrow();
  });
});
