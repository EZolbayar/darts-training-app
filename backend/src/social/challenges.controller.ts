import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { resultSchema, type ExerciseResultInput } from '../sessions/sessions.schemas.js';
import { ChallengesService } from './challenges.service.js';
import { createChallengeSchema, idSchema, type CreateChallengeInput } from './social.schemas.js';

@ApiTags('challenges')
@ApiBearerAuth()
@Controller('challenges')
export class ChallengesController {
  constructor(private readonly challenges: ChallengesService) {}

  @Post()
  create(@CurrentUser('id') userId: string, @Body({ schema: createChallengeSchema }) body: CreateChallengeInput) {
    return this.challenges.create(userId, body);
  }

  /** Sent and received, newest first. */
  @Get()
  list(@CurrentUser('id') userId: string) {
    return this.challenges.list(userId);
  }

  @Get(':id')
  get(@CurrentUser('id') userId: string, @Param('id', { schema: idSchema }) id: string) {
    return this.challenges.get(userId, id);
  }

  /** The player's go: the same result body a session upload carries for this exercise. */
  @Post(':id/entry')
  @HttpCode(200)
  submit(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: resultSchema }) body: ExerciseResultInput,
  ) {
    return this.challenges.submit(userId, id, body);
  }

  @Post(':id/decline')
  @HttpCode(200)
  decline(@CurrentUser('id') userId: string, @Param('id', { schema: idSchema }) id: string) {
    return this.challenges.decline(userId, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser('id') userId: string, @Param('id', { schema: idSchema }) id: string) {
    return this.challenges.cancel(userId, id);
  }
}
