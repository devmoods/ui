import { CircularProgress } from './CircularProgress';
import { Stack } from './Layout';
import { Panel } from './Panel';
import { Slider, useSliderState } from './Slider';

export function Basic() {
  const slider = useSliderState(2);
  const thickness = slider.value;

  return (
    <Stack>
      <Panel>
        <Slider {...slider} min={1} max={16} />
        <div>
          <code>thickness = {thickness}px</code>
        </div>
      </Panel>
      <Stack horizontal>
        <CircularProgress size={24} thickness={thickness} />
        <CircularProgress size={32} thickness={thickness} />
        <CircularProgress size={40} thickness={thickness} />
        <CircularProgress size={48} thickness={thickness} />
        <CircularProgress size={64} thickness={thickness} />
      </Stack>
      <Stack horizontal>
        <CircularProgress size={24} color="#444" thickness={thickness} />
        <CircularProgress size={32} color="#444" thickness={thickness} />
        <CircularProgress size={40} color="#444" thickness={thickness} />
        <CircularProgress size={48} color="#444" thickness={thickness} />
        <CircularProgress size={64} color="#444" thickness={thickness} />
      </Stack>
    </Stack>
  );
}

export function StaticValue() {
  const slider = useSliderState(50);
  const value = slider.value;

  const icon = value > 50 ? '🔋' : '🪫';
  const color = value > 50 ? 'var(--colors-secondary)' : 'var(--colors-danger)';

  return (
    <Stack>
      <Panel>
        <Slider {...slider} min={0} max={100} />
        <div>
          <code>value = {value}%</code>
        </div>
      </Panel>
      <CircularProgress size={100} value={value} color={color} thickness={8}>
        <span style={{ fontSize: 32 }}>{icon}</span>
      </CircularProgress>
    </Stack>
  );
}
