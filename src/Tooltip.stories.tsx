import { Link } from 'react-router';

import { Button } from './Button';
import { Stack } from './Layout';
import { Tooltip } from './Tooltip';

export function Basic() {
  return (
    <Stack>
      <div>
        <Tooltip title="This is a tooltip">
          <Link to="/">Link</Link>
        </Tooltip>
      </div>
      <Stack horizontal>
        <Tooltip title="Tooltip A">
          <Button>A</Button>
        </Tooltip>
        <Tooltip title="Tooltip B">
          <Button>B</Button>
        </Tooltip>
        <Tooltip title="Tooltip C">
          <Button>C</Button>
        </Tooltip>
      </Stack>
    </Stack>
  );
}

/**
 * On touch screens, tap the text to see the tooltip. On buttons and links,
 * use a long press instead, so a tap still presses them.
 */
export function OnText() {
  return (
    <p>
      Built with{' '}
      <Tooltip title="Accessible Rich Internet Applications">
        <abbr>ARIA</abbr>
      </Tooltip>{' '}
      in mind.
    </p>
  );
}
