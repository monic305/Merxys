import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from './admin/admin.module.js';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { BusinessesModule } from './businesses/businesses.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { ImagesModule } from './images/images.module.js';
import { validateEnv } from './config/env.js';
import { LocationsModule } from './locations/locations.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProductsModule } from './products/products.module.js';
import { SearchModule } from './search/search.module.js';
import { UsersModule } from './users/users.module.js';
import { VisitsModule } from './visits/visits.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    // Límite general: 120 peticiones por minuto por IP (las rutas de login/registro tienen uno más estricto).
    // En las pruebas automáticas se desactiva para poder hacer muchas peticiones seguidas.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 120 }],
      skipIf: () => process.env.NODE_ENV === 'test',
      errorMessage: 'Hiciste demasiadas solicitudes seguidas. Espera un minuto e inténtalo de nuevo.',
    }),
    PrismaModule,
    ImagesModule,
    AuthModule,
    UsersModule,
    LocationsModule,
    CategoriesModule,
    BusinessesModule,
    ProductsModule,
    SearchModule,
    AdminModule,
    VisitsModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
