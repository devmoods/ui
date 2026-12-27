// For the ImportStatus example (keep data fresh) in llms.txt.
export function GET() {
  return Response.json({ done: true, progress: 1 });
}
