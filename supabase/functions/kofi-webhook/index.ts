import { createKofiEdge } from './adapter.ts';

Deno.serve(createKofiEdge(name=>Deno.env.get(name)));
