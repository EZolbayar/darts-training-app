import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { FriendshipRow } from '../db/schema.js';
import { toPublicUser, UsersRepository, type PublicUser } from '../users/users.repository.js';
import { FriendsRepository } from './friends.repository.js';

/** How a found player stands with the one searching. */
export type Relation = 'none' | 'friend' | 'incoming' | 'outgoing';

const otherSide = (row: FriendshipRow, userId: string) =>
  row.requesterId === userId ? row.addresseeId : row.requesterId;

function relationOf(row: FriendshipRow | undefined, userId: string): Relation {
  if (!row) return 'none';
  if (row.status === 'accepted') return 'friend';
  return row.requesterId === userId ? 'outgoing' : 'incoming';
}

const byHandle = (a: { user: PublicUser }, b: { user: PublicUser }) =>
  (a.user.username ?? a.user.name ?? '').localeCompare(b.user.username ?? b.user.name ?? '');

@Injectable()
export class FriendsService {
  constructor(
    private readonly friends: FriendsRepository,
    private readonly users: UsersRepository,
  ) {}

  async areFriends(a: string, b: string): Promise<boolean> {
    return (await this.friends.between(a, b))?.status === 'accepted';
  }

  /** Friends, requests to the user and requests the user sent. */
  async overview(userId: string) {
    const rows = await this.friends.forUser(userId);
    const people = await this.users.publicUsers(rows.map((row) => otherSide(row, userId)));
    const friends: { user: PublicUser; since: Date }[] = [];
    const incoming: { id: string; user: PublicUser; createdAt: Date }[] = [];
    const outgoing: { id: string; user: PublicUser; createdAt: Date }[] = [];
    for (const row of rows) {
      const user = people.get(otherSide(row, userId));
      if (!user) continue;
      const relation = relationOf(row, userId);
      if (relation === 'friend') friends.push({ user, since: row.respondedAt ?? row.createdAt });
      else if (relation === 'incoming') incoming.push({ id: row.id, user, createdAt: row.createdAt });
      else outgoing.push({ id: row.id, user, createdAt: row.createdAt });
    }
    return { friends: friends.sort(byHandle), incoming, outgoing };
  }

  /** Players whose username starts with `prefix`, each with where they stand with the user. */
  async search(userId: string, prefix: string) {
    const [found, rows] = await Promise.all([this.users.search(prefix, userId), this.friends.forUser(userId)]);
    const byOther = new Map(rows.map((row) => [otherSide(row, userId), row]));
    return found.map((user) => {
      const row = byOther.get(user.id);
      return { user, relation: relationOf(row, userId), requestId: row?.status === 'pending' ? row.id : null };
    });
  }

  /** Sends a request; when the other player already asked, accepts theirs instead. */
  async request(userId: string, username: string) {
    const me = await this.users.findById(userId);
    if (!me?.username) throw new BadRequestException('Эхлээд өөрийн хэрэглэгчийн нэрийг сонгоно уу');
    const target = await this.users.findByUsername(username);
    if (!target) throw new NotFoundException('Ийм хэрэглэгч олдсонгүй');
    if (target.id === userId) throw new BadRequestException('Өөртөө хүсэлт илгээх боломжгүй');
    const existing = await this.friends.between(userId, target.id);
    const relation = relationOf(existing, userId);
    if (relation === 'friend') throw new ConflictException('Та хоёр аль хэдийн найзууд');
    if (relation === 'outgoing') throw new ConflictException('Хүсэлт аль хэдийн илгээгдсэн');
    if (existing && relation === 'incoming') {
      await this.friends.accept(existing.id);
      return { status: 'accepted' as const, id: existing.id, user: toPublicUser(target) };
    }
    const row = await this.friends.create(userId, target.id);
    return { status: 'pending' as const, id: row.id, user: toPublicUser(target) };
  }

  async accept(userId: string, requestId: string): Promise<void> {
    const row = await this.friends.findById(requestId);
    if (row?.status !== 'pending' || row.addresseeId !== userId) throw new NotFoundException('Хүсэлт олдсонгүй');
    await this.friends.accept(row.id);
  }

  /** Declines a request to the user, or takes back one the user sent. */
  async removeRequest(userId: string, requestId: string): Promise<void> {
    const row = await this.friends.findById(requestId);
    if (row?.status !== 'pending' || (row.addresseeId !== userId && row.requesterId !== userId)) {
      throw new NotFoundException('Хүсэлт олдсонгүй');
    }
    await this.friends.delete(row.id);
  }

  async unfriend(userId: string, friendId: string): Promise<void> {
    const row = await this.friends.between(userId, friendId);
    if (row?.status !== 'accepted') throw new NotFoundException('Найз олдсонгүй');
    await this.friends.delete(row.id);
  }
}
