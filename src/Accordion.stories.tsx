import { Accordion, AccordionRow } from './Accordion';
import { Badge } from './Badge';
import { Stack } from './Layout';
import { ViewSource } from './storybook/ViewSource';

export function Basic() {
  return (
    <ViewSource>
      <Accordion initialIndex={0}>
        <AccordionRow
          title={
            <Stack horizontal>
              <span>What can I build with this?</span>
              <Badge>#1</Badge>
            </Stack>
          }
        >
          First
        </AccordionRow>
        <AccordionRow title="Can I have dark mode?">
          <article>
            <p>
              Of course. You can even design your own themes and get dark mode
              for free.
            </p>
            <p>
              Check out the available themes in the theme picker in the top
              right corner.
            </p>
          </article>
        </AccordionRow>
        <AccordionRow title="Do I need to use React?">
          Yes, you do.
        </AccordionRow>
      </Accordion>
    </ViewSource>
  );
}
