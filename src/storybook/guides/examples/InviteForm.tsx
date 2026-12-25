import { useState } from 'react';

import {
  Alert,
  Button,
  Input,
  Select,
  Stack,
  useMutation,
  useToast,
} from '../../../index';

export interface Invite {
  email: string;
  role: string;
}

export function InviteForm({
  members,
  sendInvite,
}: {
  members: string[];
  sendInvite: (invite: Invite) => Promise<void>;
}) {
  const toast = useToast();
  const invite = useMutation(sendInvite);
  const [emailError, setEmailError] = useState('');

  return (
    <Stack
      as="form"
      spacing="m"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const email = String(data.get('email'));

        if (members.includes(email)) {
          invite.reset();
          setEmailError(`${email} is already a member`);
          return;
        }

        try {
          await invite.mutate({ email, role: String(data.get('role')) });
        } catch {
          return; // `invite.error` is set, and the form keeps its values.
        }

        form.reset();
        toast({ title: `Invited ${email}`, intent: 'success' });
      }}
    >
      {invite.error && (
        <Alert intent="error" title="Could not send the invite">
          Try again in a moment.
        </Alert>
      )}
      <Input
        label="Email"
        name="email"
        type="email"
        required
        hint="We send a link to this address"
        error={emailError}
        onChange={() => setEmailError('')}
      />
      <Select label="Role" name="role" defaultValue="reader">
        <option value="reader">Can read</option>
        <option value="editor">Can edit</option>
      </Select>
      <Stack horizontal justifyContent="flex-end">
        <Button type="submit" isPending={invite.isPending}>
          Send invite
        </Button>
      </Stack>
    </Stack>
  );
}
