// For the Orders example (a table with data from an API) in llms.txt.
export function GET() {
  return Response.json({
    results: [
      { id: 1, customer: 'Kari Nordmann', amount: 1200 },
      { id: 2, customer: 'Ola Nordmann', amount: 300 },
    ],
    count: 2,
  });
}
