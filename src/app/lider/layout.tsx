export const dynamic = "force-dynamic";

export const metadata = {
  title: { absolute: "RH GM · Minha equipe" },
  robots: { index: false, follow: false },
};

export default function LiderLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
