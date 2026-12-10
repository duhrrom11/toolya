import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { LIMITS, scaleRecipe } from './skills/toolya-backstudio/scripts/scale.mjs';

const size = z.number().min(LIMITS.minDimension).max(LIMITS.maxDimension);
const pan = z.discriminatedUnion('shape', [
  z.strictObject({shape:z.literal('round'),diameter:size,depth:size.optional()}),
  z.strictObject({shape:z.literal('rect'),length:size,width:size,depth:size.optional()})
]);
const inputSchema = z.strictObject({
  source: pan, target: pan,
  amounts: z.array(z.number().min(0).max(LIMITS.maxAmount)).max(LIMITS.maxAmounts).optional()
});
const outputSchema = z.strictObject({
  factor:z.number(),percentage:z.number(),scaledAmounts:z.array(z.number()),
  equalDepthAssumed:z.boolean(),toolUrl:z.literal('https://toolya.app/tools/baking/')
});
export function createServer() {
  const server = new McpServer({name:'toolya-backstudio',version:'0.1.0'});
  server.registerTool('scale_baking_recipe', {
    title:'Scale a baking recipe',
    description:'Convert ingredient amounts between straight-sided round or rectangular pans. All dimensions in cm; supply both batter depths or neither (equal depth). Amounts stay in their original units and order. No baking time or fill-capacity estimate.',
    inputSchema,outputSchema,
    annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
  }, async args => {
    try {
      const result = scaleRecipe(args);
      return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};
    } catch {
      return {isError:true,content:[{type:'text',text:'Invalid pan dimensions or amounts; provide both batter depths or neither.'}]};
    }
  });
  return server;
}
