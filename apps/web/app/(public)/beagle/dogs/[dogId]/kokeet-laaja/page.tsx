import { notFound } from "next/navigation";
import { DogProfileTrialsLaajaPageContainer } from "@/components/beagle-dog-profile";
import { publicDogProfileExists } from "@/lib/server/public-dog-profile";

export default async function DogTrialsLaajaRoute({
  params,
}: {
  params: Promise<{ dogId: string }>;
}) {
  const { dogId } = await params;

  if (!(await publicDogProfileExists(dogId))) {
    notFound();
  }

  return <DogProfileTrialsLaajaPageContainer dogId={dogId} />;
}
