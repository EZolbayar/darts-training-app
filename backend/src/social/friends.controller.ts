import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FriendsService } from './friends.service.js';
import { ProfilesService } from './profiles.service.js';
import {
  friendRequestSchema,
  idSchema,
  searchQuerySchema,
  type FriendRequestInput,
  type SearchQuery,
} from './social.schemas.js';

@ApiTags('friends')
@ApiBearerAuth()
@Controller()
export class FriendsController {
  constructor(
    private readonly friends: FriendsService,
    private readonly profiles: ProfilesService,
  ) {}

  @Get('users/search')
  search(@CurrentUser('id') userId: string, @Query({ schema: searchQuerySchema }) query: SearchQuery) {
    return this.friends.search(userId, query.q);
  }

  /** The player's own profile, or a friend's. */
  @Get('users/:id/profile')
  profile(@CurrentUser('id') userId: string, @Param('id', { schema: idSchema }) id: string) {
    return this.profiles.profile(userId, id);
  }

  @Get('friends')
  overview(@CurrentUser('id') userId: string) {
    return this.friends.overview(userId);
  }

  @Post('friends/requests')
  request(@CurrentUser('id') userId: string, @Body({ schema: friendRequestSchema }) body: FriendRequestInput) {
    return this.friends.request(userId, body.username);
  }

  @Post('friends/requests/:id/accept')
  @HttpCode(204)
  async accept(@CurrentUser('id') userId: string, @Param('id', { schema: idSchema }) id: string) {
    await this.friends.accept(userId, id);
  }

  /** Declines a request, or takes back one the player sent. */
  @Delete('friends/requests/:id')
  @HttpCode(204)
  async removeRequest(@CurrentUser('id') userId: string, @Param('id', { schema: idSchema }) id: string) {
    await this.friends.removeRequest(userId, id);
  }

  @Delete('friends/:id')
  @HttpCode(204)
  async unfriend(@CurrentUser('id') userId: string, @Param('id', { schema: idSchema }) id: string) {
    await this.friends.unfriend(userId, id);
  }
}
