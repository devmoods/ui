import {
  Panel,
  Radio,
  RadioGroup,
  Switch,
  useRadioGroupState,
  useSwitchState,
  type ResponsiveValue,
} from '.';

import {
  FLEX_ALIGN,
  FLEX_JUSTIFY,
  Stack,
  type FlexAlign,
  type FlexJustify,
} from './Layout';
import { ViewSource } from './storybook/ViewSource';
export const category = 'layout';

const Box = ({ width = 100 }: { width?: number }) => {
  return (
    <div
      style={{
        minWidth: width,
        height: 100,
        backgroundColor: 'var(--colors-red-20)',
        borderRadius: 'var(--border-radius-s)',
      }}
    />
  );
};

export const API = () => {
  const horizontal = useSwitchState(false);
  const wrap = useSwitchState(false);
  const alignItems = useRadioGroupState(FLEX_ALIGN[0]);
  const justifyContent = useRadioGroupState(FLEX_JUSTIFY[0]);

  return (
    <Stack>
      <Panel as={Stack}>
        <Switch {...horizontal}>Horizontal</Switch>
        <Switch {...wrap}>Wrap</Switch>
        <RadioGroup as={Stack} horizontal variant="toggleGroup" {...alignItems}>
          {FLEX_ALIGN.map((value) => (
            <Radio key={value} value={value}>
              <code>{value}</code>
            </Radio>
          ))}
        </RadioGroup>
        <RadioGroup
          as={Stack}
          horizontal
          variant="toggleGroup"
          {...justifyContent}
        >
          {FLEX_JUSTIFY.map((value) => (
            <Radio key={value} value={value}>
              <code>{value}</code>
            </Radio>
          ))}
        </RadioGroup>
      </Panel>
      <ViewSource>
        <Panel style={{ width: 500, height: '100%' }} elevation="0">
          <Stack
            horizontal={horizontal.checked}
            alignItems={alignItems.value as ResponsiveValue<FlexAlign>}
            justifyContent={
              justifyContent.value as ResponsiveValue<FlexJustify>
            }
            wrap={wrap.checked}
          >
            <Box width={50} />
            <Box width={120} />
            <Box width={75} />
            <Box />
            <Box />
            <Box />
            <Box />
            <Box />
            <Box />
          </Stack>
        </Panel>
      </ViewSource>
    </Stack>
  );
};
