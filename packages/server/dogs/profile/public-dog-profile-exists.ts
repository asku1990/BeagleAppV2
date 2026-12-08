import { publicDogProfileExistsDb } from "@beagle/db";
import { parseDogId } from "@server/dogs/core";

export async function publicDogProfileExists(dogId: string): Promise<boolean> {
  const parsedDogId = parseDogId(dogId);
  return parsedDogId !== null && publicDogProfileExistsDb(parsedDogId);
}
