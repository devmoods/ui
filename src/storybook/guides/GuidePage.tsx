import { type ComponentType } from 'react';
import { LuArrowLeft, LuArrowRight } from 'react-icons/lu';
import { Link, useLocation, useParams } from 'react-router';

import { guides } from '.';

import { Prose } from './Guide';

import { Alert } from '../../Alert';
import { Button } from '../../Button';
import { Stack } from '../../Layout';
import { Loader } from '../../Loader';
import { ScrollToTop } from '../../useScrollToTop';
import { type StoryLoader } from '../storyLoader';
import { PageLoadError, StoryRouteView } from '../storyRoute';

export function GuidePage({
  loader,
  suspend,
}: {
  loader: StoryLoader;
  suspend: boolean;
}) {
  const { guide: slug } = useParams();
  const { key: locationKey } = useLocation();
  const index = guides.findIndex((guide) => guide.slug === slug);

  if (index === -1) {
    return (
      <Alert intent="error" title="Unknown guide">
        <Link to="/">Back to Home</Link>
      </Alert>
    );
  }

  const { title, load } = guides[index];

  // A new instance for each guide, so ScrollToTop and the examples reset.
  return (
    <StoryRouteView
      key={slug}
      load={load}
      loader={loader}
      attemptKey={locationKey}
      suspend={suspend}
      fallback={<Loader delay={300} />}
      render={(result) =>
        result.ok ? (
          <GuideContent index={index} Content={result.data.Content} />
        ) : (
          <PageLoadError name={title} />
        )
      }
    />
  );
}

function GuideContent({
  index,
  Content,
}: {
  index: number;
  Content: ComponentType;
}) {
  const { title, description } = guides[index];

  return (
    <Stack as="article" spacing="xl" paddingTop="xl">
      <title>{`${title} · @devmoods/ui`}</title>
      <ScrollToTop />
      <Stack as="header" spacing="s">
        <h1 className="dmk-text-large-title">{title}</h1>
        <Prose>{description}</Prose>
      </Stack>
      <Content />
      <GuideNavigation index={index} />
    </Stack>
  );
}

function GuideNavigation({ index }: { index: number }) {
  const previous = guides[index - 1];
  const next = guides[index + 1];

  return (
    <Stack
      as="nav"
      aria-label="More guides"
      horizontal={[false, true, true]}
      justifyContent="space-between"
      spacing="s"
    >
      {previous && (
        <Button
          as={Link}
          to={`/guides/${previous.slug}`}
          variant="outlined"
          intent="neutral"
          startIcon={<LuArrowLeft />}
        >
          Previous: {previous.title}
        </Button>
      )}
      {next && (
        <Button
          as={Link}
          to={`/guides/${next.slug}`}
          endIcon={<LuArrowRight />}
        >
          Next: {next.title}
        </Button>
      )}
    </Stack>
  );
}
