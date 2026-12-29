import styles from './NativeApp.module.scss';

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import {
  HiOutlineCheck,
  HiOutlineClock,
  HiOutlineEllipsisHorizontal,
  HiOutlineExclamationTriangle,
  HiOutlinePencil,
  HiOutlinePlus,
  HiOutlineTrash,
} from 'react-icons/hi2';

import {
  buildings,
  firstJobs,
  type Job,
  type Material,
  type Message,
  type Status,
} from './data';
import { dark, light } from './themes';

import {
  ActionSheetProvider,
  Badge,
  Button,
  Checkbox,
  ConfirmProvider,
  createStackHistory,
  EmptyState,
  FloatingBar,
  FloatingButton,
  Input,
  isIosHomeScreen,
  LinkOverlay,
  ListGroup,
  ListGroupItem,
  LocaleProvider,
  MessageInput,
  MobileNavigationStack,
  MobilePage,
  Modal,
  PromptProvider,
  ScrollToEndButton,
  SearchInput,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  ThemeProvider,
  ToastProvider,
  useActionSheet,
  useConfirm,
  useDarkMode,
  useHaptic,
  usePrompt,
  useStackHistory,
  useStickToEnd,
  useToast,
} from '../../index';

// '#job/1/chat' and '#job/1/materials' are over '#job/1'.
const pages = createStackHistory({
  parent: (path) => path.match(/^(#job\/\w+)\/\w+$/)?.[1],
  // iOS has no swipe back of its own then, so the app can have it.
  singleEntry: isIosHomeScreen(),
});

type Update = (id: string, change: (job: Job) => Partial<Job>) => void;

// Not only spaces.
const hasText = '.*\\S.*';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const nextId = (items: { id: number }[]) =>
  Math.max(-1, ...items.map(({ id }) => id)) + 1;

function StatusBadge({ job }: { job: Job }) {
  if (job.status === 'done') {
    return (
      <Badge variant="tinted" intent="success">
        <HiOutlineCheck aria-hidden />
        Done
      </Badge>
    );
  }
  return job.status === 'waiting' ? (
    <Badge variant="tinted" intent="warning">
      <HiOutlineExclamationTriangle aria-hidden />
      Needs you
    </Badge>
  ) : (
    <Badge variant="tinted">
      <HiOutlineClock aria-hidden />
      Under way
    </Badge>
  );
}

function JobRow({
  job,
  onUpdate,
  onDelete,
}: {
  job: Job;
  onUpdate: Update;
  onDelete: (job: Job) => void;
}) {
  const haptic = useHaptic();

  return (
    <ListGroupItem
      title={
        <LinkOverlay as="button" onClick={() => pages.open(`#job/${job.id}`)}>
          {job.title}
        </LinkOverlay>
      }
      description={
        <Stack as="span" horizontal spacing="xs" wrap>
          <StatusBadge job={job} />
          {job.isUrgent && (
            <Badge variant="tinted" intent="danger">
              Urgent
            </Badge>
          )}
        </Stack>
      }
      marker={job.status === 'waiting' ? 'warning' : undefined}
      chevron
      actions={[
        {
          id: 'delete',
          label: 'Delete',
          intent: 'danger',
          icon: <HiOutlineTrash />,
          onSelect: () => onDelete(job),
        },
        {
          id: 'done',
          label: job.status === 'done' ? 'Open' : 'Done',
          intent: 'none',
          icon: <HiOutlineCheck />,
          fullSwipe: true,
          onSelect: () => {
            haptic('success');
            onUpdate(job.id, ({ status }) => ({
              status: status === 'done' ? 'working' : 'done',
            }));
          },
        },
      ]}
    />
  );
}

function HomePage({
  jobs,
  onUpdate,
  onDelete,
  onAdd,
  onReset,
  hasNumbers,
  onNumbers,
}: {
  jobs: Job[];
  onUpdate: Update;
  onDelete: (job: Job) => void;
  onAdd: (job: Pick<Job, 'title' | 'building' | 'text' | 'isUrgent'>) => void;
  onReset: () => void;
  hasNumbers: boolean;
  onNumbers: (hasNumbers: boolean) => void;
}) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<Status | 'all'>('all');
  const [building, setBuilding] = useState<string>();
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [darkMode, setDarkMode] = useDarkMode();
  const choose = useActionSheet();
  const haptic = useHaptic();

  const inBuilding = jobs.filter(
    (job) => building === undefined || job.building === building,
  );
  const count = (wanted: Status) =>
    inBuilding.filter((job) => job.status === wanted).length;
  const shown = inBuilding.filter(
    (job) =>
      (status === 'all' || job.status === status) &&
      job.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const groups = buildings.flatMap((name) => {
    const rows = shown.filter((job) => job.building === name);
    return rows.length > 0 ? [{ name, rows }] : [];
  });

  const chooseBuilding = async () => {
    const id = await choose({
      title: 'Show jobs in',
      actions: [
        { id: 'all', label: 'All buildings' },
        ...buildings.map((name) => ({ id: name, label: name })),
      ],
    });
    if (id !== null) {
      setBuilding(id === 'all' ? undefined : id);
    }
  };

  const showMore = async () => {
    const id = await choose({
      title: 'More',
      actions: [
        { id: 'look', label: darkMode ? 'Light mode' : 'Dark mode' },
        {
          id: 'numbers',
          label: hasNumbers ? 'Hide screen size' : 'Show screen size',
          description: 'Over the message field, to test the keyboard',
        },
        {
          id: 'reset',
          label: 'Start again',
          description: 'Puts back the jobs from the start',
        },
      ],
    });
    if (id === 'look') {
      setDarkMode(!darkMode);
    } else if (id === 'numbers') {
      onNumbers(!hasNumbers);
    } else if (id === 'reset') {
      onReset();
    }
  };

  return (
    <MobilePage
      title="Jobs"
      subtitle={`${count('waiting')} need you`}
      largeTitle
      onRefresh={async () => {
        await wait(900);
        haptic('success');
      }}
    >
      <Stack spacing="m">
        <SearchInput
          aria-label="Search in jobs"
          placeholder="Search"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        <div className={styles.filters}>
          <SegmentedControl
            aria-label="Filter"
            size="s"
            value={status}
            onChange={setStatus}
            fullWidth
            options={[
              { value: 'all', label: 'All', count: inBuilding.length },
              {
                value: 'waiting',
                label: 'Needs you',
                count: count('waiting'),
                intent: 'warning',
              },
              { value: 'working', label: 'Under way', count: count('working') },
              { value: 'done', label: 'Done', count: count('done') },
            ]}
          />
        </div>
        {groups.map(({ name, rows }) => (
          <ListGroup key={name} header={name} headerCount={rows.length}>
            {rows.map((job) => (
              <JobRow
                key={job.id}
                job={job}
                onUpdate={onUpdate}
                onDelete={onDelete}
              />
            ))}
          </ListGroup>
        ))}
        {groups.length === 0 && (
          <EmptyState
            title="No jobs here"
            description="Try another search or filter."
          />
        )}
      </Stack>

      <FloatingBar>
        <Button variant="text" onClick={chooseBuilding}>
          {building ?? 'All buildings'}
        </Button>
        <Button
          intent="neutral"
          icon={<HiOutlineEllipsisHorizontal />}
          aria-label="More"
          onClick={showMore}
        />
      </FloatingBar>
      <FloatingButton
        icon={<HiOutlinePencil />}
        aria-label={hasDraft ? 'New job, you have a draft' : 'New job'}
        indicator={hasDraft}
        onClick={() => setIsNewOpen(true)}
      />

      <NewJobSheet
        isOpen={isNewOpen}
        onDismiss={() => setIsNewOpen(false)}
        onDraft={setHasDraft}
        onAdd={onAdd}
      />
    </MobilePage>
  );
}

function NewJobSheet({
  isOpen,
  onDismiss,
  onDraft,
  onAdd,
}: {
  isOpen: boolean;
  onDismiss: () => void;
  onDraft: (hasDraft: boolean) => void;
  onAdd: (job: Pick<Job, 'title' | 'building' | 'text' | 'isUrgent'>) => void;
}) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [building, setBuilding] = useState(buildings[0]);
  const [isUrgent, setIsUrgent] = useState(false);
  const [status, setStatus] = useState<'editing' | 'saving' | 'saved'>(
    'editing',
  );
  const isEditing = status === 'editing';
  const formId = useId();

  // Not when it is saved, as the sheet still shows while it slides away.
  if (isOpen && status === 'saved') {
    setStatus('editing');
    setTitle('');
    setText('');
    setIsUrgent(false);
  }

  const save = async () => {
    setStatus('saving');
    await wait(900);
    onAdd({ title: title.trim(), text, building, isUrgent });
    setStatus('saved');
    onDraft(false);
    onDismiss();
  };

  return (
    <Modal
      title="New job"
      sheet={[true, false, false]}
      sizes={['medium', 'large']}
      isOpen={isOpen}
      onDismiss={onDismiss}
      dismissDisabled={status === 'saving'}
    >
      <Stack
        as="form"
        id={formId}
        spacing="m"
        onSubmit={(event) => {
          event.preventDefault();
          if (isEditing) {
            void save();
          }
        }}
      >
        <Input
          label="What is wrong?"
          required
          pattern={hasText}
          disabled={!isEditing}
          value={title}
          onChange={(event) => {
            setTitle(event.currentTarget.value);
            onDraft(event.currentTarget.value !== '' || text !== '');
          }}
        />
        <Select
          label="Building"
          disabled={!isEditing}
          value={building}
          onChange={(event) => setBuilding(event.currentTarget.value)}
        >
          {buildings.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </Select>
        <Input
          label="More about it"
          multiline
          rows={4}
          disabled={!isEditing}
          value={text}
          onChange={(event) => {
            setText(event.currentTarget.value);
            onDraft(event.currentTarget.value !== '' || title !== '');
          }}
        />
        <Switch
          checked={isUrgent}
          disabled={!isEditing}
          onChange={(event) => setIsUrgent(event.currentTarget.checked)}
        >
          Urgent
        </Switch>
      </Stack>
      <Modal.Footer>
        <Button type="submit" form={formId} isPending={status === 'saving'}>
          Add job
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

function JobPage({
  job,
  onUpdate,
  onDelete,
}: {
  job: Job;
  onUpdate: Update;
  onDelete: (job: Job) => Promise<boolean>;
}) {
  const choose = useActionSheet();
  const prompt = usePrompt();
  const haptic = useHaptic();
  const isDone = job.status === 'done';

  const showMore = async () => {
    const id = await choose({
      title: job.title,
      actions: [
        { id: 'rename', label: 'Rename', icon: <HiOutlinePencil /> },
        {
          id: 'delete',
          label: 'Delete',
          icon: <HiOutlineTrash />,
          intent: 'danger',
        },
      ],
    });
    if (id === 'rename') {
      const title = await prompt({
        title: 'Name of the job',
        defaultValue: job.title,
        confirmLabel: 'Rename',
        inputProps: { required: true, pattern: hasText },
      });
      if (title !== null) {
        onUpdate(job.id, () => ({ title: title.trim() }));
      }
    } else if (id === 'delete') {
      await onDelete(job);
    }
  };

  return (
    <MobilePage
      title={job.title}
      subtitle={job.building}
      onBack={pages.back}
      end={
        <Button
          variant="text"
          intent="neutral"
          icon={<HiOutlineEllipsisHorizontal />}
          aria-label="More"
          onClick={showMore}
        />
      }
      toolbar={
        <Button
          style={{ width: '100%' }}
          intent={isDone ? 'neutral' : 'none'}
          onClick={() => {
            haptic('success');
            onUpdate(job.id, () => ({ status: isDone ? 'working' : 'done' }));
          }}
        >
          {isDone ? 'Open again' : 'Mark as done'}
        </Button>
      }
    >
      <Stack spacing="l">
        <ListGroup header="About" footer="The tenant can see this text.">
          <ListGroupItem
            title={<StatusBadge job={job} />}
            description={job.text || 'No more information.'}
          />
        </ListGroup>
        <ListGroup header="In this job">
          <ListGroupItem
            title={
              <LinkOverlay
                as="button"
                onClick={() => pages.open(`#job/${job.id}/chat`)}
              >
                Messages
              </LinkOverlay>
            }
            end={job.messages.length}
            chevron
          />
          <ListGroupItem
            title={
              <LinkOverlay
                as="button"
                onClick={() => pages.open(`#job/${job.id}/materials`)}
              >
                Materials
              </LinkOverlay>
            }
            end={job.materials.length}
            chevron
          />
        </ListGroup>
      </Stack>
    </MobilePage>
  );
}

function MaterialRow({
  material,
  onToggle,
  onRemove,
}: {
  material: Material;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const id = useId();

  return (
    <ListGroupItem
      start={<Checkbox id={id} checked={material.bought} onChange={onToggle} />}
      title={
        <LinkOverlay
          as="label"
          htmlFor={id}
          className={material.bought ? styles.done : undefined}
        >
          {material.name}
        </LinkOverlay>
      }
      actions={[
        {
          id: 'remove',
          label: 'Remove',
          intent: 'danger',
          icon: <HiOutlineTrash />,
          fullSwipe: true,
          onSelect: onRemove,
        },
      ]}
    />
  );
}

function MaterialsPage({ job, onUpdate }: { job: Job; onUpdate: Update }) {
  const [name, setName] = useState('');
  const [filter, setFilter] = useState<'all' | 'missing' | 'bought'>('all');

  const isBought = (wanted: boolean) =>
    job.materials.filter(({ bought }) => bought === wanted);
  const shown = {
    all: job.materials,
    missing: isBought(false),
    bought: isBought(true),
  };

  return (
    <MobilePage
      title="Materials"
      subtitle={job.title}
      onBack={pages.back}
      toolbar={
        <form
          className={styles.add}
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) {
              onUpdate(job.id, ({ materials }) => ({
                materials: [
                  ...materials,
                  { id: nextId(materials), name: name.trim(), bought: false },
                ],
              }));
              setName('');
            }
          }}
        >
          <Input
            aria-label="New material"
            placeholder="New material"
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
          <Button type="submit" icon={<HiOutlinePlus />} aria-label="Add" />
        </form>
      }
    >
      <Stack spacing="l">
        <div className={styles.filters}>
          <SegmentedControl
            aria-label="Filter"
            size="s"
            value={filter}
            onChange={setFilter}
            fullWidth
            options={[
              {
                value: 'all',
                label: 'Everything in this job',
                count: shown.all.length,
              },
              {
                value: 'missing',
                label: 'Still to buy',
                count: shown.missing.length,
                intent: 'warning',
              },
              {
                value: 'bought',
                label: 'In the van already',
                count: shown.bought.length,
              },
            ]}
          />
        </div>
        {shown[filter].length > 0 ? (
          <ListGroup header="Materials" headerCount={shown[filter].length}>
            {shown[filter].map((material) => (
              <MaterialRow
                key={material.id}
                material={material}
                onToggle={() =>
                  onUpdate(job.id, ({ materials }) => ({
                    materials: materials.map((item) =>
                      item.id === material.id
                        ? { ...item, bought: !item.bought }
                        : item,
                    ),
                  }))
                }
                onRemove={() =>
                  onUpdate(job.id, ({ materials }) => ({
                    materials: materials.filter(({ id }) => id !== material.id),
                  }))
                }
              />
            ))}
          </ListGroup>
        ) : (
          <EmptyState
            title="Nothing here"
            description="Write what you need in the field at the bottom."
          />
        )}
        <Input
          label="Note to the shop"
          multiline
          rows={5}
          value={job.note ?? ''}
          onChange={(event) => {
            const note = event.currentTarget.value;
            onUpdate(job.id, () => ({ note }));
          }}
        />
        <Input
          label="Who picks it up?"
          value={job.pickedUpBy ?? ''}
          onChange={(event) => {
            const pickedUpBy = event.currentTarget.value;
            onUpdate(job.id, () => ({ pickedUpBy }));
          }}
        />
      </Stack>
    </MobilePage>
  );
}

/**
 * What the browser says about its size, to send a picture of from a phone.
 * Over the message field, as that is in view also when the page is not right.
 */
function ScreenNumbers() {
  const [text, setText] = useState('');

  useEffect(() => {
    // Not each change has an event.
    const timer = setInterval(() => {
      const { innerHeight, outerHeight, visualViewport: visual } = window;
      const { clientHeight } = document.documentElement;
      const height = Math.round(visual?.height ?? 0);
      const top = Math.round(visual?.offsetTop ?? 0);
      setText(
        `inner ${innerHeight}, client ${clientHeight}, outer ${outerHeight}, visual ${height} from ${top}`,
      );
    }, 250);
    return () => clearInterval(timer);
  }, []);

  return <div className={styles.numbers}>{text}</div>;
}

function ChatPage({
  job,
  hasNumbers,
  onUpdate,
}: {
  job: Job;
  hasNumbers: boolean;
  onUpdate: Update;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const { atEnd, scrollToEnd } = useStickToEnd(listRef);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const running = timers.current;
    return () => running.forEach((timer) => clearTimeout(timer));
  }, []);

  const add = (message: Omit<Message, 'id'>) =>
    onUpdate(job.id, ({ messages }) => ({
      messages: [...messages, { ...message, id: nextId(messages) }],
    }));

  const send = (text: string) => {
    add({ from: 'you', text });
    scrollToEnd();
    timers.current.add(
      setTimeout(() => add({ from: 'them', text: 'OK, thank you!' }), 1500),
    );
  };

  return (
    <MobilePage
      title="Messages"
      subtitle={job.title}
      onBack={pages.back}
      scroll="content"
      toolbar={
        <>
          {hasNumbers && <ScreenNumbers />}
          <MessageInput
            aria-label="Message"
            placeholder="Write a message"
            onSubmit={send}
          />
        </>
      }
    >
      <div className={styles.thread}>
        <div
          ref={listRef}
          className={styles.messages}
          role="log"
          aria-label="Messages"
          // What scrolls must work with the keyboard.
          // oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex
          tabIndex={0}
        >
          {job.messages.map(({ id, from, text }) => (
            <p key={id} className={`${styles.bubble} ${styles[from]}`}>
              {text}
            </p>
          ))}
        </div>
        <ScrollToEndButton isVisible={!atEnd} onClick={scrollToEnd} />
      </div>
    </MobilePage>
  );
}

function Pages() {
  const { path, entries, animate, swipeBack } = useStackHistory(pages);
  const [jobs, setJobs] = useState(firstJobs);
  const [hasNumbers, setHasNumbers] = useState(false);
  const confirm = useConfirm();
  const toast = useToast();

  const update: Update = (id, change) =>
    setJobs((all) =>
      all.map((job) => (job.id === id ? { ...job, ...change(job) } : job)),
    );

  const remove = async (job: Job) => {
    const isSure = await confirm({
      title: `Delete “${job.title}”?`,
      description: 'The messages go too.',
      confirmLabel: 'Delete',
      intent: 'danger',
    });
    if (isSure) {
      setJobs((all) => all.filter(({ id }) => id !== job.id));
      toast({ intent: 'success', title: 'Job deleted', duration: 4000 });
    }
    return isSure;
  };

  const views = [
    {
      key: 'jobs',
      content: (
        <HomePage
          jobs={jobs}
          onUpdate={update}
          onDelete={remove}
          onAdd={(job) =>
            setJobs((all) => [
              {
                ...job,
                id: Date.now().toString(36),
                status: 'waiting',
                materials: [],
                messages: [],
              },
              ...all,
            ])
          }
          onReset={() => setJobs(firstJobs)}
          hasNumbers={hasNumbers}
          onNumbers={setHasNumbers}
        />
      ),
    },
  ];
  let known = '';

  for (const entry of entries) {
    const [, id, page] =
      entry.path.match(/^#job\/(\w+)(?:\/(chat|materials))?$/) ?? [];
    const job = jobs.find((item) => item.id === id);
    if (!job) {
      break;
    }
    known = entry.path;
    views.push({
      key: entry.key,
      content:
        page === 'chat' ? (
          <ChatPage job={job} hasNumbers={hasNumbers} onUpdate={update} />
        ) : page === 'materials' ? (
          <MaterialsPage job={job} onUpdate={update} />
        ) : (
          <JobPage job={job} onUpdate={update} onDelete={remove} />
        ),
    });
  }

  // The job of a link, or the one that was deleted here, does not exist. Go
  // to the last page that does.
  const leaveUnknown = useEffectEvent(() =>
    pages.open(known, { replace: true, reset: true }),
  );
  const isUnknown = path !== known;
  useEffect(() => {
    if (isUnknown) {
      leaveUnknown();
    }
  }, [isUnknown]);

  return (
    <MobileNavigationStack
      as="main"
      views={views}
      onBack={pages.back}
      animate={animate}
      swipeBack={swipeBack}
      swipeArea="screen"
      avoidKeyboard
    />
  );
}

/**
 * A made-up app with all the parts that make a web app feel native on a
 * phone. It needs the whole page, as it keeps its pages in the URL hash.
 */
export function NativeApp() {
  return (
    <LocaleProvider locale="en-GB">
      <ThemeProvider
        theme={light}
        darkTheme={dark}
        allowDarkMode
        respectDefaultDarkMode
      >
        <ToastProvider>
          <ConfirmProvider>
            <ActionSheetProvider>
              <PromptProvider>
                <title>Native app · @devmoods/ui</title>
                <Pages />
              </PromptProvider>
            </ActionSheetProvider>
          </ConfirmProvider>
        </ToastProvider>
      </ThemeProvider>
    </LocaleProvider>
  );
}
