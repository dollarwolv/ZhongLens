// Older extension versions can still request checkout. Keep the billing portal
// and webhooks separate so existing customers can manage their subscriptions.
export function POST() {
  return Response.json(
    {
      ok: false,
      error: "ZhongLens is free. Update the extension for unlimited local scans.",
    },
    { status: 410 },
  );
}
