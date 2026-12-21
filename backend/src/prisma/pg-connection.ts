/** Lo que el adaptador PrismaPg necesita para conectarse. */
export interface PgConnection {
  connectionString: string;
  ssl?: { rejectUnauthorized: boolean };
}

/**
 * Opciones del driver `pg` a partir de DATABASE_URL.
 *
 * En la nube (Supabase) la URL lleva `sslmode=require`. El driver `pg` trata ese valor como
 * "verificar el certificado contra las autoridades del sistema", y el certificado de Supabase
 * no está en esa lista: la conexión fallaría. Por eso se quita `sslmode` de la URL y se pide
 * una conexión cifrada sin verificar la autoridad, que es lo que significa `require` en PostgreSQL.
 * Sin `sslmode` (desarrollo con Docker) la conexión queda igual que antes.
 */
export function pgConnection(databaseUrl: string): PgConnection {
  const url = new URL(databaseUrl);
  const sslmode = url.searchParams.get('sslmode');
  if (!sslmode || sslmode === 'disable') return { connectionString: databaseUrl };
  url.searchParams.delete('sslmode');
  return { connectionString: url.toString(), ssl: { rejectUnauthorized: false } };
}
