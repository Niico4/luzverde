select channel, count(*) as total
from public.notification_enqueue_keys
group by channel;