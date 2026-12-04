export default async function* failuresReporter(source) {
  for await (const event of source) {
    if (event.type !== "test:fail") continue;
    if (event.data.details?.type === "suite") continue;
    yield `${JSON.stringify({ name: event.data.name, file: event.data.file })}\n`;
  }
}
