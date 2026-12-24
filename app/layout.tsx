import { ClerkProvider } from "@clerk/nextjs";
import "./style.css";

export const metadata = {
  title: "NoteTrail | Track a banknote",
  description:
    "Look up a New Zealand banknote by serial number and share where you found it.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NZ">
      <body>
        {process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? (
          <ClerkProvider>{children}</ClerkProvider>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
