// Times PostgreSQL I/O only during explicitly measured profile reads.
import { AsyncLocalStorage } from "node:async_hooks";
import { PrismaPg } from "@prisma/adapter-pg";

type ProfileBaseReadPhase =
  | "identityAndPedigree"
  | "offspringProbe"
  | "puppyDetails"
  | "grandchildren"
  | "coParents";

export type ProfileDbIoTimings = {
  queryMs: number[];
  reusedConnectionAcquireMs: number[];
  newConnectionAcquireMs: number[];
};

export type ProfileBaseDbTimings = ProfileDbIoTimings & {
  phases: Partial<
    Record<
      ProfileBaseReadPhase,
      { durationMs: number; queryCount: number; newConnectionCount: number }
    >
  >;
};

const timingScope = new AsyncLocalStorage<
  ProfileBaseDbTimings | ProfileDbIoTimings | undefined
>();

export const profileBaseDbTimingsEnabled =
  process.env.BEAGLE_PROFILE_BASE_DB_TIMINGS === "1";

export async function withProfileBaseDbTimings<T>(
  scope:
    | ProfileBaseDbTimings
    | ProfileDbIoTimings
    | ProfileBaseReadPhase
    | undefined,
  read: () => PromiseLike<T>,
): Promise<T> {
  if (typeof scope !== "string") {
    return scope ? timingScope.run(scope, async () => read()) : read();
  }

  const timings = timingScope.getStore();
  if (!timings || !("phases" in timings)) return read();

  const startedAt = performance.now();
  const queryCount = timings.queryMs.length;
  const newConnectionCount = timings.newConnectionAcquireMs.length;
  const result = await read();
  timings.phases[scope] = {
    durationMs: Math.round(performance.now() - startedAt),
    queryCount: timings.queryMs.length - queryCount,
    newConnectionCount:
      timings.newConnectionAcquireMs.length - newConnectionCount,
  };
  return result;
}

type PgClient = {
  query(...args: unknown[]): unknown;
};

type ReleaseClient = (error?: Error | boolean) => void;
type ConnectCallback = (
  error?: Error | null,
  client?: PgClient,
  release?: ReleaseClient,
) => void;

type PgPool = {
  on(event: "connect", listener: (client: PgClient) => void): void;
  connect(): Promise<PgClient>;
  connect(callback: ConnectCallback): void;
};

function elapsedMs(startedAt: number): number {
  return Math.round((performance.now() - startedAt) * 10) / 10;
}

function timeClientQueries(client: PgClient): void {
  const query = client.query.bind(client);
  client.query = (...args) => {
    const timings = timingScope.getStore();
    if (!timings) {
      return query(...args);
    }

    const startedAt = performance.now();
    const record = () => timings.queryMs.push(elapsedMs(startedAt));
    const callbackIndex = args.length - 1;
    const callback = args[callbackIndex];
    if (typeof callback === "function") {
      args[callbackIndex] = function (this: unknown, ...results: unknown[]) {
        record();
        return Reflect.apply(callback, this, results);
      };
      return query(...args);
    }

    const result = query(...args);
    return result instanceof Promise ? result.finally(record) : result;
  };
}

function timePoolAcquisitions(pool: PgPool): void {
  const newClients = new WeakSet<PgClient>();
  const connect = pool.connect.bind(pool);
  pool.on("connect", (client) => {
    newClients.add(client);
    timeClientQueries(client);
  });

  function connectWithTimings(): Promise<PgClient>;
  function connectWithTimings(callback: ConnectCallback): void;
  function connectWithTimings(callback?: ConnectCallback) {
    const timings = timingScope.getStore();
    const startedAt = timings ? performance.now() : 0;
    const record = (client: PgClient) => {
      const isNew = newClients.delete(client);
      if (timings) {
        const samples = isNew
          ? timings.newConnectionAcquireMs
          : timings.reusedConnectionAcquireMs;
        samples.push(elapsedMs(startedAt));
      }
    };

    if (!callback) {
      return connect().then((client) => {
        record(client);
        return client;
      });
    }

    connect((error, client, release) => {
      if (client) record(client);
      // pg can serve a queued checkout from another request's release callback.
      timingScope.run(timings, callback, error, client, release);
    });
  }
  pool.connect = connectWithTimings;
}

export class ProfileTimedPrismaPg extends PrismaPg {
  override async connect() {
    const adapter = await super.connect();
    timePoolAcquisitions(adapter.underlyingDriver());
    return adapter;
  }
}
