import { pgConnection } from './pg-connection.js';

describe('pgConnection', () => {
  it('deja igual la URL local sin sslmode', () => {
    const url = 'postgresql://merxys:clave@localhost:5433/merxys?schema=public';
    expect(pgConnection(url)).toEqual({ connectionString: url });
  });

  it('con sslmode=require cifra la conexión y quita sslmode de la URL', () => {
    const cfg = pgConnection('postgresql://postgres.abc:clave@aws-0-sa-east-1.pooler.supabase.com:5432/postgres?sslmode=require');
    expect(cfg.ssl).toEqual({ rejectUnauthorized: false });
    expect(cfg.connectionString).toBe('postgresql://postgres.abc:clave@aws-0-sa-east-1.pooler.supabase.com:5432/postgres');
  });

  it('sslmode=disable no activa SSL', () => {
    const url = 'postgresql://u:p@localhost:5432/db?sslmode=disable';
    expect(pgConnection(url)).toEqual({ connectionString: url });
  });
});
