import {
  defineSchema,
  type FieldProps,
  type NumberSchema,
  useFormValues,
} from '@devmoods/forms';
import { useEffect } from 'react';

export const schema = defineSchema({
  type: 'object',
  properties: {},
  allOf: [
    {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          title: "What's your message about?",
          enum: ['A', 'B', 'C', 'D'],
          $enumNames: [
            "I'd like to work with you",
            'I have some feedback',
            "I'm looking for some advice",
            "I'd just like to chat",
          ],
        },
        topicDependentValue: {
          type: 'string',
          $bitiforms: {
            widget: 'AsyncDependencyWidget',
          },
        },
      },
      if: {
        properties: {
          topic: { const: 'A' },
        },
      },
      then: {
        properties: {
          salary: { type: 'number', title: 'What do you want?' },
        },
      },
    },
  ],
});

function AsyncDependencyWidget({
  value,
  name,
  onChange,
}: FieldProps<NumberSchema>) {
  const { topic } = useFormValues<typeof schema>();

  useEffect(() => {
    onChange({
      target: {
        name,
        value: Math.random() * 100,
      },
    });
  }, [topic, onChange, name]);

  if (!topic) {
    return null;
  }

  return (
    <pre>
      Based on {topic}, we can give you {value?.toFixed(2)}
    </pre>
  );
}

export const widgets = { AsyncDependencyWidget };
