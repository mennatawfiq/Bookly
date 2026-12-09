import { performance } from 'node:perf_hooks';

const BASE_URL = process.env.BENCHMARK_URL;

if (!BASE_URL) {
  throw new Error('Please provide BENCHMARK_URL.');
}

const WARMUP_REQUESTS = 10;
const MEASURED_REQUESTS = 100;

const url = new URL('/events?page=1&limit=20', BASE_URL);

async function measureRequest(): Promise<number> {
  const start = performance.now();

  const response = await fetch(url);

  // Consume the response body so the measurement includes
  // receiving the complete response.
  await response.arrayBuffer();

  const elapsed = performance.now() - start;

  if (!response.ok) {
    throw new Error(`Request failed: HTTP ${response.status}`);
  }

  return elapsed;
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;

  return sorted[Math.max(0, index)]!;
}

async function main() {
  console.log(`Benchmark URL: ${url}`);
  console.log(`Warm-up requests: ${WARMUP_REQUESTS}`);
  console.log(`Measured requests: ${MEASURED_REQUESTS}\n`);

  console.log('Warming up...');

  for (let i = 0; i < WARMUP_REQUESTS; i++) {
    await measureRequest();
  }

  console.log('Warm-up completed. Measuring...\n');

  const results: number[] = [];

  for (let i = 0; i < MEASURED_REQUESTS; i++) {
    const duration = await measureRequest();
    results.push(duration);

    console.log(`Request ${String(i + 1).padStart(3, '0')}: ${duration.toFixed(2)} ms`);
  }

  const mean = results.reduce((sum, value) => sum + value, 0) / results.length;

  console.log('\n========== Benchmark Results ==========');
  console.log(`Requests: ${results.length}`);
  console.log(`Mean:     ${mean.toFixed(2)} ms`);
  console.log(`p50:      ${percentile(results, 50).toFixed(2)} ms`);
  console.log(`p95:      ${percentile(results, 95).toFixed(2)} ms`);
  console.log(`p99:      ${percentile(results, 99).toFixed(2)} ms`);
  console.log(`Min:      ${Math.min(...results).toFixed(2)} ms`);
  console.log(`Max:      ${Math.max(...results).toFixed(2)} ms`);
  console.log('=======================================');
}

main().catch((error) => {
  console.error('Benchmark failed:', error);
  process.exitCode = 1;
});
