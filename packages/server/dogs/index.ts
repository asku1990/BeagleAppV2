export { createDogsService, dogsService } from "./search";
export {
  searchPublicVirtualPairingDogs,
  searchVirtualPairingDogs,
  type SearchVirtualPairingDogsOptions,
} from "./virtual-pairing";
export {
  calculateVirtualPairing,
  type CalculateVirtualPairingOptions,
} from "./virtual-pairing/calculate-virtual-pairing";
export { calculatePublicVirtualPairing } from "./virtual-pairing/calculate-public-virtual-pairing";
export {
  getBeagleDogProfileService,
  type DogsServiceLogContext,
} from "./profile/get-beagle-dog-profile";
export { getBeagleDogTrialsService } from "./profile/get-beagle-dog-trials";
export { publicDogProfileExists } from "./profile/public-dog-profile-exists";
export { parseDogId } from "./core";
export {
  calculateInbreedingCoefficientForParentsPct,
  calculateInbreedingCoefficientPct,
} from "./core";
