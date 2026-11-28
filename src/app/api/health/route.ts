/** Health check for the hosting platform. Reveals nothing about configuration. */
export const GET = () => Response.json({ ok: true });
