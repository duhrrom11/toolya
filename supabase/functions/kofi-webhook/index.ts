import { createClient } from 'npm:@supabase/supabase-js@2.57.0';
import { createKofiHandler } from './handler.mjs';

const url = Deno.env.get('SUPABASE_URL')!;
const auth = { persistSession: false, autoRefreshToken: false };
const client = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { auth });
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth });

Deno.serve(createKofiHandler({
  verificationToken: Deno.env.get('KOFI_VERIFICATION_TOKEN'),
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
}));
