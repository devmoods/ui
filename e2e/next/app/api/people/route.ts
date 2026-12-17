// For the PeopleSearch example (search as the user types) in llms.txt.
const people = [
  { id: 1, name: 'Kari Nordmann' },
  { id: 2, name: 'Ola Nordmann' },
  { id: 3, name: 'Per Hansen' },
];

export function GET(request: Request) {
  const q = new URL(request.url).searchParams.get('q')?.toLowerCase() ?? '';
  return Response.json(
    people.filter((person) => person.name.toLowerCase().includes(q)),
  );
}
