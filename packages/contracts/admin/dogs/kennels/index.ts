export type AdminDogKennel = { id: string; name: string };
export type AdminDogKennelListResponse = { items: AdminDogKennel[] };
export type CreateAdminDogKennelRequest = { name: string };
export type CreateAdminDogKennelResponse = AdminDogKennel;
