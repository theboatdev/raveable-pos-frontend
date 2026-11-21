import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const isPublicRoute = createRouteMatcher(['/sign-in(.*)', '/sign-up(.*)']);
/** Pages for people without an organisation: choosing one, or being told this app is not for them. */
const needsNoOrganisation = createRouteMatcher(['/onboarding(.*)', '/staff-account(.*)']);

/** /events/[eventId] has no page of its own; land on the event Overview. */
const EVENT_ROOT = /^\/events\/([^/]+)\/?$/;

/**
 * Every page except sign-in/up requires a Clerk session, and every page except
 * onboarding and /staff-account needs an active organisation. This is a UX gate only: the API re-checks
 * the JWT, tenant and event assignment on every request (backend
 * docs/05-auth-and-tenancy.md). Cashiers are routed to their POS by the (org) layout,
 * because their role lives in the API, not in the session.
 */
export default clerkMiddleware(async (auth, request) => {
  if (isPublicRoute(request)) return;

  const { orgId } = await auth.protect();
  if (!orgId && !needsNoOrganisation(request)) {
    return NextResponse.redirect(new URL('/onboarding', request.url));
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
