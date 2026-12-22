import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

/** Intentos fallidos permitidos por cuenta (correo) dentro de la ventana. */
export const MAX_FAILED_LOGINS = 10;
export const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000;
/** Tope de correos vigilados a la vez: evita que alguien llene la memoria probando correos inventados. */
const MAX_TRACKED = 50_000;

interface Entry {
  failures: number;
  firstAt: number;
}

/**
 * Límite de intentos fallidos POR CUENTA, además del límite por IP (@Throttle en el controlador).
 * El de IP se puede esquivar cambiando de IP (o, si alguien llama directo a Render, inventando
 * X-Forwarded-For); este no: tras 10 contraseñas incorrectas para el mismo correo en 15 minutos,
 * ese correo no puede iniciar sesión hasta que termine la ventana, aunque la contraseña sea correcta.
 *
 * También cuenta correos que no existen, así la respuesta no revela qué cuentas están registradas.
 * Vive en memoria: la API corre en una sola instancia (Render); si se reinicia, el conteo vuelve a cero.
 */
@Injectable()
export class LoginAttempts {
  private readonly entries = new Map<string, Entry>();


  /** Lanza 429 si la cuenta ya agotó sus intentos en la ventana actual. */
  assertAllowed(email: string): void {
    const entry = this.current(email);
    if (!entry || entry.failures < MAX_FAILED_LOGINS) return;
    const minutes = Math.max(1, Math.ceil((entry.firstAt + FAILED_LOGIN_WINDOW_MS - Date.now()) / 60_000));
    throw new HttpException(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        errorCode: 'TOO_MANY_FAILED_LOGINS',
        message: `Demasiados intentos fallidos con esta cuenta. Por seguridad, espera ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'} e inténtalo de nuevo.`,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  recordFailure(email: string): void {
    const entry = this.current(email);
    if (entry) {
      entry.failures++;
      return;
    }
    if (this.entries.size >= MAX_TRACKED) this.prune();
    this.entries.set(email, { failures: 1, firstAt: Date.now() });
  }

  /** Inicio de sesión correcto: la cuenta vuelve a tener todos sus intentos. */
  reset(email: string): void {
    this.entries.delete(email);
  }

  /** La entrada vigente (dentro de la ventana) o undefined. */
  private current(email: string): Entry | undefined {
    const entry = this.entries.get(email);
    if (entry && Date.now() - entry.firstAt >= FAILED_LOGIN_WINDOW_MS) {
      this.entries.delete(email);
      return undefined;
    }
    return entry;
  }

  private prune(): void {
    const limit = Date.now() - FAILED_LOGIN_WINDOW_MS;
    for (const [email, entry] of this.entries) if (entry.firstAt <= limit) this.entries.delete(email);
    // Si aun así está lleno (ataque con muchos correos), se descartan los más antiguos.
    for (const email of this.entries.keys()) {
      if (this.entries.size < MAX_TRACKED) break;
      this.entries.delete(email);
    }
  }
}
