import { useState } from 'react';

import appLanguageSource from './examples/AppLanguage.tsx?raw';
import { Delivery } from './examples/Delivery';
import deliverySource from './examples/Delivery.tsx?raw';
import { Example, Points, Prose, Section } from './Guide';

import { LocaleProvider } from '../../LocaleProvider';
import { SegmentedControl } from '../../SegmentedControl';
import { CopyableCode, toAppSource } from '../CopyableCode';

type Locale = 'en-US' | 'nb-NO' | 'de-DE';

function LocaleDemo() {
  const [locale, setLocale] = useState<Locale>('nb-NO');

  return (
    <>
      <SegmentedControl
        aria-label="Locale"
        value={locale}
        onChange={setLocale}
        options={[
          { value: 'nb-NO', label: 'nb-NO' },
          { value: 'en-US', label: 'en-US' },
          { value: 'de-DE', label: 'de-DE' },
        ]}
      />
      <Example file="Delivery.tsx" source={deliverySource}>
        <LocaleProvider locale={locale}>
          {/* The language of the words. German has no texts, so English. */}
          <div lang={locale === 'nb-NO' ? 'nb' : 'en'}>
            <Delivery />
          </div>
        </LocaleProvider>
      </Example>
    </>
  );
}

export function Content() {
  return (
    <>
      <Section title="Set the locale">
        <Prose>
          <code>LocaleProvider</code> at the root sets the language and region.
          Dates, times, numbers and money follow it. So do the words in the
          components, in English and Norwegian. Other languages get English
          words.
        </Prose>
        <LocaleDemo />
      </Section>

      <Section title="Change the words">
        <Prose>
          Use <code>texts</code> for your own words, or for a language the
          library does not have. Start from <code>enTexts</code>,{' '}
          <code>nbTexts</code> or <code>nnTexts</code>.
        </Prose>
        <CopyableCode
          title="AppLanguage.tsx"
          code={toAppSource(appLanguageSource)}
        />
      </Section>

      <Section title="What to remember">
        <Points>
          <li>
            Set <code>lang</code> on <code>&lt;html&gt;</code> to the language
            of the words. Screen readers pick their voice from it.
          </li>
          <li>
            <code>Money</code> uses NOK until you set <code>currency</code>. The
            locale does not choose the currency.
          </li>
          <li>
            For your own text, <code>useFormat()</code> gives dates and numbers
            in the same locale.
          </li>
          <li>Right-to-left languages, like Arabic, are not supported.</li>
        </Points>
      </Section>
    </>
  );
}
