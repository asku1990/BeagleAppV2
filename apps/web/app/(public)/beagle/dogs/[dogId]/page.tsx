import { notFound } from "next/navigation";
import { BeagleDogProfilePage } from "@/components/beagle-dog-profile";
import { publicDogProfileExists } from "@/lib/server/public-dog-profile";

export default async function DogProfileRoute({
  params,
}: {
  params: Promise<{ dogId: string }>;
}) {
  const { dogId } = await params;

  if (!(await publicDogProfileExists(dogId))) {
    notFound();
  }

  return <BeagleDogProfilePage dogId={dogId} />;
}
