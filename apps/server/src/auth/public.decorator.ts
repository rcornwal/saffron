import { SetMetadata } from '@nestjs/common';
export const IS_PUBLIC = 'saffron:public';
export const Public = () => SetMetadata(IS_PUBLIC, true);
