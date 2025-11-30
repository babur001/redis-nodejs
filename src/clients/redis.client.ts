import { createClient, type RedisClientType } from "redis";

let client: RedisClientType | null = null;

export const init_redis_client = async () => {
  if (!client) {
    let redisUrl = process.env.REDIS_URL || "redis://localhost:55000";

    // Ensure the URL has a protocol
    if (
      redisUrl &&
      !redisUrl.startsWith("redis://") &&
      !redisUrl.startsWith("rediss://")
    ) {
      redisUrl = `redis://${redisUrl}`;
    }

    client = createClient({
      url: redisUrl,
    });

    client.on("connect", () => {
      console.log("redis initialized");
    });
    client.on("error", (err) => {
      console.log("redis error during init", err);
    });

    await client.connect();
  }

  return client;
};
