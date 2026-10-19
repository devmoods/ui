import styles from './Slider.stories.module.scss';

import { useId, useState } from 'react';
import { HiOutlineSpeakerWave, HiOutlineSpeakerXMark } from 'react-icons/hi2';

import { Card } from './Card';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import { Slider } from './Slider';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

export function Playground() {
  const id = useId();
  const [step, setStep] = useState<'1' | '5' | '10'>('5');
  const [disabled, setDisabled] = useState(false);
  const [distance, setDistance] = useState(25);

  const code = `<label htmlFor={id}>Distance</label>
<output htmlFor={id}>{distance} km</output>
${jsx('Slider', [
  'id={id}',
  'min={0}',
  'max={50}',
  step !== '1' && `step={${step}}`,
  'value={distance}',
  'onChange={(e) => setDistance(Number(e.currentTarget.value))}',
  disabled && 'disabled',
])}`;

  return (
    <>
      <Intro>
        A Slider picks a number in a range when the exact value matters less
        than the feel, like a distance or a volume. Slider is only the track, so
        give it a <code>label</code> and show the value next to it.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Step">
              <Toggles
                name="step"
                value={step}
                onChange={setStep}
                options={[
                  ['1', '1 km'],
                  ['5', '5 km'],
                  ['10', '10 km'],
                ]}
              />
            </Control>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
          </>
        }
      >
        <div style={{ maxWidth: 360 }}>
          <div className={styles.header}>
            <label htmlFor={id} className={styles.label}>
              Distance
            </label>
            <output htmlFor={id} className={styles.value}>
              {distance} km
            </output>
          </div>
          <Slider
            id={id}
            min={0}
            max={50}
            step={Number(step)}
            value={distance}
            onChange={(e) => setDistance(Number(e.currentTarget.value))}
            disabled={disabled}
          />
        </div>
      </PlaygroundLayout>
    </>
  );
}

const BIKES = [
  { id: 1, name: 'City bike, 3 gears', price: 1800, place: 'Oslo' },
  { id: 2, name: 'Kids bike, 20 inch', price: 600, place: 'Drammen' },
  { id: 3, name: 'Racer, carbon', price: 14500, place: 'Bergen' },
  { id: 4, name: 'Electric bike', price: 9900, place: 'Trondheim' },
  { id: 5, name: 'Mountain bike', price: 4200, place: 'Tromsø' },
];

/**
 * A price filter in a shop. Two sliders set the lowest and highest price,
 * and the list follows. `step` keeps the prices round.
 */
export function PriceFilter() {
  const minId = useId();
  const maxId = useId();
  const [min, setMin] = useState(1000);
  const [max, setMax] = useState(10000);
  const bikes = BIKES.filter((bike) => bike.price >= min && bike.price <= max);

  return (
    <Stack spacing="m" className={styles.narrow}>
      <Card title="Price">
        <Stack spacing="m" marginTop="s">
          <div>
            <div className={styles.header}>
              <label htmlFor={minId}>From</label>
              <output htmlFor={minId} className={styles.value}>
                <Money value={min} fractionDigits={0} />
              </output>
            </div>
            <Slider
              id={minId}
              min={0}
              max={15000}
              step={500}
              value={min}
              onChange={(e) =>
                setMin(Math.min(Number(e.currentTarget.value), max))
              }
            />
          </div>
          <div>
            <div className={styles.header}>
              <label htmlFor={maxId}>To</label>
              <output htmlFor={maxId} className={styles.value}>
                <Money value={max} fractionDigits={0} />
              </output>
            </div>
            <Slider
              id={maxId}
              min={0}
              max={15000}
              step={500}
              value={max}
              onChange={(e) =>
                setMax(Math.max(Number(e.currentTarget.value), min))
              }
            />
          </div>
        </Stack>
      </Card>
      <span className={styles.muted} aria-live="polite">
        {bikes.length} of {BIKES.length} bikes
      </span>
      <ListGroup>
        {bikes.map((bike) => (
          <ListGroupItem
            key={bike.id}
            title={bike.name}
            description={bike.place}
            end={<Money value={bike.price} fractionDigits={0} />}
          />
        ))}
      </ListGroup>
    </Stack>
  );
}

/**
 * A weekly goal in a running app. `aria-valuetext` makes screen readers say
 * "30 km a week" and not only "30".
 */
export function RunningGoal() {
  const id = useId();
  const [goal, setGoal] = useState(30);
  const runs = Math.max(1, Math.round(goal / 8));

  return (
    <Card
      className={styles.narrow}
      title="Weekly goal"
      description={`About ${runs} ${runs === 1 ? 'run' : 'runs'} of 8 km.`}
    >
      <div className={`${styles.header} ${styles.spaced}`}>
        <label htmlFor={id}>Distance per week</label>
        <output htmlFor={id} className={styles.value}>
          {goal} km
        </output>
      </div>
      <Slider
        id={id}
        min={5}
        max={100}
        step={5}
        value={goal}
        aria-valuetext={`${goal} km a week`}
        onChange={(e) => setGoal(Number(e.currentTarget.value))}
      />
      <div className={styles.scale} aria-hidden>
        <span>5 km</span>
        <span>100 km</span>
      </div>
    </Card>
  );
}

/**
 * Sound settings with an icon at each end. The icons are only decoration,
 * so they are hidden from screen readers. A slider can be uncontrolled with
 * `defaultValue`.
 */
export function SoundSettings() {
  const voiceId = useId();
  const musicId = useId();

  return (
    <Card className={styles.narrow} title="Sound during a run">
      <ListGroup flush>
        <ListGroupItem title={<label htmlFor={voiceId}>Voice coach</label>}>
          <div className={styles.withIcons}>
            <HiOutlineSpeakerXMark size={22} aria-hidden />
            <Slider id={voiceId} defaultValue={80} />
            <HiOutlineSpeakerWave size={22} aria-hidden />
          </div>
        </ListGroupItem>
        <ListGroupItem title={<label htmlFor={musicId}>Music</label>}>
          <div className={styles.withIcons}>
            <HiOutlineSpeakerXMark size={22} aria-hidden />
            <Slider id={musicId} defaultValue={40} />
            <HiOutlineSpeakerWave size={22} aria-hidden />
          </div>
        </ListGroupItem>
      </ListGroup>
    </Card>
  );
}
