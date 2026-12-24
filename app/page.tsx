import Tracker from "./tracker";
export default function Page() {
  return (
    <Tracker
      live={Boolean(process.env.TURSO_DATABASE_URL)}
      clerk={Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)}
    />
  );
}
export const dynamic = "force-dynamic";
