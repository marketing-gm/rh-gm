export const dynamic = "force-dynamic";

export const metadata = {
  title: { absolute: "Meu RH GM" },
  robots: { index: false, follow: false },
};

export default function MeuLayout({ children }: { children: React.ReactNode }) {
  return <div className="rh min-h-screen">{children}</div>;
}
