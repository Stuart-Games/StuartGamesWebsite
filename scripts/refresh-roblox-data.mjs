import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const root = process.cwd();
const universeId = 2233937689;
const groupId = 34562627;

async function request(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'StuartGamesWebsite/1.0' },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  return response;
}

async function getJson(url) {
  return (await request(url)).json();
}

async function saveFile(path, content) {
  const destination = join(root, path);
  await mkdir(dirname(destination), { recursive: true });
  const temp = `${destination}.${process.pid}.tmp`;
  await writeFile(temp, content, { flag: 'wx' });
  await rename(temp, destination);
}

async function saveImage(image, path) {
  if (image?.state !== 'Completed') return;
  const url = new URL(image.imageUrl);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.rbxcdn.com')) {
    throw new Error(`Unexpected image host for ${path}`);
  }
  const response = await request(url);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.readUInt32BE(0) !== 0x89504e47) throw new Error(`Invalid PNG for ${path}`);
  await saveFile(path, bytes);
}

const [gameResult, voteResult, group] = await Promise.all([
  getJson(`https://games.roblox.com/v1/games?universeIds=${universeId}`),
  getJson(`https://games.roblox.com/v1/games/votes?universeIds=${universeId}`),
  getJson(`https://groups.roblox.com/v1/groups/${groupId}`)
]);

const game = gameResult.data[0];
const votes = voteResult.data[0];
if (game?.id !== universeId || votes?.id !== universeId || group?.id !== groupId ||
    game.rootPlaceId !== 6128441278 || !game.name || typeof game.description !== 'string' ||
    !Number.isFinite(Date.parse(game.updated)) ||
    ![game.playing, game.visits, game.favoritedCount, votes.upVotes, votes.downVotes, group.memberCount]
      .every(value => Number.isSafeInteger(value) && value >= 0)) {
  throw new Error('Roblox returned unexpected or incomplete data. Keeping the previous snapshot.');
}

const snapshot = {
  refreshedAt: new Date().toISOString(),
  game: {
    universeId: game.id,
    placeId: game.rootPlaceId,
    name: game.name,
    description: game.description.trim(),
    playing: game.playing,
    visits: game.visits,
    favorites: game.favoritedCount,
    upVotes: votes.upVotes,
    downVotes: votes.downVotes,
    updated: game.updated
  },
  group: {
    id: group.id,
    name: group.name,
    members: group.memberCount,
    verified: group.hasVerifiedBadge
  }
};

await saveFile('data/roblox.json', `${JSON.stringify(snapshot, null, 2)}\n`);

console.log(`Refreshed ${game.name} and ${group.name} at ${snapshot.refreshedAt}.`);

// Thumbnail moderation and CDN delays shouldn't block a valid statistics update.
async function refreshIcon(query, path) {
  const result = await getJson(`https://thumbnails.roblox.com/v1/${query}&returnPolicy=PlaceHolder&format=Png&isCircular=false`);
  await saveImage(result.data?.[0], path);
}

async function refreshThumbnails() {
  const result = await getJson(`https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=${universeId}&countPerUniverse=10&defaults=true&size=768x432&format=Png&isCircular=false`);
  const images = result.data?.[0]?.thumbnails ?? [];
  await Promise.all(images.slice(0, 10).map((image, index) =>
    saveImage(image, `assets/screens/${String(index + 1).padStart(2, '0')}.png`)
  ));
}

const media = await Promise.allSettled([
  refreshIcon(`games/icons?universeIds=${universeId}&size=512x512`, 'assets/icons/water-physics.png'),
  refreshIcon(`groups/icons?groupIds=${groupId}&size=420x420`, 'assets/icons/stuart-games.png'),
  refreshThumbnails()
]);
for (const item of media) {
  if (item.status === 'rejected') console.warn('Some Roblox artwork could not be updated.', item.reason.message);
}
