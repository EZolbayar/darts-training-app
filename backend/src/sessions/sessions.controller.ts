import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Res } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import {
  createSessionSchema,
  listSessionsQuerySchema,
  sessionIdSchema,
  type CreateSession,
  type ListSessionsQuery,
} from './sessions.schemas.js';
import { SessionsService } from './sessions.service.js';

@ApiTags('sessions')
@ApiBearerAuth()
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  /** 201 with the new session; 200 with the stored one when this `clientId` was uploaded before. */
  @Post()
  @ApiOkResponse({ description: 'The session was already uploaded (same clientId)' })
  async create(
    @CurrentUser('id') userId: string,
    @Body({ schema: createSessionSchema }) body: CreateSession,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { session, created } = await this.sessions.create(userId, body);
    if (!created) res.status(200);
    return session;
  }

  @Get()
  list(@CurrentUser('id') userId: string, @Query({ schema: listSessionsQuerySchema }) query: ListSessionsQuery) {
    return this.sessions.list(userId, query);
  }

  @Get(':id')
  get(@CurrentUser('id') userId: string, @Param('id', { schema: sessionIdSchema }) id: string) {
    return this.sessions.get(userId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser('id') userId: string, @Param('id', { schema: sessionIdSchema }) id: string) {
    await this.sessions.delete(userId, id);
  }
}
