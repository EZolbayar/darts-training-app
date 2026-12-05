import { Module } from '@nestjs/common';
import { ProgramController } from './program.controller.js';

@Module({
  controllers: [ProgramController],
})
export class ProgramModule {}
