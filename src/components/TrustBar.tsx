// import {
//   IconCertificate,
//   IconClock,
//   IconShieldCheck,
//   IconStar,
//   IconTruck,
//   IconUsers,
// } from "@tabler/icons-react";

// const items = [
//   { icon: IconCertificate, label: "UNEB Accredited School" },
//   { icon: IconUsers, label: "500+ Drivers Trained" },
//   { icon: IconShieldCheck, label: "Transparent Pricing" },
//   { icon: IconTruck, label: "120+ Vehicles in Stock" },
//   { icon: IconStar, label: "8 Years in Kampala" },
//   { icon: IconClock, label: "Mon – Sat, 8am – 6pm" },
// ];

// export default function TrustBar() {
//   return (
//     <div className="trust-bar" role="list" aria-label="Why choose Ignite RV">
//       {items.map((item) => (
//         <div key={item.label} className="trust-bar__item" role="listitem">
//           <item.icon size={18} stroke={1.5} aria-hidden />
//           <span>{item.label}</span>
//         </div>
//       ))}
//     </div>
//   );
// }


import {
  IconCertificate,
  IconClock,
  IconShieldCheck,
  IconStar,
  IconTruck,
  IconUsers,
} from "@tabler/icons-react";

const items = [
  { icon: IconCertificate, label: "UNEB Accredited" },
  { icon: IconUsers, label: "500+ Drivers Trained" },
  { icon: IconShieldCheck, label: "Transparent Pricing" },
  { icon: IconTruck, label: "120+ Vehicles in Stock" },
  { icon: IconStar, label: "8 Years in Kampala" },
  { icon: IconClock, label: "Mon–Sat, 8am–6pm" },
];

export default function TrustBar() {
  return (
    <div
      className="trust-bar"
      role="list"
      aria-label="Why choose Ignite RV"
      style={{
        background: "linear-gradient(180deg, #0e0e0e 0%, #0b0b0b 100%)",
      }}
    >
      {items.map((item, i) => (
        <div
          key={item.label}
          className="trust-bar__item"
          role="listitem"
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <item.icon size={16} stroke={1.75} aria-hidden />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}
