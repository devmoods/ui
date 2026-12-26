'use client';

import { Button, DropdownMenu, usePrompt } from '@devmoods/ui';
import { useState } from 'react';

export default function PromptPage() {
  const prompt = usePrompt();
  const [name, setName] = useState('Kitchen');

  async function rename() {
    const answer = await prompt({
      title: 'Rename the board',
      label: 'Name',
      defaultValue: name,
    });
    if (answer !== null) {
      setName(answer);
    }
  }

  return (
    <main>
      <h1>{name}</h1>
      <Button onClick={rename}>Rename</Button>
      <DropdownMenu
        label="Board"
        items={[{ label: 'Rename from the menu', action: rename }]}
      />
    </main>
  );
}
