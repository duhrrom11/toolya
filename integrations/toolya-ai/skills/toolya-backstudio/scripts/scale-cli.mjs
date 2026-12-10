import { scaleRecipe } from './scale.mjs';
try {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 8192) throw new Error('Input exceeds 8192 bytes');
    chunks.push(chunk);
  }
  const input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  process.stdout.write(JSON.stringify(scaleRecipe(input)) + '\n');
} catch {
  process.stderr.write('Invalid input. Use the documented numeric pan dimensions and amounts.\n');
  process.exitCode = 1;
}
