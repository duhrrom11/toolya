// Public lists and profiles need an account; tell guests that instead of reporting an outage.
export const loadMessage=(error,text)=>error?.code==='42501'?'Bitte melde dich bei Toolya Wishes an, um öffentliche Sammlungen und Profile zu sehen.':text;
