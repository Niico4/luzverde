select cron.alter_job(
  jobid,
  active := false
)
from cron.job
where jobname = 'luzverde-feedback-dispatch';