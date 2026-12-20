import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://myxzghljmjflkktgsavc.supabase.co'

const supabaseKey = 'sb_publishable_SVpBVpJUZWK_kfUPXN6p9Q_WJ9ldLUp'

export const supabase = createClient(supabaseUrl, supabaseKey)