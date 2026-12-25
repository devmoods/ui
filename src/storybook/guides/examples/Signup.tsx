import { Button, Input, Stack, Text, useToast } from '../../../index';

export function Signup() {
  const toast = useToast();

  return (
    <Stack
      as="form"
      spacing="m"
      onSubmit={(event) => {
        event.preventDefault();
        toast({ title: 'Welcome!', intent: 'success' });
      }}
    >
      <Text as="h3" variant="title3">
        Join us
      </Text>
      <Input label="Email" name="email" type="email" required />
      <Stack horizontal justifyContent="flex-end" spacing="s">
        <Button type="reset" variant="text">
          Clear
        </Button>
        <Button type="submit">Sign up</Button>
      </Stack>
    </Stack>
  );
}
