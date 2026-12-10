import {
  type ComponentPropsWithRef,
  type MouseEvent,
  useRef,
  type SubmitEventHandler,
} from 'react';

import { Button } from './Button';
import { Input } from './Input';
import { Stack } from './Layout';
import { Modal, useModal } from './Modal';
import { Tooltip } from './Tooltip';
import { useCopyableText } from './useCopyableText';
import { useText } from './useText';

export interface ShareButtonProps extends Omit<
  ComponentPropsWithRef<'button'>,
  'title'
> {
  title: string;
  url: string;
}

export function ShareButton({
  title,
  url,
  onClick,
  'aria-label': ariaLabel,
  ...props
}: ShareButtonProps) {
  const t = useText();
  const modal = useModal();
  const inputRef = useRef<HTMLInputElement>(null);
  const { isCopied, onCopy } = useCopyableText(url);
  const label = ariaLabel ?? t('shareButton.share');

  const handleShare = async (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) {
      return;
    }
    // Checked on click, as there is no navigator in a server render.
    if (typeof navigator === 'undefined' || !navigator.share) {
      modal.open();
      return;
    }

    try {
      await navigator.share({
        title,
        url,
      });
    } catch {
      return false;
    }
  };

  const handleCopy: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    // The modal is portaled, but React still bubbles the submit event to a
    // <form> around the ShareButton. Do not let it submit that form.
    e.stopPropagation();
    inputRef.current?.select();
    // onCopy never rejects: a failed copy gives false.
    void onCopy();
  };

  return (
    <>
      <Tooltip title={label}>
        <Button
          variant="text"
          {...props}
          onClick={handleShare}
          aria-label={label}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 512 512"
            // Sized from the button text. A bit larger than the text, as the
            // icon has empty space around it.
            width="1.25em"
            height="1.25em"
          >
            <path
              d="M336 192h40a40 40 0 0140 40v192a40 40 0 01-40 40H136a40 40 0 01-40-40V232a40 40 0 0140-40h40M336 128l-80-80-80 80M256 321V48"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="32"
            />
          </svg>
        </Button>
      </Tooltip>

      {modal.isOpen && (
        <Modal
          title={t('shareButton.title', { title })}
          initialFocusRef={inputRef}
          onDismiss={modal.dismiss}
        >
          <Stack as="form" onSubmit={handleCopy} className="dmk-margin-top-s">
            <Input
              ref={inputRef}
              label={t('shareButton.link')}
              value={url}
              onFocus={() => inputRef.current?.select()}
              readOnly
            />
            <Button variant="outlined" type="submit">
              {t(isCopied ? 'shareButton.copied' : 'shareButton.copy')}
            </Button>
          </Stack>
        </Modal>
      )}
    </>
  );
}
