import { Link } from 'react-router-dom';

import { Tooltip } from './Tooltip';

export function Basic() {
  return (
    <div>
      <Tooltip title="This is a tooltip">
        <Link to="/">Link</Link>
      </Tooltip>
    </div>
  );
}
