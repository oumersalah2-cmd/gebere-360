import * as crypto from 'node:crypto';
import { config } from '../config';
import { z } from 'zod';
const { argon2 } = crypto as typeof crypto & {
  argon2: (
    type: 'argon2id',
    params: {
      message: string;
      nonce: Buffer;
      parallelism: number;
      tagLength: number;
      memory: number;
      passes: number;
    },
    callback: (error: Error | null, key: Buffer) => void,
  ) => void;
};
export function digest(value: string) {
  return crypto.createHash('sha256').update(value).digest('hex');
}
export function secret() {
  return crypto.randomBytes(32).toString('hex');
}
function equals(left: string, right: string) {
  const first = Buffer.from(left),
    second = Buffer.from(right);
  return (
    first.length === second.length && crypto.timingSafeEqual(first, second)
  );
}
export async function passwordHash(
  password: string,
  salt = crypto.randomBytes(16).toString('hex'),
) {
  const result = await new Promise<Buffer>((resolve, reject) =>
    argon2(
      'argon2id',
      {
        message: password,
        nonce: Buffer.from(salt, 'hex'),
        parallelism: 1,
        tagLength: 32,
        memory: 32768,
        passes: 3,
      },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
  return ['argon2id-v1', salt, result.toString('hex')].join('$');
}
export async function matches(password: string, hash?: string) {
  const candidate = await passwordHash(password, hash?.split('$')[1]);
  return !!hash && equals(candidate, hash);
}
const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const header = encode({ alg: 'HS256', typ: 'JWT' });
const claims = z.object({
  sub: z.string().min(1),
  jti: z.string().uuid(),
  iss: z.literal('gebere360'),
  aud: z.literal('gebere-api'),
  exp: z.number().int(),
});
function sign(data: string) {
  if (config.jwtSecret.length < 32) throw Error('JWT_SECRET not configured');
  return crypto
    .createHmac('sha256', config.jwtSecret)
    .update(data)
    .digest('base64url');
}
export function accessToken(
  userId: string,
  sessionId: string,
  now = Date.now(),
) {
  const body = encode({
    sub: userId,
    jti: sessionId,
    iss: 'gebere360',
    aud: 'gebere-api',
    exp: Math.floor(now / 1000) + 900,
  });
  const data = header + '.' + body;
  return data + '.' + sign(data);
}
export function verifyAccess(token: string) {
  const [head, payload, signature, extra] = token.split('.');
  if (
    head !== header ||
    !payload ||
    !signature ||
    extra !== undefined ||
    !equals(signature, sign(head + '.' + payload))
  )
    return;
  try {
    const parsed = claims.parse(
      JSON.parse(Buffer.from(payload, 'base64url').toString()),
    );
    if (parsed.exp * 1000 > Date.now()) return parsed;
  } catch {
    return;
  }
}
