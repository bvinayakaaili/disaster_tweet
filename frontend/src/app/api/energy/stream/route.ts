export async function GET() {
  let counter = 0;
  let iv: ReturnType<typeof setInterval> | undefined;

  const stream = new ReadableStream({
    start(controller) {
      const push = () => {
        const value = +(Math.random() * 5 + 0.5).toFixed(2);
        const cpu = +(10 + Math.random() * 90).toFixed(1);
        const payload = {
          ts: new Date().toISOString(),
          consumption_kw: value,
          cpu_power_w: cpu,
          meter_id: 'meter-main-1',
          seq: ++counter,
        };

        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      push();
      iv = setInterval(push, 2000);
    },
    cancel() {
      if (iv) {
        clearInterval(iv);
      }
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    }
  });
}
