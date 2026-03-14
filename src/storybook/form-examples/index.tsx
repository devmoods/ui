import './app.scss';
import * as changeCase from 'change-case';
import { useMemo } from 'react';
import { IoIosArrowBack } from 'react-icons/io';
import { NavLink, Route, Routes, useParams } from 'react-router';

import {
  ExampleFormRenderer,
  type ExampleSchemaSpec,
} from './ExampleFormRenderer';
import { Stripe2FactorAuthForm } from './other-examples/Stripe2FactorAuthForm';
import * as schemaModules from './schemas';

import {
  Form,
  FormConfigProvider,
  type ObjectSchema,
  SubmissionError,
  type SubmitHandler,
  useFormStorage,
} from '../../forms';
import { widgets } from '../../forms/widgets-ui';
import {
  Badge,
  Button,
  ErrorBoundary,
  ResponsiveSidebarAppSidebarSection,
  ResponsiveSidebarAppSidebarMenuItem,
  Switch,
  requiredProp,
  useStorageState,
} from '../../index.js';

// @ts-expect-error - TODO: fix this
const schemas: {
  [key: string]: ExampleSchemaSpec;
} = { ...schemaModules };

function ExampleForm() {
  const { schema = requiredProp() } = useParams();
  const chosen = schemas[schema as keyof typeof schemas];
  const [wizard, setWizard] = useStorageState(
    'wizard',
    chosen.wizardByDefault ?? false,
  );

  const storage = useFormStorage<ObjectSchema>(schema);

  const handleSubmit: SubmitHandler<ObjectSchema> = async ({
    values,
    errors,
    isValid,
  }) => {
    if (!isValid) {
      throw new SubmissionError({ message: 'Please correct the fields below' });
    }

    // eslint-disable-next-line no-console
    console.log({ values, errors, isValid });
  };

  const finalWidgets = useMemo(
    () => ({ ...widgets, ...chosen.widgets }),
    [chosen.widgets],
  );

  return (
    <ErrorBoundary>
      <FormConfigProvider widgets={finalWidgets} texts={chosen.texts}>
        <div className="toolbar">
          <h1 className="dmk-text-title1 dmk-text-600">
            {changeCase.sentenceCase(schema)}{' '}
            <Badge intent="success" style={{ lineHeight: 1.5 }}>
              Example
            </Badge>
          </h1>

          <div style={{ flexShrink: 0 }}>
            <Switch
              checked={wizard}
              onChange={(e) => setWizard(e.currentTarget.checked)}
            >
              Multi-page
            </Switch>
          </div>
        </div>

        <Form
          key={schema}
          {...storage}
          name={schema}
          schema={chosen.schema}
          onSubmit={handleSubmit}
          element={<ExampleFormRenderer wizard={wizard} chosen={chosen} />}
        />

        <Button
          className="dmk-margin-top-l"
          variant="text"
          onClick={() => {
            window.sessionStorage.clear();
            window.location.reload();
          }}
        >
          Clear sessionStorage
        </Button>
      </FormConfigProvider>
    </ErrorBoundary>
  );
}

export function FormsSidebar() {
  return (
    <ResponsiveSidebarAppSidebarSection title="Forms">
      <ul className="dmk-margin-top-s">
        {Object.keys(schemas)
          .sort((a, b) => a.localeCompare(b))
          .map((schema) => (
            <li key={schema}>
              <ResponsiveSidebarAppSidebarMenuItem
                as={NavLink}
                to={`/forms/schemas/${schema}`}
              >
                {changeCase.sentenceCase(schema)}
              </ResponsiveSidebarAppSidebarMenuItem>
            </li>
          ))}
        <li>
          <ResponsiveSidebarAppSidebarMenuItem
            as={NavLink}
            to="/forms/apps/stripe-2-factor"
          >
            Stripe Two-Factor
          </ResponsiveSidebarAppSidebarMenuItem>
        </li>
      </ul>
    </ResponsiveSidebarAppSidebarSection>
  );
}

function Welcome() {
  return (
    <>
      <h2 className="dmk-text-title2 dmk-text-semibold">Welcome!</h2>
      <p className="dmk-margin-top-m">
        <span className="dmk-text-with-icon">
          <IoIosArrowBack className="dmk-animate-bounce-x" />
          Start browsing the examples in the left sidebar.
        </span>
      </p>
    </>
  );
}

export function FormsApp() {
  return (
    <Routes>
      <Route path="/schemas/:schema">
        <Route path=":step?" element={<ExampleForm />} />
      </Route>
      <Route
        path="/apps/stripe-2-factor"
        element={
          <FormConfigProvider widgets={widgets}>
            <Stripe2FactorAuthForm />
          </FormConfigProvider>
        }
      />
      <Route path="*" element={<Welcome />} />
    </Routes>
  );
}
