/**
 * Configuración de conexión PostgreSQL para PrismaPg.
 */
export interface PgConnection {
  connectionString: string;
  ssl?: { rejectUnauthorized: boolean };
}

/**
 * Configuración para PostgreSQL en Render y Docker local.
 */
export function pgConnection(databaseUrl: string): PgConnection {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL no está configurada');
  }

  const url = new URL(databaseUrl);

  // Detectar conexiones externas de Render
  const isRenderExternal = url.hostname.endsWith('.render.com');

  if (isRenderExternal) {
    url.searchParams.delete('sslmode');

    return {
      connectionString: url.toString(),
      ssl: {
        rejectUnauthorized: true,
      },
    };
  }

  // Docker local y conexiones internas de Render
  return {
    connectionString: databaseUrl,
  };
}