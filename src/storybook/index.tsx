import '../global.scss';

import * as React from 'react';
import { render } from 'react-dom';

import { Accordion, AccordionRow } from '../Accordion';
import { Alert } from '../Alert';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { Checkbox } from '../Checkbox';
import * as CheckboxStories from '../Checkbox.stories';
import { CheckboxGroup, useCheckboxGroupState } from '../CheckboxGroup';
import * as CheckboxGroupStories from '../CheckboxGroup.stories';
import { CircularProgress } from '../CircularProgress';
import * as CircularProgressStories from '../CircularProgress.stories';
import { Counter } from '../Counter';
import { Input } from '../Input';
import { Spacer, Stack } from '../Layout';
import { Modal, useModalState } from '../Modal';
import { Radio, RadioGroup, useRadioGroupState } from '../RadioGroup';
import { Select } from '../Select';
import { ThemeProvider, createTheme, useBreakpoints, useTheme } from '../theme';
import styles from './storybook.module.scss';

const STORIES = {
  CheckboxStories,
  CheckboxGroupStories,
  CircularProgressStories
};

function Sidebar() {
  return (
    <div className={styles.sidebar}>
      {Object.keys(STORIES).map(story => (
        <div>
          <a href="/">{story.replace('Stories', '')}</a>
        </div>
      ))}
    </div>
  );
}

function Section({ component, children }: any) {
  return (
    <div>
      <h3
        style={{
          marginBottom: 24,
          padding: '12px 0',
          borderBottom: '2px dashed #eee'
        }}
      >
        <code>{`<${component}/>`}</code>
      </h3>
      {children}
    </div>
  );
}

function ThemePicker() {
  const { setTheme } = useTheme();
  return (
    <Stack horizontal>
      {['#0074d9', '#9c27b0', '#546e7a', '#c2185b', '#444444'].map(color => (
        <Button
          key={color}
          color={color}
          onClick={() =>
            setTheme(
              createTheme({
                colors: {
                  primary: color
                }
              })
            )
          }
        >
          {color}
        </Button>
      ))}
    </Stack>
  );
}

function BreakpointTester() {
  const breakpoints = useBreakpoints();
  return <pre>{JSON.stringify(breakpoints, null, 2)}</pre>;
}

export function App() {
  const [checked, setChecked] = React.useState(false);
  const radioGroupState = useRadioGroupState();
  const checkboxGroupState = useCheckboxGroupState(['two']);
  const [toggleModal, modalProps] = useModalState();
  const [selectedValue, setSelectedValue] = React.useState<string>('');

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <h1
          style={{
            background: '#282828',
            color: 'white',
            fontSize: 40,
            padding: 16,
            fontWeight: 600,
            letterSpacing: -2,
            transform: 'rotate(1deg)',
            userSelect: 'none'
          }}
        >
          @devmoods/ui
        </h1>
      </div>

      <div className={styles.contentContainer}>
        <Sidebar />
        <div className={styles.content}>
          <Stack spacing="xxl">
            <Section component="Badge">
              <Stack horizontal spacing="m">
                <Badge>Hello World</Badge>
                <Badge intent="danger">1st</Badge>
                <Badge intent="none">2nd</Badge>
                <Badge>Great choice</Badge>
              </Stack>
            </Section>
            <Section component="Input">
              <Input
                label="Username"
                hint="A short memorable name"
                placeholder="james"
              />
            </Section>

            <Section component="Checkbox">
              <Checkbox
                checked={checked}
                onChange={e => setChecked(e.target.checked)}
              >
                I understand
              </Checkbox>

              <Spacer />

              <CheckboxGroup name="numbers" {...checkboxGroupState}>
                <Checkbox value="one">One</Checkbox>
                <Checkbox value="two">Two</Checkbox>
                <Checkbox value="three">Three</Checkbox>
              </CheckboxGroup>
            </Section>

            <Section component="RadioGroup">
              <RadioGroup name="test" {...radioGroupState}>
                <Radio value="foo">Foo</Radio>
                <Radio value="bar">Bar</Radio>
              </RadioGroup>
            </Section>

            <Section component="Counter">
              <Counter id="" name="" value={0} onChange={() => {}} />
            </Section>

            <Section component="Select">
              <Select
                onChange={e => setSelectedValue(e.target.value)}
                value={selectedValue}
                options={[
                  ['', ''],
                  ['A', 'Label A'],
                  ['B', 'Label B']
                ]}
              />
            </Section>

            <Section component="CircularProgress">
              <Stack horizontal>
                <CircularProgress />
                <CircularProgress size={32} thickness={2} />
              </Stack>
            </Section>

            <Section component="Button">
              <Stack alignItems="flex-start">
                <Stack horizontal>
                  <Button>Submit</Button>
                  <Button variant="text">Go back</Button>
                </Stack>

                <Button color="#343434">Continue with Google</Button>
              </Stack>
            </Section>

            <Section component="Alert">
              <Alert title="Error" intent="error" onClose={() => {}}>
                Something happened.
              </Alert>
            </Section>

            <Section component="Accordion">
              <Accordion>
                <AccordionRow title="Question A">Yes, we can!</AccordionRow>
                <AccordionRow title="Question B">
                  Just press this button <Button>Submit</Button>
                </AccordionRow>
              </Accordion>
            </Section>

            <Section component="Modal">
              <Button onClick={toggleModal}>Toggle</Button>
              <Modal {...modalProps}>Hello World</Modal>
            </Section>
          </Stack>
        </div>
      </div>
    </div>
  );
}

function Root() {
  return (
    <React.StrictMode>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </React.StrictMode>
  );
}

render(<Root />, document.getElementById('root'));
