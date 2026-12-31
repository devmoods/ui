// Props for the components in the llms.txt examples (see scripts/gen-docs.mjs).
// When a new example has a component with props, add them here. `next build`
// fails with a type error until you do.

const products = [1, 2, 3].map((i) => ({
  id: String(i),
  name: `Product ${i}`,
  city: 'Oslo',
  price: `${i * 100} kr`,
  imageUrl: '/test.png',
}));

const noop = () => {};

export const props = {
  Providers: { children: <p>Inside Providers</p> },
  OrdersHeader: { error: 'Could not load the orders.' },
  ProductGrid: { products, onClear: noop },
  Members: { onRemove: noop },
  WaitingOrders: {
    orders: [
      { id: '1', customer: 'Kari', problem: 'The address is missing' },
      { id: '2', customer: 'Ola' },
    ],
    onArchive: noop,
    onDelete: noop,
  },
  OrderCustomer: { customer: { id: 1, name: 'Fjordlys AS', city: 'Bergen' } },
  AppShell: { children: <p>Inside AppShell</p> },
  Actions: { onDelete: noop },
  DeleteButton: { onDelete: noop },
  DeleteProjectButton: { id: '1' },
  KeyNumbers: { prices: [1, 3, 2, 5, 4, 6, 8, 7, 9, 12, 10, 11] },
  Profile: { loading: false },
  Todos: { userId: 1 },
  Invoices: {
    invoices: [
      { id: 1, customer: 'Acme', amount: 100 },
      { id: 2, customer: 'Bolt', amount: 50 },
    ],
  },
  MemberList: {
    members: [
      { id: 1, name: 'Åse', email: 'ase@example.com', role: 'admin' as const },
      { id: 2, name: 'Bo', email: 'bo@example.com', role: 'member' as const },
    ],
  },
  ArchiveTasks: {
    tasks: [
      { id: 1, title: 'Write report', owner: 'Åse' },
      { id: 2, title: 'Send invoice', owner: 'Bo' },
    ],
    onArchive: noop,
  },
  OrderList: {
    orders: [
      { id: 1, customer: 'Åse', status: 'Paid' },
      { id: 2, customer: 'Bo', status: 'Open' },
    ],
  },
  OrderTable: {
    orders: [
      {
        id: 1,
        number: '1001',
        customer: 'Åse',
        email: 'ase@example.com',
        status: 'Sent',
      },
      {
        id: 2,
        number: '1002',
        customer: 'Bo',
        email: 'bo@example.com',
        status: 'New',
      },
    ],
  },
  Language: { language: 'nb' as const, children: <p>Innhold</p> },
  App: { children: <p>Inside App</p> },
  LinkButton: { href: '/server', children: 'Link button' },
  WidthBox: {},
  CodeForm: { email: 'kari@example.com', logIn: async () => {} },
  Widget: { children: <p>Inside Widget</p> },
  DueDate: { date: '2026-10-20' },
  Commands: { navigate: noop },
  MessageList: { onSave: noop },
  AppHaptics: { children: <p>Inside AppHaptics</p> },
  RenameButton: { name: 'Summer trip', onRename: noop },
  StopsSheet: { stops: ['Stortinget', 'Grønland'] },
  SaveRecipe: { save: async () => {} },
  ImportStatus: { id: '1' },
  ProductPage: { id: '1' },
};
