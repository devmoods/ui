import { useState, useRef, useEffect, type FormEventHandler } from 'react';

import { Button } from './Button';
import { Input } from './Input';
import { Stack } from './Layout';
import { Modal, useModalState } from './Modal';
import { Tooltip } from './Tooltip';

export interface ShareButtonProps {
  title: string;
  url: string;
}

export function ShareButton({ title, url }: ShareButtonProps) {
  const [nativeShareAvailable] = useState(() => !!navigator.share);
  const [toggle, modalProps] = useModalState();
  const inputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timeout = setTimeout(() => {
      setCopied(false);
    }, 800);
    return () => {
      clearTimeout(timeout);
    };
  }, [copied]);

  const handleShare = async () => {
    if (!nativeShareAvailable) {
      toggle();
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

  const handleCopy: FormEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    inputRef.current?.select();
    document.execCommand('copy');
    setCopied(true);
  };

  return (
    <>
      <Tooltip title="Share">
        <Button variant="text" onClick={handleShare} aria-label="Share">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 512 512"
            width="1em"
            height="1em"
            style={{ fontSize: 24 }}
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

      {!nativeShareAvailable && (
        <Modal
          title={`Share ${title}`}
          {...modalProps}
          initialFocusRef={inputRef}
        >
          <Stack as="form" onSubmit={handleCopy} className="dmk-margin-top-s">
            <Input
              ref={inputRef}
              value={url}
              onFocus={() => inputRef.current?.select()}
              readOnly
            />
            <Button variant="outlined" type="submit">
              {copied ? 'Copied!' : 'Copy URL'}
            </Button>
          </Stack>
        </Modal>
      )}
    </>
  );
}
