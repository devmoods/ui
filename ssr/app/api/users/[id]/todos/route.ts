// For the Todos example in llms.txt.
export function GET() {
  return Response.json([
    { id: 1, title: 'Write tests' },
    { id: 2, title: 'Ship it' },
  ]);
}

export function DELETE() {
  return new Response(null, { status: 204 });
}
