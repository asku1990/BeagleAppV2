import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";

const connectAdapter = vi.hoisted(() => vi.fn());

vi.mock("@prisma/adapter-pg", () => ({
  PrismaPg: class {
    connect() {
      return connectAdapter();
    }
  },
}));

import {
  ProfileTimedPrismaPg,
  withProfileBaseDbTimings,
  type ProfileBaseDbTimings,
} from "../profile-base-db-timings";

function createTimings(): ProfileBaseDbTimings {
  return {
    queryMs: [],
    reusedConnectionAcquireMs: [],
    newConnectionAcquireMs: [],
    phases: {},
  };
}

describe("profile base database timings", () => {
  it("attributes queued callback queries to the requesting read", async () => {
    const client = {
      query: vi.fn((callback: (rows: string[]) => void) => callback(["row"])),
    };
    const pending: Array<(error: null, connection: typeof client) => void> = [];
    const pool = Object.assign(new EventEmitter(), {
      connect(callback: (error: null, connection: typeof client) => void) {
        pending.push(callback);
      },
    });
    connectAdapter.mockResolvedValue({ underlyingDriver: () => pool });
    await new ProfileTimedPrismaPg({}).connect();

    const first = createTimings();
    const second = createTimings();
    const read = () =>
      new Promise<string[]>((resolve) => {
        pool.connect((_error, connection) => connection.query(resolve));
      });

    const firstResult = withProfileBaseDbTimings(first, read);
    const secondResult = withProfileBaseDbTimings(second, () => {
      const result = read();
      // The first checkout becomes ready in the second request's context.
      pool.emit("connect", client);
      pending.shift()!(null, client);
      return result;
    });
    pending.shift()!(null, client);

    await expect(firstResult).resolves.toEqual(["row"]);
    await expect(secondResult).resolves.toEqual(["row"]);
    expect(first.queryMs).toHaveLength(1);
    expect(first.newConnectionAcquireMs).toHaveLength(1);
    expect(first.reusedConnectionAcquireMs).toHaveLength(0);
    expect(second.queryMs).toHaveLength(1);
    expect(second.reusedConnectionAcquireMs).toHaveLength(1);
    expect(second.newConnectionAcquireMs).toHaveLength(0);
  });

  it("measures promise queries separately for base and sibling reads", async () => {
    const client = { query: vi.fn(async () => ["row"]) };
    const pool = Object.assign(new EventEmitter(), {
      connect: vi.fn<() => Promise<typeof client>>(),
    });
    pool.connect
      .mockImplementationOnce(async () => {
        pool.emit("connect", client);
        return client;
      })
      .mockResolvedValue(client);
    connectAdapter.mockResolvedValue({ underlyingDriver: () => pool });
    await new ProfileTimedPrismaPg({}).connect();
    const earlier = await pool.connect();
    await earlier.query();

    const timings = createTimings();
    const siblingTimings = {
      queryMs: [],
      reusedConnectionAcquireMs: [],
      newConnectionAcquireMs: [],
    };
    const result = await withProfileBaseDbTimings(timings, () =>
      withProfileBaseDbTimings("identityAndPedigree", async () => {
        const connection = await pool.connect();
        return connection.query();
      }),
    );
    const siblings = await withProfileBaseDbTimings(
      siblingTimings,
      async () => {
        const connection = await pool.connect();
        return connection.query();
      },
    );

    expect(result).toEqual(["row"]);
    expect(siblings).toEqual(["row"]);
    expect(timings.queryMs).toHaveLength(1);
    expect(timings.reusedConnectionAcquireMs).toHaveLength(1);
    expect(timings.newConnectionAcquireMs).toHaveLength(0);
    expect(timings.phases).toEqual({
      identityAndPedigree: {
        durationMs: expect.any(Number),
        queryCount: 1,
        newConnectionCount: 0,
      },
    });
    expect(siblingTimings.queryMs).toHaveLength(1);
    expect(siblingTimings.reusedConnectionAcquireMs).toHaveLength(1);
    expect(siblingTimings.newConnectionAcquireMs).toHaveLength(0);
  });
});
