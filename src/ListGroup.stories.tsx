import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';

export function Basic() {
  return (
    <ListGroup>
      <ListGroupItem>Hello</ListGroupItem>
      <ListGroupItem>World</ListGroupItem>
    </ListGroup>
  );
}

export function InsidePanel() {
  return (
    <Panel padding="none" elevation="1">
      <ListGroup flush>
        <ListGroupItem>Hello</ListGroupItem>
        <ListGroupItem>World</ListGroupItem>
      </ListGroup>
    </Panel>
  );
}
