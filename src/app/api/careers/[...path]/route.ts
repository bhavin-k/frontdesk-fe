import { forwardPublicCareerRequest } from "@/lib/recruitment/public-proxy";

async function handle(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const origin = new URL(process.env.APP_BASE_URL ?? "http://localhost:3100")
    .origin;
  return forwardPublicCareerRequest(request, path, {
    origin,
    baseURL: process.env.RECRUITMENT_API_BASE_URL,
  });
}
export const GET = handle;
export const POST = handle;
