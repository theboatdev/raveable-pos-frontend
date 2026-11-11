import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const isPublicRoute = createRouteMatcher(['/sign-in(.*)', '/sign-up(.*)']);

/** /events/[eventId] has no page of its own; land on the event Overview. */
const EVENT_ROOT = /^\/events\/([^/]+)\/?$/;

/**
 * Every page except sign-in/up requires a Clerk session. This is a UX gate only:
 * the API re-checks the JWT, tenant and event assignment on every request
 * (docs/05-auth-and-tenancy.md in the backend repo).
 * Milestone 1 adds: no active organisation → create/choose org; cashier → their POS.
 */
export default clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect();
  }

  const eventRoot = EVENT_ROOT.exec(request.nextUrl.pathname);
  if (eventRoot && eventRoot[1] !== 'new') {
    return NextResponse.redirect(new URL(`/events/${eventRoot[1]}/overview`, request.url));
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
