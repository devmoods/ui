export type Status = 'waiting' | 'working' | 'done';

export interface Material {
  id: number;
  name: string;
  bought: boolean;
}

export interface Message {
  id: number;
  from: 'you' | 'them';
  text: string;
}

export interface Job {
  id: string;
  title: string;
  building: string;
  text: string;
  status: Status;
  isUrgent?: boolean;
  materials: Material[];
  messages: Message[];
  /** To the shop. */
  note?: string;
  pickedUpBy?: string;
}

export const buildings = ['Birch Street 4', 'Harbour Road 12', 'Mill Lane 7'];

const talk = [
  'Hi! The tap in the kitchen drips again.',
  'Is it the hot or the cold one?',
  'The hot one. About one drop every second.',
  'Then it is most likely the washer. I have one in the van.',
  'Great. Can you come today?',
  'I can be there after two.',
  'I am home until four.',
  'Please close the valve under the sink before I come.',
  'I found it, but it is hard to turn.',
  'Leave it then, I will do it.',
  'The cupboard is a bit wet too. Is that a problem?',
  'Put a towel there for now. I will look at the pipe when I am there.',
  'Thank you! The door code is on the note by the bell.',
  'See you at two.',
];

const createMessages = (): Message[] =>
  talk.map((text, id) => ({ id, from: id % 2 ? 'you' : 'them', text }));

const createMaterials = (...names: string[]): Material[] =>
  names.map((name, id) => ({ id, name, bought: id === 0 }));

export const firstJobs: Job[] = [
  {
    id: '1',
    title: 'Tap drips in the kitchen',
    building: 'Birch Street 4',
    text: 'The hot tap drips about once a second. The tenant is home until four.',
    status: 'waiting',
    isUrgent: true,
    materials: createMaterials('Washer, 15 mm', 'Plumber tape', 'Silicone'),
    messages: createMessages(),
  },
  {
    id: '2',
    title: 'Change the lamp in the stairwell',
    building: 'Birch Street 4',
    text: 'The lamp on the second floor blinks and then goes out.',
    status: 'working',
    materials: createMaterials('LED tube, 120 cm'),
    messages: createMessages().slice(0, 3),
  },
  {
    id: '3',
    title: 'Oil the front door',
    building: 'Birch Street 4',
    text: 'It makes a loud noise at night.',
    status: 'done',
    materials: [],
    messages: [],
  },
  {
    id: '4',
    title: 'The lift stops between two floors',
    building: 'Harbour Road 12',
    text: 'It has happened twice this week, both times in the morning. The company that looks after the lift wants to know which floors.',
    status: 'waiting',
    materials: [],
    messages: createMessages().slice(0, 6),
  },
  {
    id: '5',
    title: 'Clean the drains on the roof',
    building: 'Harbour Road 12',
    text: 'Do it before the rain on Thursday.',
    status: 'working',
    materials: createMaterials('Gloves', 'Bags', 'Rope'),
    messages: [],
  },
  {
    id: '6',
    title: 'New name on the mailbox',
    building: 'Harbour Road 12',
    text: 'Flat 304 has new tenants from the first of the month.',
    status: 'working',
    materials: [],
    messages: [],
  },
  {
    id: '7',
    title: 'Paint the fence',
    building: 'Mill Lane 7',
    text: 'Two coats. The paint is in the shed.',
    status: 'working',
    materials: createMaterials('Brush', 'Paint, 5 l'),
    messages: [],
  },
  {
    id: '8',
    title: 'Check the smoke alarms',
    building: 'Mill Lane 7',
    text: 'All twelve flats, once a year.',
    status: 'done',
    materials: createMaterials('Batteries, 9 V'),
    messages: [],
  },
];
