import { useId, useState } from 'react';
import {
  HiCheckCircle,
  HiOutlineDocument,
  HiOutlinePhoto,
} from 'react-icons/hi2';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';
import { ProgressBar } from './ProgressBar';
import { Slider } from './Slider';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { useInterval } from './useInterval';

export function Playground() {
  const [percent, setPercent] = useState(40);

  const code = `<div
  role="progressbar"
  aria-label="Uploading"
  aria-valuenow={${percent}}
>
  ${jsx('ProgressBar', [`value={${percent / 100}}`])}
</div>`;

  return (
    <>
      <Intro>
        A ProgressBar shows how far something has come, like an upload or a
        profile that is half done. <code>value</code> goes from 0 to 1. The bar
        has no ARIA of its own, so wrap it in an element with{' '}
        <code>role=&quot;progressbar&quot;</code>, a label and the value.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <Control label={`Value: ${percent}%`}>
            <Slider
              aria-label="Value"
              min={0}
              max={100}
              value={percent}
              onChange={(e) => setPercent(Number(e.currentTarget.value))}
            />
          </Control>
        }
      >
        <div role="progressbar" aria-label="Uploading" aria-valuenow={percent}>
          <ProgressBar value={percent / 100} />
        </div>
      </PlaygroundLayout>
    </>
  );
}

const FILES = [
  { name: 'Invoice 2024-118.pdf', size: 0.4, speed: 9, photo: false },
  { name: 'Cabin, front.jpg', size: 3.2, speed: 4, photo: true },
  { name: 'Cabin, kitchen.jpg', size: 2.8, speed: 2, photo: true },
];

/**
 * Files that upload one by one. Each row has its own bar, and a finished
 * file gets a check mark instead.
 */
export function FileUploads() {
  const [progress, setProgress] = useState([100, 45, 10]);
  const running = progress.some((value) => value < 100);

  useInterval(() => {
    if (running) {
      setProgress((current) =>
        current.map((value, index) =>
          Math.min(100, value + FILES[index].speed),
        ),
      );
    }
  }, 400);

  return (
    <Panel style={{ maxWidth: 520 }}>
      <Stack
        horizontal
        justifyContent="space-between"
        alignItems="center"
        marginBottom="s"
      >
        <h2 className="dmk-text-headline">Uploads</h2>
        <Button
          variant="outlined"
          disabled={running}
          onClick={() => setProgress([0, 0, 0])}
        >
          Upload again
        </Button>
      </Stack>
      <ListGroup flush>
        {FILES.map((file, index) => {
          const Icon = file.photo ? HiOutlinePhoto : HiOutlineDocument;
          const value = progress[index];
          const done = value >= 100;
          return (
            <ListGroupItem
              key={file.name}
              start={<Icon aria-hidden size={24} />}
              title={file.name}
              description={
                done ? (
                  `${file.size} MB`
                ) : (
                  <Stack spacing="xs" paddingTop="xs">
                    <span>
                      {((file.size * value) / 100).toFixed(1)} of {file.size} MB
                    </span>
                    <div
                      role="progressbar"
                      aria-label={`Uploading ${file.name}`}
                      aria-valuenow={value}
                    >
                      <ProgressBar value={value / 100} />
                    </div>
                  </Stack>
                )
              }
              end={
                done ? (
                  <HiCheckCircle
                    size={24}
                    aria-label="Uploaded"
                    role="img"
                    style={{ color: 'var(--colors-success)' }}
                  />
                ) : (
                  <span className="dmk-text-footnote dmk-text-muted">
                    {value}%
                  </span>
                )
              }
            />
          );
        })}
      </ListGroup>
    </Panel>
  );
}

const PROFILE_STEPS = [
  { label: 'Add a profile photo', done: true },
  { label: 'Write a short bio', done: true },
  { label: 'Add your home club', done: true },
  { label: 'Connect your watch', done: false },
  { label: 'Set a weekly goal', done: false },
];

/**
 * A profile completeness meter, with the steps that are left. A label
 * above the bar says the number in words too.
 */
export function ProfileCompleteness() {
  const labelId = useId();
  const done = PROFILE_STEPS.filter((step) => step.done).length;
  const percent = Math.round((done / PROFILE_STEPS.length) * 100);

  return (
    <Card
      style={{ maxWidth: 400 }}
      title="Finish your profile"
      description={
        <Stack spacing="s" paddingTop="s">
          <Stack horizontal justifyContent="space-between">
            <span id={labelId}>Profile</span>
            <strong>{percent}% done</strong>
          </Stack>
          <div
            role="progressbar"
            aria-labelledby={labelId}
            aria-valuenow={percent}
          >
            <ProgressBar value={percent / 100} />
          </div>
        </Stack>
      }
      actions={
        <Stack as="ul" spacing="xs">
          {PROFILE_STEPS.filter((step) => !step.done).map((step) => (
            <li key={step.label}>
              <Button as="a" href="#profile" variant="text">
                {step.label}
              </Button>
            </li>
          ))}
        </Stack>
      }
    />
  );
}

const ONBOARDING = [
  { title: 'Name your shop', text: 'Customers see this name on receipts.' },
  { title: 'Add a product', text: 'Start with one. You can add more later.' },
  { title: 'Set up payment', text: 'Vipps and card are ready to use.' },
  { title: 'Open the shop', text: 'Share the link with your first customers.' },
];

/** Steps in an onboarding. The bar moves when you go back and forth. */
export function OnboardingSteps() {
  const [step, setStep] = useState(1);
  const current = ONBOARDING[step];
  const last = step === ONBOARDING.length - 1;

  return (
    <Panel style={{ maxWidth: 480 }} padding="l">
      <Stack spacing="m">
        <Stack spacing="xs">
          <Stack horizontal justifyContent="space-between" alignItems="center">
            <span className="dmk-text-footnote dmk-text-muted">
              Step {step + 1} of {ONBOARDING.length}
            </span>
            {last && (
              <Badge intent="success" pill>
                Last step
              </Badge>
            )}
          </Stack>
          <div
            role="progressbar"
            aria-label="Setup"
            aria-valuenow={step + 1}
            aria-valuemin={0}
            aria-valuemax={ONBOARDING.length}
            aria-valuetext={`Step ${step + 1} of ${ONBOARDING.length}`}
          >
            <ProgressBar value={(step + 1) / ONBOARDING.length} />
          </div>
        </Stack>
        <Stack spacing="xs">
          <h2 className="dmk-text-title3">{current.title}</h2>
          <p className="dmk-text-muted">{current.text}</p>
        </Stack>
        <Stack horizontal justifyContent="space-between">
          <Button
            variant="outlined"
            disabled={step === 0}
            onClick={() => setStep(step - 1)}
          >
            Back
          </Button>
          <Button onClick={() => setStep(last ? 0 : step + 1)}>
            {last ? 'Start over' : 'Next'}
          </Button>
        </Stack>
      </Stack>
    </Panel>
  );
}
