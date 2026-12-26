import { createClaimEdge } from './adapter.ts';

Deno.serve(createClaimEdge(name=>Deno.env.get(name)));
