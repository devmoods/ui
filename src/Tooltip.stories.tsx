import { Link } from 'react-router-dom';

import { Tooltip } from './Tooltip';

export function Basic() {
  return (
    <div>
      <Tooltip trigger={<Link to="/">Link</Link>}>This is a tooltip</Tooltip>
    </div>
  );
}
