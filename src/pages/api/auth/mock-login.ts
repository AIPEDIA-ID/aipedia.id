import type { APIRoute } from 'astro';
import { createMockSession } from '../../../lib/auth';
import { isProductionRuntime } from '../../../config/auth';

export const prerender = false;

function mockLoginDisabled(): Response {
  return new Response('Not found', { status: 404 });
}

const handler: APIRoute = async ({ cookies, url, redirect }) => {
  // Mock sessions carry full-access grants; demo login does not exist in production.
  if (isProductionRuntime()) {
    return mockLoginDisabled();
  }

  createMockSession(cookies);
  const target = url.searchParams.get('redirect') || '/dashboard';
  return redirect(target, 302);
};

export const GET = handler;
export const POST = handler;
