import { defineSchema, type SchemaValueType } from '@devmoods/forms';

export const schema = defineSchema({
  properties: {},
  allOf: [
    {
      type: 'object',
      required: ['name'],
      properties: {
        name: {
          type: 'string',
          title: 'Great, can we have your name?',
        },
      },
    },
    {
      required: ['email'],
      properties: {
        email: {
          type: 'string',
          format: 'email',
          title: "And what's your email address?",
          description: "We'll only use it to send you a confirmation.",
        },
      },
    },
    {
      required: ['afterParty'],
      properties: {
        afterParty: {
          type: 'boolean',
          title: 'Are you planning on staying for the afterparty?',
          description: 'We have a surprise guest lined up...',
          $bitiforms: {
            widget: 'RadioGroupWidget',
          },
        },
      },
    },
    {
      required: ['allergies'],
      properties: {
        allergies: {
          type: 'string',
          title: 'And do you have any food allergies we should know about?',
          $bitiforms: {
            widgetProps: {
              multiline: true,
            },
          },
        },
      },
    },
    {
      properties: {
        questions: {
          type: 'string',
          title: 'Any questions about the event?',
          description: "Write them here and we'll get back to you via email.",
          $bitiforms: {
            widgetProps: {
              multiline: true,
            },
          },
        },
      },
    },
    {
      required: ['referral'],
      properties: {
        referral: {
          type: 'string',
          title:
            'And finally, would you mind telling us how you heard about the FormConf?',
          enum: [
            'SOCIAL_MEDIA',
            'SEARCH_ENGINES',
            'LOCAL_ADVERTISING',
            'FROM_A_FRIEND',
            'OTHER',
          ],
          $enumNames: [
            'Social media',
            'Search engines',
            'Local advertising',
            'From a friend',
            'Other',
          ],
        },
      },
      if: {
        properties: {
          referral: { type: 'string', const: 'OTHER' },
        },
      },
      then: {
        properties: {
          referralOther: {
            type: 'string',
            title: 'Elaborate',
            $bitiforms: {
              autoFocus: true,
            },
          },
        },
      },
    },
    {
      properties: {
        thankYou: {
          type: 'string',
          description:
            "That's everything. We'll send you an email confirmation with some details a few minutes after you submit this form.\n\nWe hope you're excited as we are :)",
          $bitiforms: {
            widget: 'HelpTextWidget',
          },
        },
      },
    },
  ],
});

export type Values = SchemaValueType<typeof schema>;

export const widgets = {};
