import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { renderWithFormConfig } from './test-utils';

import {
  defineSchema,
  Field,
  Form,
  Wizard,
  type FormRendererProps,
  type ObjectSchema,
  type WizardProps,
} from '..';
import { WizardNavigation, useWizardProgress } from '../Wizard';

const defaultProps: WizardProps = {
  onSubmit: async () => {},
};

test('<Wizard /> should invoke onPrev and onNext callbacks', async () => {
  window.scrollTo = vi.fn();

  const globalOnPrev = vi.fn();
  const globalOnNext = vi.fn();

  const onNext = vi.fn();
  const onPrev = vi.fn();
  const onSubmit = vi.fn();

  render(
    <Wizard
      {...defaultProps}
      onSubmit={onSubmit}
      onPrev={globalOnPrev}
      onNext={globalOnNext}
    >
      <Wizard.Step onNext={onNext}>
        {() => <div>Wizard Step 1 Content</div>}
      </Wizard.Step>
      <Wizard.Step onPrev={onPrev}>
        {() => (
          <div>
            Wizard Step 2 Content
            <button type="submit">Submit</button>
          </div>
        )}
      </Wizard.Step>
    </Wizard>,
  );

  await userEvent.click(screen.getByText('Continue'));

  expect(globalOnNext).toHaveBeenCalled();
  expect(onNext).toHaveBeenCalledWith({
    canContinue: true,
    preventDefault: expect.any(Function),
  });

  await screen.findByText('Wizard Step 2 Content');

  await userEvent.click(screen.getByText('Go back'));

  expect(globalOnPrev).toHaveBeenCalled();
  expect(onPrev).toHaveBeenCalledWith({
    preventDefault: expect.any(Function),
  });

  await screen.findByText('Wizard Step 1 Content');

  await userEvent.click(screen.getByText('Continue'));
  await userEvent.click(screen.getByText('Submit'));

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ type: 'submit', defaultPrevented: true }),
  );
});

test.each([true, false])(
  '<Wizard /> passes the form event to final submission (canContinue=%s)',
  async (canContinue) => {
    const submittedForm = vi.fn();
    const onSubmit = vi.fn<WizardProps['onSubmit']>((event) => {
      submittedForm(event.currentTarget);
    });
    render(
      <Wizard onSubmit={onSubmit}>
        <Wizard.Step canContinue={canContinue}>
          <input name="confirmation" defaultValue="confirmed" />
          <button type="submit">Finish</button>
        </Wizard.Step>
      </Wizard>,
    );

    const input = screen.getByRole('textbox');
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        type: 'submit',
        target: input.closest('form'),
        nativeEvent: expect.any(Event),
        defaultPrevented: true,
        preventDefault: expect.any(Function),
      }),
    );
    expect(submittedForm).toHaveBeenCalledExactlyOnceWith(
      input.closest('form'),
    );
    expect(
      new FormData(submittedForm.mock.calls[0][0]).get('confirmation'),
    ).toBe('confirmed');
  },
);

test('<Wizard /> should report progress', async () => {
  window.scrollTo = vi.fn();
  const onNext = vi.fn();
  const onPrev = vi.fn();
  const onSubmit = vi.fn();

  let lastProgress: any;
  const Header = () => {
    const progress = useWizardProgress();

    // eslint-disable-next-line react-hooks/globals
    lastProgress = progress;
    return <div />;
  };

  render(
    <Wizard {...defaultProps} onSubmit={onSubmit}>
      <Wizard.Header>
        <Header />
      </Wizard.Header>
      <Wizard.Step onNext={onNext}>
        {() => <div>Wizard Step 1 Content</div>}
      </Wizard.Step>
      <Wizard.Step>Wizard Step 2 Content</Wizard.Step>
      <Wizard.Step onPrev={onPrev}>
        {() => (
          <div>
            Wizard Step 3 Content
            <button type="submit">Submit</button>
          </div>
        )}
      </Wizard.Step>
    </Wizard>,
  );

  expect(lastProgress).toEqual({
    current: 1,
    progress: 0,
    total: 3,
  });

  await userEvent.click(screen.getByText('Continue'));
  expect(lastProgress).toEqual({
    current: 2,
    progress: 50,
    total: 3,
  });

  await userEvent.click(screen.getByText('Continue'));
  expect(lastProgress).toEqual({
    current: 3,
    progress: 100,
    total: 3,
  });
});

test('<Wizard /> should render null on zero steps', () => {
  const { container } = render(<Wizard {...defaultProps} />);

  expect(container.firstChild).toEqual(null);
});

test('<Wizard /> should render navigation', () => {
  render(
    <Wizard
      {...defaultProps}
      renderNavigation={(props) => (
        <WizardNavigation {...props} hideNextNavigation />
      )}
    >
      <Wizard.Step>{() => <div />}</Wizard.Step>
      <Wizard.Step>{() => <div />}</Wizard.Step>
      <Wizard.Step>{() => <div />}</Wizard.Step>
    </Wizard>,
  );

  expect(screen.queryByText('Continue')).not.toBeInTheDocument();
});

test('<Wizard /> should stop next', async () => {
  const { rerender } = render(
    <Wizard {...defaultProps}>
      <Wizard.Step onNext={(e) => e.preventDefault()}>
        {() => <div>Content 1</div>}
      </Wizard.Step>
      <Wizard.Step>{() => <div>Content 2</div>}</Wizard.Step>
      <Wizard.Step>{() => <div>Content 3</div>}</Wizard.Step>
    </Wizard>,
  );

  await userEvent.click(screen.getByText('Continue'));
  await screen.findByText('Content 1');

  rerender(
    <Wizard {...defaultProps}>
      <Wizard.Step canContinue={false}>
        {() => <div>Content 1</div>}
      </Wizard.Step>
      <Wizard.Step canContinue={false}>
        {() => <div>Content 2</div>}
      </Wizard.Step>
      <Wizard.Step canContinue={false}>
        {() => <div>Content 3</div>}
      </Wizard.Step>
    </Wizard>,
  );

  await screen.findByText('Content 1');

  await userEvent.click(screen.getByText('Continue'));
  await screen.findByText('Content 1');
  await userEvent.click(screen.getByText('Continue'));
});

test('<Wizard /> should stop prev', async () => {
  render(
    <Wizard {...defaultProps} initialStep="3">
      <Wizard.Step>{() => <div>Content 1</div>}</Wizard.Step>
      <Wizard.Step onPrev={(e) => e.preventDefault()}>
        {() => <div>Content 2</div>}
      </Wizard.Step>
      <Wizard.Step>{() => <div>Content 3</div>}</Wizard.Step>
    </Wizard>,
  );

  await screen.findByText('Content 3');
  await userEvent.click(screen.getByText('Go back'));
  await screen.findByText('Content 2');
  await userEvent.click(screen.getByText('Go back'));
  await screen.findByText('Content 2');
});

test('<Wizard /> used in FormRenderer', async () => {
  function WizardFormRenderer<T extends ObjectSchema>({
    onSubmit,
    steps,
    submissionState,
    submissionErrors,
    clearSubmission,
    revealAllErrors,
  }: FormRendererProps<T>) {
    return (
      <Wizard
        onSubmit={onSubmit}
        onNext={({ canContinue }) => {
          revealAllErrors(!canContinue);
        }}
        renderNavigation={({
          hideNextNavigation,
          hidePrevNavigation,
          canContinue,
          submitCount,
          onPrev,
          texts,
        }) => {
          const showNavigation = !hidePrevNavigation || !hideNextNavigation;
          if (!showNavigation) {
            return null;
          }

          return (
            <>
              {!hideNextNavigation && (
                <button
                  type="submit"
                  disabled={!canContinue && submitCount > 0}
                >
                  Continue
                </button>
              )}

              {!hidePrevNavigation && (
                <button onClick={onPrev}>{texts['wizard.prev']}</button>
              )}
            </>
          );
        }}
      >
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          return (
            <Wizard.Step
              key={index}
              canContinue={step.isValid()}
              onPrev={({ preventDefault }) => {
                if (index === 0) {
                  preventDefault();
                  return;
                }

                if (isLast) {
                  clearSubmission();
                  return;
                }

                revealAllErrors(false);
              }}
            >
              {({ canContinue, setSubmitCount }) => (
                <>
                  <div>
                    {Object.keys(step.fields).map((field) => (
                      <Field key={field} {...step.fields[field]} />
                    ))}
                  </div>

                  {isLast && (
                    <>
                      {submissionState === 'failed' && (
                        <div>{JSON.stringify(submissionErrors)}</div>
                      )}

                      <div>
                        <button
                          type="submit"
                          onClick={(e) => {
                            if (!canContinue) {
                              e.preventDefault();
                              revealAllErrors(true);
                              setSubmitCount((count) => count + 1);
                              return false;
                            }
                          }}
                        >
                          Submit
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </Wizard.Step>
          );
        })}
      </Wizard>
    );
  }

  const schema = defineSchema({
    properties: {},
    allOf: [
      {
        properties: {
          name: { type: 'string', minLength: 2, title: 'Name' },
        },
      },
      {
        properties: {
          age: { type: 'number', title: 'Age' },
        },
      },
    ],
  });

  const onSubmit = vi.fn();
  renderWithFormConfig(
    // @ts-expect-error - TODO: fix this
    <Form schema={schema} component={WizardFormRenderer} onSubmit={onSubmit} />,
  );

  await userEvent.type(screen.getByLabelText('Name'), 's');
  await userEvent.click(screen.getByText('Continue'));

  await screen.findByText('The minimum length is 2');
});
