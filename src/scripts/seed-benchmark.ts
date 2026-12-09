import 'dotenv/config';

import { createHash } from 'node:crypto';
import bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../../prisma/generated/client';

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  throw new Error('DATABASE_URL is not defined');
}

// Explicit protection against accidentally seeding an unintended database.
if (process.env.ALLOW_BENCHMARK_SEED !== 'true') {
  throw new Error('Set ALLOW_BENCHMARK_SEED=true to run the benchmark seed.');
}

const database = new URL(DATABASE_URL);

console.log(`Target database: ${database.hostname}${database.pathname}`);

const adapter = new PrismaPg({ connectionString: DATABASE_URL });
export const prisma = new PrismaClient({ adapter });

const EVENT_COUNT = 100_000;
const ORGANIZER_COUNT = 1_000;
const BATCH_SIZE = 5_000;

const ORGANIZER_PREFIX = 'bookly-benchmark-organizer-';
const ORGANIZER_EMAIL_DOMAIN = 'example.test';

// Generate deterministic UUIDs, keeping IDs UUID-shaped.
function deterministicUuid(value: string): string {
  const hex = createHash('sha256').update(value).digest('hex').slice(0, 32).split('');

  hex[12] = '5';
  hex[16] = ((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16);

  const id = hex.join('');

  return [id.slice(0, 8), id.slice(8, 12), id.slice(12, 16), id.slice(16, 20), id.slice(20)].join(
    '-',
  );
}

// Reproducible pseudo-random generator.
function createRandom(seed: number) {
  let state = seed;

  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const random = createRandom(42);

function randomInt(min: number, max: number): number {
  return Math.floor(random() * (max - min + 1)) + min;
}

function pick<T>(items: T[]): T {
  return items[randomInt(0, items.length - 1)]!;
}

const locations = [
  'Cairo, Egypt',
  'Alexandria, Egypt',
  'Giza, Egypt',
  'Mansoura, Egypt',
  'Tanta, Egypt',
  'Zagazig, Egypt',
  'London, UK',
  'Berlin, Germany',
  'Dubai, UAE',
  'Riyadh, Saudi Arabia',
];

const topics = [
  'Technology',
  'Artificial Intelligence',
  'Web Development',
  'Entrepreneurship',
  'Business',
  'Cybersecurity',
  'Design',
  'Photography',
  'Music',
  'Science',
  'Education',
  'Marketing',
];

const formats = [
  'Conference',
  'Workshop',
  'Summit',
  'Bootcamp',
  'Meetup',
  'Exhibition',
  'Masterclass',
  'Festival',
];

const descriptions = [
  'Join industry experts to explore new ideas and practical approaches.',
  'An interactive experience featuring talks, discussions, and networking.',
  'Learn from experienced professionals and connect with other participants.',
  'Explore emerging trends through hands-on sessions and expert presentations.',
];

const now = Date.now();

function generateDates() {
  // Events distributed across two years in the past
  // and two years in the future.
  const offsetDays = randomInt(-730, 730);

  const startsAt = new Date(now + offsetDays * 24 * 60 * 60 * 1000);

  const durationHours = randomInt(2, 8);

  const endsAt = new Date(startsAt.getTime() + durationHours * 60 * 60 * 1000);

  return { startsAt, endsAt };
}

async function seedOrganizers(): Promise<string[]> {
  console.log('Creating organizers...');

  const passwordHash = await bcrypt.hash('benchmark-only-password', 10);

  const organizers = Array.from({ length: ORGANIZER_COUNT }, (_, i) => {
    const number = String(i + 1).padStart(4, '0');

    return {
      id: deterministicUuid(`bookly-benchmark-organizer-${i + 1}`),
      name: `Benchmark Organizer ${number}`,
      email: `${ORGANIZER_PREFIX}${number}@${ORGANIZER_EMAIL_DOMAIN}`,
      passwordHash,
      role: 'ORGANIZER' as const,
    };
  });

  await prisma.user.createMany({
    data: organizers,
    skipDuplicates: true,
  });

  const organizerIds = organizers.map((organizer) => organizer.id);

  const existingOrganizers = await prisma.user.findMany({
    where: { id: { in: organizerIds } },
    select: { id: true, role: true },
  });

  if (
    existingOrganizers.length !== ORGANIZER_COUNT ||
    existingOrganizers.some((user) => user.role !== 'ORGANIZER')
  ) {
    throw new Error('Could not verify all benchmark organizer accounts.');
  }

  console.log(`Verified ${existingOrganizers.length} organizers.`);

  return organizerIds;
}

function generateEvent(
  index: number,
  organizerIds: string[],
): {
  event: Prisma.EventCreateManyInput;
  ticketTypes: Prisma.TicketTypeCreateManyInput[];
} {
  const id = deterministicUuid(`bookly-benchmark-event-${index}`);

  // 70% published, 20% draft, 10% cancelled.
  const status = index % 10 < 7 ? 'PUBLISHED' : index % 10 < 9 ? 'DRAFT' : 'CANCELLED';

  const topic = pick(topics);
  const format = pick(formats);
  const { startsAt, endsAt } = generateDates();

  if (organizerIds.length === 0) {
    throw new Error('At least one organizer is required');
  }

  const event: Prisma.EventCreateManyInput = {
    id,
    organizerId: organizerIds[index % organizerIds.length]!,
    title: `${topic} ${format} #${index}`,
    description: pick(descriptions),
    location: pick(locations),
    startsAt,
    endsAt,
    status,
  };

  const ticketTypes: Prisma.TicketTypeCreateManyInput[] = [];

  // Published events always have at least one ticket type.
  // Some have both GENERAL and VIP.
  // Drafts may have zero or one.
  const ticketTypeCount =
    status === 'PUBLISHED' ? randomInt(1, 2) : status === 'DRAFT' ? randomInt(0, 1) : 1;

  for (let i = 0; i < ticketTypeCount; i++) {
    const type = i === 0 ? 'GENERAL' : 'VIP';

    const capacity = type === 'GENERAL' ? randomInt(100, 2000) : randomInt(20, 300);

    ticketTypes.push({
      id: deterministicUuid(`bookly-benchmark-ticket-${index}-${type}`),
      eventId: id,
      type,
      capacity,
      remaining: capacity,
    });
  }

  return { event, ticketTypes };
}

async function seedEvents(organizerIds: string[]) {
  console.log(`Generating ${EVENT_COUNT} events...`);

  let insertedEvents = 0;
  let insertedTicketTypes = 0;

  for (let start = 0; start < EVENT_COUNT; start += BATCH_SIZE) {
    const end = Math.min(start + BATCH_SIZE, EVENT_COUNT);

    const generated = Array.from({ length: end - start }, (_, i) =>
      generateEvent(start + i + 1, organizerIds),
    );

    const events = generated.map((item) => item.event);

    const ticketTypes = generated.flatMap((item) => item.ticketTypes);

    // Insert each batch atomically.
    await prisma.$transaction(async (tx) => {
      await tx.event.createMany({
        data: events,
        skipDuplicates: true,
      });

      if (ticketTypes.length > 0) {
        await tx.ticketType.createMany({
          data: ticketTypes,
          skipDuplicates: true,
        });
      }
    });

    insertedEvents += events.length;
    insertedTicketTypes += ticketTypes.length;

    console.log(`Processed ${insertedEvents}/${EVENT_COUNT} events`);
  }

  console.log('Event generation completed.');
  console.log(`Processed events: ${insertedEvents}`);
  console.log(`Processed ticket types: ${insertedTicketTypes}`);
}

export async function main() {
  const organizerIds = await seedOrganizers();

  await seedEvents(organizerIds);

  console.log('Benchmark seed completed successfully.');
}
