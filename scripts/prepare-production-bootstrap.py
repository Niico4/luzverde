#!/usr/bin/env python3
"""Prepare, but never apply, the audited production migration bundle."""

import hashlib
from pathlib import Path
import sys


AUDITED_HISTORY = "8f6e041672942f1c74f23e51df5c0944f6a8564861f9a74d0597714b63c6bc26"
WRAPPED_SCHEDULERS = {
    "20261207001000_cron.sql": "luzverde-daily-maintenance",
    "20261210062155_schedule_email_deliveries.sql": "luzverde-email-deliveries",
}


def wrap_scheduler(sql: str, job: str) -> str:
    return f"""-- Temporary first-install wrapper. Do not copy back to the repository.
do $lv_bootstrap$
declare
  target_job bigint;
begin
  execute $lv_historical$
{sql.rstrip()}
$lv_historical$;

  select jobid into strict target_job
  from cron.job
  where jobname = '{job}' and username = current_user;

  perform cron.alter_job(target_job, active := false);

  if not exists (select from cron.job where jobid = target_job and not active) then
    raise exception 'Bootstrap failed to pause %', '{job}';
  end if;
end;
$lv_bootstrap$;
"""


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Uso: python3 scripts/prepare-production-bootstrap.py RUTA_NUEVA")

    source = Path(__file__).resolve().parents[1] / "supabase" / "migrations"
    files = {path.name: path.read_bytes() for path in sorted(source.glob("*.sql"))}
    history = hashlib.sha256()
    for name, sql in files.items():
        history.update(name.encode() + b"\0" + hashlib.sha256(sql).digest())
    if history.hexdigest() != AUDITED_HISTORY:
        raise SystemExit("El historial no coincide con el bootstrap auditado (44 migraciones).")

    for name, job in WRAPPED_SCHEDULERS.items():
        files[name] = wrap_scheduler(files[name].decode(), job).encode()

    workdir = Path(sys.argv[1]).resolve()
    workdir.mkdir(mode=0o700)  # Refuse to overwrite or reuse any existing workdir.
    destination = workdir / "supabase" / "migrations"
    destination.mkdir(parents=True)
    (destination.parent / "config.jsonc").write_text(
        '{"project_id":"luzverde-production-bootstrap"}\n', encoding="utf-8"
    )
    for name, sql in files.items():
        (destination / name).write_bytes(sql)


if __name__ == "__main__":
    main()
