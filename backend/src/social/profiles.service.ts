import { Injectable, NotFoundException } from '@nestjs/common';
import { StatsService } from '../stats/stats.service.js';
import { toPublicUser, UsersRepository } from '../users/users.repository.js';
import { ChallengesService } from './challenges.service.js';
import { FriendsService } from './friends.service.js';

@Injectable()
export class ProfilesService {
  constructor(
    private readonly users: UsersRepository,
    private readonly friends: FriendsService,
    private readonly challenges: ChallengesService,
    private readonly stats: StatsService,
  ) {}

  /**
   * What a player shows friends: training totals, hit rates and challenge record. Only the
   * player and their friends see it; `headToHead` is the viewer's record against them.
   */
  async profile(viewerId: string, userId: string) {
    const self = viewerId === userId;
    const user = await this.users.findById(userId);
    if (!user || (!self && !(await this.friends.areFriends(viewerId, userId)))) {
      throw new NotFoundException('Профайл олдсонгүй');
    }
    const [summary, record, headToHead] = await Promise.all([
      this.stats.summary(userId),
      this.challenges.record(userId),
      self ? null : this.challenges.record(viewerId, userId),
    ]);
    return {
      user: toPublicUser(user),
      self,
      stats: {
        totalSessions: summary.totalSessions,
        totalDarts: summary.totalDarts,
        totalTrainingSec: summary.totalTrainingSec,
        lastSessionAt: summary.lastSessionAt,
        exercises: summary.exercises.map(({ exerciseId, attempts, completedCount, hitRate, bestHitRate }) => ({
          exerciseId,
          attempts,
          completedCount,
          hitRate,
          bestHitRate,
        })),
      },
      record,
      headToHead,
    };
  }
}
