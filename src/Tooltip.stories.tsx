import { Link } from 'react-router-dom';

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
