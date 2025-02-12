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
  return (
    <Stack>
      <CircularProgress
        size={100}
        value={34}
        color="var(--colors-danger)"
        thickness={6}
      >
        🪫
      </CircularProgress>
      <CircularProgress size={100} value={75} color="#444" thickness={6} />
      <CircularProgress
        size={100}
        value={80}
        color="var(--colors-secondary-light)"
        thickness={6}
      >
        <span style={{ fontSize: 36 }}>🔋</span>
      </CircularProgress>
    </Stack>
  );
}
