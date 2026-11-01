// For the Inbox example in llms.txt.
export function GET() {
  return Response.json([
    { id: 1, text: 'Welcome to the inbox' },
    { id: 2, text: 'Pull down to refresh' },
  ]);
}
