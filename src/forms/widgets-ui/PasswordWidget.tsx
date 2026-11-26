import { IoIosEye, IoIosEyeOff } from 'react-icons/io';

import {
  TextInputWidget,
  type TextInputWidgetProps,
} from './TextInputWidget.js';

import { Button } from '../../Button';
import { useBoolean } from '../../useBoolean';
import { useFormConfig } from '../index.js';

export interface PasswordWidgetProps extends TextInputWidgetProps {}

export function PasswordWidget(props: PasswordWidgetProps) {
  const { texts } = useFormConfig();
  const reveal = useBoolean(false);
  return (
    <TextInputWidget
      {...props}
      type={reveal.value ? 'text' : 'password'}
      endAdornment={
        <Button
          tabIndex={-1}
          aria-label={texts['password.show']}
          aria-pressed={reveal.value}
          variant="text"
          style={{ fontSize: 32, lineHeight: 1, padding: 0 }}
          onClick={reveal.toggle}
        >
          {reveal.value ? <IoIosEye /> : <IoIosEyeOff />}
        </Button>
      }
    />
  );
}
