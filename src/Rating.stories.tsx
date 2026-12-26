import styles from './Rating.stories.module.scss';

import { type SubmitEventHandler, useState } from 'react';

import { Button } from './Button';
import { Card } from './Card';
import { FieldSet, Legend } from './Form';
import { Input } from './Input';
import { Stack } from './Layout';
import { Rating, useRatingState } from './Rating';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

const LABELS = ['Bad', 'Poor', 'OK', 'Good', 'Great'];

export function Playground() {
  const state = useRatingState(4);
  const [max, setMax] = useState<'3' | '5' | '10'>('5');
  const [labels, setLabels] = useState(true);
  const [showLabel, setShowLabel] = useState(true);
  const [disabled, setDisabled] = useState(false);
  // The labels fit five stars, so they are only used then.
  const withLabels = labels && max === '5';

  const code = `<FieldSet>
  <Legend>How was your stay?</Legend>
${jsx('Rating', [
  'name="stay"',
  max !== '5' && `max={${max}}`,
  withLabels && `labels={${JSON.stringify(LABELS)}}`,
  withLabels && showLabel && 'showLabel',
  '{...useRatingState()}',
  disabled && 'disabled',
])
  .split('\n')
  .map((line) => `  ${line}`)
  .join('\n')}
</FieldSet>`;

  return (
    <>
      <Intro>
        Rating lets the user give a number of stars. Each star is a radio
        button, so arrow keys move between them. Put it in a{' '}
        <code>FieldSet</code> with a <code>Legend</code>, so screen readers say
        what is rated. Use a finite number of stars for <code>max</code>. With
        no stars, Tab skips the rating and the form gets zero.{' '}
        <code>labels</code> gives each star a word, and <code>showLabel</code>{' '}
        shows the word for the picked star. Canceling a radio click skips{' '}
        <code>onChange</code>. The form follows the value the app chooses.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Stars">
              <Toggles
                name="max"
                value={max}
                onChange={setMax}
                options={[
                  ['3', '3'],
                  ['5', '5'],
                  ['10', '10'],
                ]}
              />
            </Control>
            <Switch
              checked={labels}
              disabled={max !== '5'}
              onChange={(e) => setLabels(e.currentTarget.checked)}
            >
              Labels
            </Switch>
            <Switch
              checked={showLabel}
              disabled={!withLabels}
              onChange={(e) => setShowLabel(e.currentTarget.checked)}
            >
              Show label
            </Switch>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
          </>
        }
      >
        <FieldSet>
          <Legend>How was your stay?</Legend>
          <Rating
            name="stay"
            max={Number(max)}
            labels={withLabels ? LABELS : undefined}
            showLabel={withLabels && showLabel}
            disabled={disabled}
            onChange={state.onChange}
            // Fewer stars than the picked value picks the last star.
            value={Math.min(state.value ?? 0, Number(max))}
          />
        </FieldSet>
      </PlaygroundLayout>
    </>
  );
}

/**
 * Editing a review the user wrote before. Without `value`, Rating keeps its
 * own state and starts at `defaultValue`. The picked star is sent with the
 * form under its `name`, so read it from `FormData` when the form is sent.
 */
export function EditReview() {
  const [saved, setSaved] = useState<string | null>(null);

  const onSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setSaved(`Saved with ${data.get('stars')} stars.`);
  };

  return (
    <Card
      as="form"
      onSubmit={onSubmit}
      className={styles.review}
      title="Your review"
      description="Merino wool hat, dark green. Bought 2 November."
    >
      <Stack spacing="m" marginTop="m">
        <FieldSet>
          <Legend>Stars</Legend>
          <Rating name="stars" defaultValue={4} labels={LABELS} showLabel />
        </FieldSet>
        <Input
          as="textarea"
          name="text"
          label="Review"
          rows={4}
          defaultValue="Warm and soft, and it does not itch. A bit small, so order one size up."
        />
        <Stack horizontal spacing="m" alignItems="center">
          <Button type="submit">Save review</Button>
          <span className={styles.muted} role="status">
            {saved}
          </span>
        </Stack>
      </Stack>
    </Card>
  );
}
