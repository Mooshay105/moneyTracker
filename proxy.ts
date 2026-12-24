import { clerkMiddleware } from "@clerk/nextjs/server";
export default process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  ? clerkMiddleware()
  : function proxy() {};
export const config = { matcher: ["/api/:path*", "/"] };
