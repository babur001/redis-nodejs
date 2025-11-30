import { createClient, type RedisClientType } from "redis";

let client: RedisClientType | null = null;

export const init_redis_client = async () => {
  if (!client) {
    client = createClient();

    client.on("connet", () => {
      console.log("redis initialized");
    });
    client.on("error", () => {
      console.log("redis error during init");
    });

    await client.connect();
  }

  return client;
};
