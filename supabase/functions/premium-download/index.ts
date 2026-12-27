import { createDownloadEdge } from './adapter.ts';

Deno.serve(createDownloadEdge(name=>Deno.env.get(name)));
