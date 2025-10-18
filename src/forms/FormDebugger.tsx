import {
  Children,
  cloneElement,
  Fragment,
  useState,
  type DetailedHTMLProps,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';

function JSONPreview({ data }: { data: unknown }) {
  return (
    <div style={{ padding: 20 }}>
      <pre>{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}

interface TabsProps {
  value: number;
  onChange: (v: string, i: number) => void;
  children: ReactElement<TabProps>[];
}

function Tabs({ value, onChange, children }: TabsProps) {
  return (
    <div className="bitiforms-debugger-tabs">
      {Children.map(children, (child, index) => {
        return cloneElement(child, {
          selected: value === index,
          onClick: () => onChange(child.props.label, index),
        });
      })}
    </div>
  );
}

interface TabProps
  extends DetailedHTMLProps<
    HTMLAttributes<HTMLButtonElement>,
    HTMLButtonElement
  > {
  label: string;
  selected: boolean;
}

function Tab({ label, selected, ...props }: TabProps) {
  return (
    <button
      type="button"
      {...props}
      className="bitiforms-debugger-tab"
      data-current={selected}
    >
      {label}
    </button>
  );
}

export interface FormDebuggerProps {
  data: { [key: string]: any };
  renderTab?: (data: { [key: string]: any }) => ReactNode;
}

export function FormDebugger({ data: tabs, renderTab }: FormDebuggerProps) {
  const [tabIndex, setTabIndex] = useState(0);

  const tabKeys = Object.keys(tabs);

  return (
    <div className="bitiforms-debugger">
      <Tabs value={tabIndex} onChange={(_, tab) => setTabIndex(tab)}>
        {tabKeys.map((tabKey, index) => (
          <Tab key={tabKey} label={tabKey} selected={tabIndex === index} />
        ))}
      </Tabs>

      {tabKeys.map(
        (tabKey, index) =>
          tabIndex === index && (
            <Fragment key={tabKey}>
              {renderTab ? (
                renderTab(tabs[tabKey])
              ) : (
                <JSONPreview data={tabs[tabKey]} />
              )}
            </Fragment>
          ),
      )}
    </div>
  );
}
