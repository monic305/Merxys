import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { CloudinaryStorage, parseCloudinaryUrl } from './cloudinary.storage.js';
import { ImageStorage, InlineStorage } from './image-storage.js';
import { ImagesService } from './images.service.js';

/**
 * Con CLOUDINARY_URL las imágenes van a Cloudinary (obligatorio en producción: lo exige env.ts).
 * Sin ella (desarrollo y pruebas) se guardan dentro de la base, como antes.
 */
@Global()
@Module({
  providers: [
    {
      provide: ImageStorage,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const url = config.get('CLOUDINARY_URL', { infer: true });
        const production = config.get('NODE_ENV', { infer: true }) === 'production';
        if (!url) return new InlineStorage();
        const storage = new CloudinaryStorage(parseCloudinaryUrl(url, production ? 'merxys' : 'merxys-dev'));
        new Logger('ImagesModule').log('Imágenes en Cloudinary');
        return storage;
      },
    },
    ImagesService,
  ],
  exports: [ImagesService],
})
export class ImagesModule {}
