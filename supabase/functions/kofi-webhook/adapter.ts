import { createClient } from 'npm:@supabase/supabase-js@2.57.0';
import { classifyShopOrder } from './orders.mjs';
import { createKofiHandler } from './handler.mjs';

export function createKofiEdge(env:(name:string)=>string|undefined){
  const url = env('SUPABASE_URL')!;
  const auth = { persistSession: false, autoRefreshToken: false };
  const client = createClient(url, env('SUPABASE_ANON_KEY')!, { auth });
  const admin = createClient(url, env('SUPABASE_SERVICE_ROLE_KEY')!, { auth });

  const processOrder = env('TOOLYA_PASSES_ENABLED') === 'true'
    ? async (payment: Record<string, string>, raw: Record<string, unknown>) => {
        const shop = JSON.parse(env('TOOLYA_PASS_PRODUCTS') || '{}');
        const order = classifyShopOrder(raw, env('TOOLYA_RECEIPT_KEY'), shop);
        const { error } = await admin.rpc('toolya_record_order', { payment, pass_order: order });
        if (error) throw new Error('Order unavailable');
      } : undefined;

  return createKofiHandler({
    processOrder,
    verificationToken: env('KOFI_VERIFICATION_TOKEN'),
    async getUser(token: string) {
      const { data, error } = await client.auth.getUser(token);
      return error ? null : data.user;
    },
    async storePayment(payment: Record<string, string>) {
      const { error } = await admin.from('toolya_kofi_payments')
        .upsert(payment, { onConflict: 'message_id', ignoreDuplicates: true });
      if (error) throw new Error('Could not store payment');
    },
    async readPayments(month: string) {
      const { data, error } = await admin.rpc('toolya_kofi_payment_report', { report_month: month + '-01' });
      if (error) throw new Error('Could not load report');
      return data;
    },
  });
}
