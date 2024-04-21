import { Avatar } from './Avatar';
import { Stack } from './Layout';
import { Panel } from './Panel';
import { Slider, useSliderState } from './Slider';
// @ts-expect-error: importing files
import avatarImage from './storybook/test.png';

export function Basic() {
  const slider = useSliderState(40);
  return (
    <Stack>
      <Panel elevation="0" className="dmk-margin-bottom-l">
        <Slider {...slider} min={0} max={200} />

        <div>
          <code>size = {slider.value}px</code>
        </div>
      </Panel>

      <Avatar src={avatarImage} name="John Doe" size={slider.value} />
      <Avatar name="John Doe" size={slider.value} />
      <Avatar name="Man with many names" size={slider.value} />
      <Avatar name="John" size={slider.value} />
      <Avatar name="" size={slider.value} />
    </Stack>
  );
}
