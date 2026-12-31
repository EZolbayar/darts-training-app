import { Module } from '@nestjs/common';
import { StatsModule } from '../stats/stats.module.js';
import { UsersModule } from '../users/users.module.js';
import { ChallengesController } from './challenges.controller.js';
import { ChallengesRepository } from './challenges.repository.js';
import { ChallengesService } from './challenges.service.js';
import { FriendsController } from './friends.controller.js';
import { FriendsRepository } from './friends.repository.js';
import { FriendsService } from './friends.service.js';
import { ProfilesService } from './profiles.service.js';

/** Friends, their profiles, and challenges between them. */
@Module({
  imports: [UsersModule, StatsModule],
  controllers: [FriendsController, ChallengesController],
  providers: [FriendsRepository, FriendsService, ChallengesRepository, ChallengesService, ProfilesService],
})
export class SocialModule {}
