import Nav from "./Nav";
import Footer from "./Footer";
import WhatsAppFloat from "./WhatsAppFloat";
import MobileTabBar from "./MobileTabBar";

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Nav />
      <main className="app-main">{children}</main>
      <Footer />
      <WhatsAppFloat />
      <MobileTabBar />
    </>
  );
}
