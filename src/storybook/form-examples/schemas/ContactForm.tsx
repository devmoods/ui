import { type ObjectSchema } from '../../../forms';

export const schema: ObjectSchema = {
  type: 'object',
  allOf: [
    {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          title: 'What is your name?',
        },
        birthday: {
          type: 'string',
          format: 'date',
          title: 'When were you born?',
        },
        email: {
          type: 'string',
          format: 'email',
          title: "What's the best email address for you?",
          description:
            "I'll use this to get back to you. No spam or unexpected newsletters here.",
        },
        hiddenSauce: {
          type: 'string',
          title: 'Why do you want it?',
          enum: ['It is the best product', 'I hate doing boring work'],
          $bitiforms: {
            widget: 'SelectWidget',
          },
        },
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
        message: {
          type: 'string',
          title: 'What is your message?',
          $bitiforms: {
            widgetProps: {
              multiline: true,
              rows: 4,
            },
          },
        },
        consents: {
          type: 'object',
          title: 'Consents',
          properties: {
            acceptTerms: {
              type: 'boolean',
              default: false,
              title: 'I accept the terms',
            },
            receiveEmails: {
              type: 'boolean',
              default: false,
              title: 'I want to receive emails',
            },
          },
          $bitiforms: {
            widget: 'CheckboxGroupWidget',
          },
        },
        hobbiesAndInterests: {
          type: 'array',
          title: 'Hobbies and interests',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', title: 'Hobby name' },
              loveLevel: {
                type: 'number',
                title: 'How much?',
              },
            },
          },
        },
      },
    },
    {
      type: 'object',
      properties: {
        areasOfInterest: {
          type: 'string',
          title: 'Areas of interest',
        },
      },
    },
    {
      type: 'object',
      properties: {
        location: {
          type: 'string',
          title: 'Location',
        },
      },
    },
  ],
};

export const widgets = {};
