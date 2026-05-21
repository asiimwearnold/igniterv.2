export type DrivingPackage = {
  name: string;
  description: string;
  price: string;
  featured?: boolean;
};

export const drivingPackages: DrivingPackage[] = [
  {
    name: "Starter Package",
    description: "Theory + 8 practical lessons",
    price: "UGX 250K",
  },
  {
    name: "Standard Package ★",
    description: "Theory + 16 lessons + test prep",
    price: "UGX 420K",
    featured: true,
  },
  {
    name: "Premium Package",
    description: "All-inclusive + highway + night driving",
    price: "UGX 650K",
  },
  {
    name: "Refresher Course",
    description: "4 practical sessions for licensed drivers",
    price: "UGX 180K",
  },
];
