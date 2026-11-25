import { useState } from 'react';

import { Checkbox } from './Checkbox';
import { CheckboxGroup } from './CheckboxGroup';
import { TextErrorMessage } from './Form';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { useTokens } from './theme';

export const category = 'forms';

export const API = () => {
  const [value, setValue] = useState<string[]>([]);
  return (
    <div>
      <CheckboxGroup name="values" value={value} onChange={setValue}>
        <Checkbox value="a">Value A</Checkbox>
        <Checkbox value="b">Value B</Checkbox>
        <Checkbox value="c">Value C</Checkbox>
      </CheckboxGroup>
    </div>
  );
};

export function Basic() {
  const [value, setValue] = useState<string[]>([]);
  const tokens = useTokens();
  return (
    <div
      style={{
        boxShadow: tokens.shadows.elevation1.valueOf(),
        padding: tokens.spacing.m.valueOf(),
        borderRadius: tokens.borderRadius.s.valueOf(),
      }}
    >
      <CheckboxGroup name="values" value={value} onChange={setValue}>
        <Checkbox value="a">
          Value A <small>Most Popular</small>
        </Checkbox>

        <Stack horizontal alignItems="center">
          <Checkbox value="b">Value B</Checkbox>
          <Checkbox value="c">Value C</Checkbox>
        </Stack>
      </CheckboxGroup>

      {JSON.stringify(value, null, 2)}
    </div>
  );
}

/**
 * The user must pick at least one. `error` on the group marks all options, and
 * the message says what to do. "All channels" is `indeterminate` when only
 * some are picked.
 */
export function SelectAll() {
  const channels = ['Email', 'Text message', 'Push'];
  const [value, setValue] = useState(['Email']);
  const error = value.length === 0;

  return (
    <Stack spacing="s">
      <Checkbox
        checked={value.length > 0}
        indeterminate={value.length > 0 && value.length < channels.length}
        onChange={() =>
          setValue(value.length === channels.length ? [] : channels)
        }
      >
        All channels
      </Checkbox>
      <div style={{ paddingLeft: 'var(--spacing-l)' }}>
        <CheckboxGroup
          name="channels"
          aria-label="Channels"
          value={value}
          onChange={setValue}
          error={error}
        >
          {channels.map((channel) => (
            <Checkbox key={channel} value={channel}>
              {channel}
            </Checkbox>
          ))}
        </CheckboxGroup>
      </div>
      {error && <TextErrorMessage>Pick at least one channel</TextErrorMessage>}
    </Stack>
  );
}

const RECIPES = [
  { title: 'Lentil soup', tags: ['Vegan', 'Gluten free', 'Cheap'] },
  { title: 'Fish cakes', tags: ['Lactose free', 'Freezes well'] },
  { title: 'Tomato pasta', tags: ['Vegan', 'Lactose free', 'Under 20 min'] },
  { title: 'Omelette', tags: ['Gluten free', 'Cheap', 'Under 20 min'] },
  { title: 'Chili', tags: ['Gluten free', 'Cheap', 'Freezes well'] },
];

const TAGS = [...new Set(RECIPES.flatMap((recipe) => recipe.tags))];

/**
 * Chips that filter a list by many choices. Press a chip again to turn it
 * off. A chip that gives no hits is disabled, so the list is never empty.
 */
export function Chips() {
  const [value, setValue] = useState<string[]>([]);

  const matches = (tags: string[]) =>
    RECIPES.filter((recipe) => tags.every((tag) => recipe.tags.includes(tag)));

  return (
    <Stack style={{ maxWidth: 480 }}>
      <CheckboxGroup
        variant="chips"
        name="tags"
        aria-label="Tags"
        value={value}
        onChange={setValue}
      >
        {TAGS.map((tag) => (
          <Checkbox
            key={tag}
            value={tag}
            disabled={matches([...value, tag]).length === 0}
          >
            {tag}
          </Checkbox>
        ))}
      </CheckboxGroup>
      <ListGroup>
        {matches(value).map((recipe) => (
          <ListGroupItem
            key={recipe.title}
            title={recipe.title}
            description={recipe.tags.join(', ')}
          />
        ))}
      </ListGroup>
    </Stack>
  );
}
