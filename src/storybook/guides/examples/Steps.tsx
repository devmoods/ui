import { Stack, Text } from '../../../index';

const steps = [
  { title: 'Order', text: 'Pick what you need.' },
  { title: 'Pay', text: 'By card or invoice.' },
  { title: 'Receive', text: 'At your door in two days.' },
];

export function Steps() {
  return (
    <Stack horizontal={[false, true, true]} spacing={['s', 'm', 'xl']}>
      {steps.map((step) => (
        <Stack key={step.title} spacing="xs">
          <Text as="strong" variant="headline">
            {step.title}
          </Text>
          <Text muted>{step.text}</Text>
        </Stack>
      ))}
    </Stack>
  );
}
