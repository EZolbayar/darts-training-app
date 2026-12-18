import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiTags } from '@nestjs/swagger';
import { BASIC_PROGRAM, PROGRAMS } from './program.data.js';

@ApiTags('programs')
@Public()
@Controller('programs')
export class ProgramController {
  /** Every program, in the order the app lists them. */
  @Get()
  list() {
    return Object.values(PROGRAMS);
  }

  /** The program the app shows by default. */
  @Get('current')
  current() {
    return BASIC_PROGRAM;
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    const program = PROGRAMS[id];
    if (!program) throw new NotFoundException('Program not found');
    return program;
  }
}
