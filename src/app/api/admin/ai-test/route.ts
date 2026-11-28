import { route, json } from '@/lib/api';
import { pingAi } from '@/lib/ai';

export const POST = route('admin', async () => json(await pingAi()));
